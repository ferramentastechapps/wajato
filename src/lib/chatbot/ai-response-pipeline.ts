import { GoogleGenerativeAI } from '@google/generative-ai';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import {
  isLunaProvider,
  callLunaChatCompletions,
  type LunaMessageContentPart,
} from '../luna-ai';
import { logger } from '../logger';
import { collectAiImageParts, type AiImagePart } from './media-understanding';
import {
  containsCopyableLinksOrCredentials,
  synthesizeReplyAudio,
} from './audio-tts';
import type { ChatbotMediaAttachment } from './types';
import {
  getContactMemory,
  formatMemoryForPrompt,
  extractAndUpdateMemoryAsync,
  splitMessageIntoNaturalParts,
} from '../chatbot-memory';
import {
  createTrialForLead,
  checkCustomerExpiry,
  resyncCustomer,
} from '../sigma-agent';
import {
  extractTrialCopyButtonsFromData,
  isMsxTrialPayload,
  isZuxoTrialPayload,
  sendMsxAssetBundle,
  sendTrialMessageWithCopyButtons,
  sendZuxoTrialFollowUpMessages,
} from '../trial-dispatch';
import { parseAgentMedia } from '../agent-media';
import { markResponded } from './cooldown-and-debounce';
import {
  ChatbotConfigRecordLike,
  CompanyRecordLike,
  buildCompanyKnowledgeSection,
} from './company-and-rules';
import { buildChatHistoryPrompt } from './history-prompt';
import { sendSystemAlert } from '../system-alert';
import {
  findConversationCheckoutLink,
  replaceCheckoutLinks,
} from './checkout-link';
import {
  buildSubscriptionLinkHint,
  enforceSubscriptionLinkReply,
  wantsToSubscribe,
} from './subscription-link';
import { isPhoneChatbotPaused } from '../chatbot-pause';
import { isPositiveReactionOrEmoji } from './reactions';
import {
  buildTemplateNegativeHint,
  enforceTemplateNegativeReply,
  isTemplateNegativeReply,
} from './template-negative-reply';
import {
  buildMsxTutorialHint,
  buildRokuTvHint,
  enforceRokuTvReply,
  mentionsRokuTv,
  shouldForceMsxTrial,
  shouldSendMsxTutorial,
} from './roku-tv';
import { normalizeZuxoBrandText } from './zuxo-branding';
import {
  asksAdultUnlock,
  buildAdultUnlockHint,
  enforceAdultUnlockReply,
} from './adult-content';
import {
  sanitizeAiUrls,
  stripAiControlAndReasoningTags,
} from './ai-output-sanitizer';
import {
  buildReceiptConfirmationInstructions,
  executeConfirmPaymentAction,
} from './payment-receipt';
import { syncTrialDownloadFollowupAfterAiReply } from '../template-followup-intent';
import {
  buildCurrentTimeHint,
  enforceGreetingTime,
} from './greeting-time';
import {
  buildAlreadyHasAppHint,
  detectAlreadyHasApp,
  enforceAlreadyHasAppReply,
} from './hook-reply-intent';

// A IA às vezes "remenda" o link de checkout copiado do histórico; troca pelo link real salvo.
async function findPayUrlForPhone(phone: string): Promise<string | null> {
  const sub = await prisma.subscription.findFirst({
    where: { phone: phone.replace(/\D/g, ''), payUrl: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: { payUrl: true },
  });
  return sub?.payUrl || null;
}

async function fixCheckoutLinksForPhone(
  phone: string,
  text: string
): Promise<string> {
  if (!/painelplus\.site\/#\/checkout\//i.test(text)) return text;
  const payUrl = await findPayUrlForPhone(phone);
  return payUrl ? replaceCheckoutLinks(text, payUrl) : text;
}

const HUMAN_EMULATION_RULES = `
[REGRAS CRÍTICAS DE COMPORTAMENTO - SIGA RIGOROSAMENTE]:
1. Você DEVE se comportar como uma pessoa real (atendente humano da nossa equipe).
2. NUNCA diga ou dê a entender que você é um robô, inteligência artificial, assistente virtual, chatbot, assistente automático, LLM ou algoritmo.
3. Se o cliente perguntar se você é um robô ou chatbot, negue de forma descontraída e natural (Ex: "Não, sou de carne e osso mesmo haha! Como posso te ajudar?").
4. Escreva de forma natural, curta, direta e amigável:
   - Use parágrafos pequenos.
   - Use emojis de forma moderada e natural (ex: 👍, 😊, 😉).
   - Não use listas numeradas formais ou bullet points a menos que o cliente peça. Fale como uma pessoa conversando no WhatsApp.
   - Evite respostas longas ou formais demais. Seja objetivo e prestativo.
5. NUNCA passe número de telefone do dono ou de qualquer responsável para o cliente.
   Se você não conseguir resolver (erro, link que não abre, pagamento recusado, dúvida que você não sabe) ou o cliente pedir para falar com uma pessoa/atendente, escreva uma frase curta dizendo que vai chamar um atendente da equipe e inclua no FINAL a tag [[SIGMA_ACTION:HUMAN_HANDOFF:<motivo curto>]]. O sistema avisa o atendente. Nunca mencione a tag.
   IMPORTANTE: para comprovante de pagamento válido enviado pelo cliente, NÃO use HUMAN_HANDOFF — use [[SIGMA_ACTION:CONFIRM_PAYMENT:...]] conforme a regra de comprovantes.
6. Links de pagamento/renovação: copie EXATAMENTE como apareceram antes na conversa, sem acrescentar nada.
7. Ao enviar qualquer link ou site (URL com http:// ou https://), NUNCA coloque ponto final, vírgula ou outra pontuação colada logo depois do link. Deixe o link em sua própria linha ou termine a frase antes dele.
8. Cliente quer ASSINAR ou RENOVAR: mande o LINK de assinatura direto na resposta, pra ele escolher o plano e pagar. NUNCA chame atendente/equipe/dono por causa de assinatura e nunca use HUMAN_HANDOFF pra isso.
`;

interface OpenAiCompatPayload {
  error?: { message?: string };
  choices?: Array<{ message?: { content?: string } }>;
}

function buildOpenAiContent(
  prompt: string,
  images: AiImagePart[]
): string | LunaMessageContentPart[] {
  if (images.length === 0) return prompt;
  return [
    { type: 'text', text: prompt },
    ...images.map((img) => ({
      type: 'image_url' as const,
      image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
    })),
  ];
}

const DEFAULT_GROQ_CHAT_MODEL = 'openai/gpt-oss-120b';
const COMPAT_PROVIDER_TIMEOUT_MS = 25000;

function buildCompatRequest(
  prompt: string,
  apiKey: string,
  isGroq: boolean,
  images: AiImagePart[]
) {
  const url = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';
  const modelName = isGroq
    ? process.env.GROQ_CHAT_MODEL?.trim() || DEFAULT_GROQ_CHAT_MODEL
    : 'google/gemini-2.5-flash';
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (!isGroq) {
    headers['HTTP-Referer'] = 'https://wajato.ftech-apps.com.br';
    headers['X-Title'] = 'WaJato';
  }
  const groqPrompt =
    isGroq && images.length > 0
      ? `${prompt}\n\n[AVISO INTERNO DO SISTEMA]: O provedor multimodal está indisponível no momento; a(s) imagem(ns) do cliente não puderam ser processadas. Não invente o conteúdo da imagem; se precisar ver a tela/imagem para continuar, chame um atendente com [[SIGMA_ACTION:HUMAN_HANDOFF:Cliente enviou imagem e análise visual indisponível]].`
      : prompt;
  return {
    url,
    headers,
    modelName,
    content: isGroq ? groqPrompt : buildOpenAiContent(prompt, images),
  };
}

async function callOpenAiCompatProvider(
  prompt: string,
  apiKey: string,
  isGroq: boolean,
  images: AiImagePart[] = []
): Promise<string> {
  const { url, headers, modelName, content } = buildCompatRequest(
    prompt,
    apiKey,
    isGroq,
    images
  );
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    COMPAT_PROVIDER_TIMEOUT_MS
  );
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content }],
        temperature: 0.7,
        max_tokens: isGroq ? 800 : 1000,
      }),
      signal: controller.signal,
    });

    const data = (await res.json()) as OpenAiCompatPayload;
    if (!res.ok) {
      throw new Error(data.error?.message || `Erro na API (${res.status})`);
    }
    return stripAiControlAndReasoningTags(
      data.choices?.[0]?.message?.content || ''
    );
  } finally {
    clearTimeout(timer);
  }
}

async function generateProviderCompletion(
  prompt: string,
  apiKey: string,
  aiModel?: string,
  images: AiImagePart[] = []
): Promise<string> {
  if (isLunaProvider()) {
    try {
      return await callLunaChatCompletions(
        apiKey,
        [{ role: 'user', content: buildOpenAiContent(prompt, images) }],
        { temperature: 0.7, maxTokens: 1000, model: aiModel }
      );
    } catch (lunaErr: unknown) {
      const groqKey = process.env.GROQ_API_KEY?.trim();
      if (!groqKey) throw lunaErr;

      logger.warn(
        '[Chatbot] Falha na Luna após tentativas; usando fallback Groq',
        {
          error: lunaErr instanceof Error ? lunaErr.message : String(lunaErr),
        }
      );
      return callOpenAiCompatProvider(prompt, groqKey, true, images);
    }
  }

  const isGroq = apiKey.startsWith('gsk_');
  if (isGroq || apiKey.startsWith('sk-or-')) {
    return callOpenAiCompatProvider(prompt, apiKey, isGroq, images);
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { temperature: 0.7, maxOutputTokens: 180 },
  });
  const result =
    images.length > 0
      ? await model.generateContent([
          { text: prompt },
          ...images.map((img) => ({
            inlineData: { mimeType: img.mimeType, data: img.base64 },
          })),
        ])
      : await model.generateContent(prompt);
  return result.response.text().trim();
}

async function trySendWelcomeMediaWithCaption(params: {
  mediaAssets: string[];
  agentMediaRaw: string | null | undefined;
  instanceName: string;
  phone: string;
  caption: string;
}): Promise<boolean> {
  const { mediaAssets, agentMediaRaw, instanceName, phone, caption } = params;
  if (!mediaAssets.includes('welcome') || !caption.trim()) return false;

  const welcomeImageUrl =
    parseAgentMedia(agentMediaRaw)?.welcomeImageUrl?.trim();
  if (!welcomeImageUrl) return false;

  try {
    await evolutionApi.sendMediaMessage(
      instanceName,
      phone,
      welcomeImageUrl,
      'image',
      caption
    );
    return true;
  } catch (mediaErr: unknown) {
    logger.error(
      `[ChatbotMedia] Falha ao enviar a imagem de abertura para ${phone} — enviando a resposta só em texto`,
      mediaErr instanceof Error ? mediaErr : { error: String(mediaErr) }
    );
    return false;
  }
}

async function sendRequestedMediaAssets(params: {
  mediaAssets: string[];
  agentMediaRaw: string | null | undefined;
  instanceName: string;
  phone: string;
}): Promise<{ msxTutorialText: string | null }> {
  const { mediaAssets, agentMediaRaw, instanceName, phone } = params;
  if (mediaAssets.length === 0) return { msxTutorialText: null };

  const media = parseAgentMedia(agentMediaRaw);
  let msxTutorialText: string | null = null;
  for (const asset of mediaAssets) {
    try {
      if (asset === 'zuxo' && media?.zuxoLogoUrl) {
        await evolutionApi.sendMediaMessage(
          instanceName,
          phone,
          media.zuxoLogoUrl,
          'image'
        );
      } else if (asset === 'msx') {
        const msxSent = await sendMsxAssetBundle({
          media,
          instanceName,
          target: phone,
        });
        if (msxSent.tutorialText) {
          msxTutorialText = msxSent.tutorialText;
        }
      }
    } catch (mediaErr: unknown) {
      logger.error(
        `[ChatbotMedia] Falha ao enviar a mídia '${asset}' do roteiro para ${phone} — a resposta de texto já foi enviada; seguindo sem a mídia`,
        mediaErr instanceof Error ? mediaErr : { error: String(mediaErr) }
      );
    }
  }
  return { msxTutorialText };
}

async function notifyHumanHandoff(
  phone: string,
  contactName: string | null,
  reason: string,
  clientText: string
): Promise<void> {
  await sendSystemAlert(
    `🙋 *Cliente precisa de atendente humano*\n\n` +
      `👤 ${contactName || 'Sem nome'} — wa.me/${phone.replace(/\D/g, '')}\n` +
      `📝 Motivo: ${reason || 'não informado'}\n` +
      `💬 Última mensagem: "${clientText}"`
  );
}

interface SigmaMatchResult {
  text: string;
  trialData?: Record<string, unknown>;
}

async function runSigmaActionFromMatches(
  actions: RegExpMatchArray[],
  phone: string,
  trialPanelConfig: string | null | undefined,
  handoff: {
    contactName: string | null;
    clientText: string;
    hasText: boolean;
    cleanResponse?: string;
    historyPrompt?: string;
    instanceName?: string;
  }
): Promise<SigmaMatchResult> {
  const priorityOrder = [
    'CONFIRM_PAYMENT',
    'CREATE_TRIAL',
    'CHECK_EXPIRY',
    'RESYNC',
    'HUMAN_HANDOFF',
  ];
  const mainAction = priorityOrder
    .map((type) => actions.find((a) => a[1].toUpperCase() === type))
    .find(Boolean);
  if (!mainAction) return { text: '' };

  const actionType = mainAction[1].toUpperCase();
  const actionParam = mainAction[2]?.trim() || '';
  if (actionType === 'CONFIRM_PAYMENT') {
    return executeConfirmPaymentAction({
      phone,
      rawParam: actionParam,
      contactName: handoff.contactName,
      instanceName: handoff.instanceName,
      clientText: handoff.clientText,
      cleanResponse: handoff.cleanResponse || '',
      historyPrompt: handoff.historyPrompt,
    });
  }
  if (actionType === 'CREATE_TRIAL') {
    const effectiveParam =
      actionParam ||
      (/media\s*station|\bmsx\b/i.test(handoff.clientText) &&
      !/\bzuxo\b/i.test(handoff.clientText)
        ? 'msx'
        : '');
    const outcome = await createTrialForLead(
      phone,
      effectiveParam,
      trialPanelConfig,
      { instanceName: handoff.instanceName }
    );
    return {
      text: outcome.message,
      trialData: outcome.success ? outcome.data : undefined,
    };
  }
  if (actionType === 'CHECK_EXPIRY') {
    return { text: (await checkCustomerExpiry(phone)).message };
  }
  if (actionType === 'RESYNC') {
    return { text: (await resyncCustomer(phone)).message };
  }
  if (actionType === 'HUMAN_HANDOFF') {
    await notifyHumanHandoff(
      phone,
      handoff.contactName,
      actionParam,
      handoff.clientText
    );
    // A IA já escreveu o aviso ao cliente; só cobre o caso de vir só a tag.
    return {
      text: handoff.hasText
        ? ''
        : 'Vou chamar um atendente da equipe pra te ajudar, ele já te responde por aqui 😊',
    };
  }
  return { text: '' };
}

function extractMediaAssets(actions: RegExpMatchArray[]): string[] {
  return [
    ...new Set(
      actions
        .filter((a) => {
          const actionType = a[1].toUpperCase();
          return (
            actionType === 'SEND_MEDIA' ||
            actionType === 'SEND_ZUXO_IMAGE' ||
            actionType === 'SEND_MSX_TUTORIAL'
          );
        })
        .map((a) => {
          const actionType = a[1].toUpperCase();
          if (actionType === 'SEND_ZUXO_IMAGE') return 'zuxo';
          if (actionType === 'SEND_MSX_TUTORIAL') return 'msx';
          return (a[2] || '').trim().toLowerCase();
        })
        .filter(Boolean)
    ),
  ];
}

async function sendNaturalResponseParts(
  instanceName: string,
  phone: string,
  message: string
): Promise<void> {
  if (!message.trim()) return;
  const parts = splitMessageIntoNaturalParts(message);
  if (parts.length === 1) {
    const typingDelay = Math.min(Math.max(parts[0].length * 35, 1500), 5000);
    await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      parts[0],
      typingDelay
    );
    return;
  }

  const delay1 = Math.min(Math.max(parts[0].length * 35, 1200), 3500);
  await evolutionApi.sendTextMessage(instanceName, phone, parts[0], delay1);
  await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1000));
  const delay2 = Math.min(Math.max(parts[1].length * 30, 1000), 3000);
  await evolutionApi.sendTextMessage(instanceName, phone, parts[1], delay2);
}

async function buildChatbotPrompt(params: {
  phone: string;
  text: string;
  instanceName: string;
  company: CompanyRecordLike | null;
  config: ChatbotConfigRecordLike;
  apiKey: string;
  images?: AiImagePart[];
  unparsedAudioCount?: number;
}): Promise<{ prompt: string; historyPrompt: string }> {
  const {
    phone,
    text,
    instanceName,
    company,
    config,
    apiKey,
    images = [],
    unparsedAudioCount = 0,
  } = params;
  const companyKnowledgeSection = buildCompanyKnowledgeSection(company);
  const contactMemory = await getContactMemory(phone);
  const memoryPromptSection = formatMemoryForPrompt(contactMemory);
  const historyPrompt = await buildChatHistoryPrompt({
    phone,
    instanceName,
    apiKey,
    aiModel: config.aiModel || undefined,
  });

  const baseInstruction =
    company?.aiInstructions?.trim() ||
    'Você é um atendente humano da nossa equipe de suporte. Seu objetivo é ajudar o cliente de forma prestativa, educada e natural.';

  const flowScript = (config.flowScript || '').trim();
  const flowSection = flowScript ? `\n${flowScript}\n` : '';
  const agentMedia = parseAgentMedia(config.agentMedia);
  const msxReferenceSection = agentMedia?.msxTutorialText
    ? `\n[REFERÊNCIA INTERNA - COMO CONFIGURAR O MEDIA STATION X]:\nUse estas instruções exatas se o cliente tiver dúvida sobre como configurar o Media Station X (não invente outro endereço, URL ou menu):\n${agentMedia.msxTutorialText}\n`
    : '';
  const reactionHint = isPositiveReactionOrEmoji(text)
    ? `\n[INTERPRETAÇÃO DE REAÇÃO / EMOJI POSITIVO]:
O cliente respondeu apenas com uma reação/emoji positivo ("${text.trim()}"), que no WhatsApp significa "SIM / Concordo / Positivo / Pode seguir".
- Se a sua última mensagem no histórico perguntava se ele já baixou ou tem o aplicativo instalado (ou dizia "se sim, me avisa que libero seu teste grátis"), esta reação positiva É A CONFIRMAÇÃO ("Sim, já baixei/instalei!"). GERE O TESTE GRÁTIS IMEDIATAMENTE nesta resposta usando [[SIGMA_ACTION:CREATE_TRIAL:<aplicativo>]] (use "zuxo" se o app mencionado foi Zuxo Player/Zuxo ou se nenhum outro app específico foi escolhido). NÃO pergunte novamente se ele já baixou ou instalou!
- Se a sua última mensagem no histórico apenas perguntava se ele quer conhecer ou experimentar (sem ter perguntado ainda se ele já instalou o app), siga o roteiro perguntando se ele já tem o *Zuxo Player* instalado para liberar o teste grátis.
- Se a sua última mensagem no histórico já entregou os dados do teste grátis (Código, Usuário e Senha) ou as instruções do *Zuxo Player*, esta reação positiva significa apenas "entendi / obrigado / combinado". Responda de forma curta e amigável ficando à disposição caso ele tenha dúvidas — NÃO pergunte se ele já conseguiu entrar ou assistir!\n`
    : '';
  const mediaHintParts: string[] = [];
  if (images.length > 0) {
    mediaHintParts.push(
      `[IMAGENS ANEXADAS (${images.length})]: As imagens enviadas pelo cliente estão anexadas diretamente nesta mensagem (as mais recentes ou do histórico recente da conversa). Analise-as visualmente com atenção (ex.: telas de aplicativo, botões, mensagens de erro, comprovantes) e oriente o cliente de forma precisa com base no que está vendo na imagem.`
    );
  }
  if (unparsedAudioCount > 0) {
    mediaHintParts.push(
      `[ÁUDIO SEM TRANSCRIÇÃO]: O cliente enviou uma mensagem de voz (áudio), mas o áudio não pôde ser transcrito no momento. Peça educadamente para ele escrever em texto o que precisa ou, se preferir, chame um atendente com [[SIGMA_ACTION:HUMAN_HANDOFF:Cliente enviou áudio]]. Nunca invente o que está no áudio.`
    );
  }
  const mediaHint =
    mediaHintParts.length > 0 ? `\n${mediaHintParts.join('\n')}\n` : '';
  const receiptRules = buildReceiptConfirmationInstructions();
  const prompt = `${baseInstruction}
${HUMAN_EMULATION_RULES}
${receiptRules}
${flowSection}
${msxReferenceSection}
${companyKnowledgeSection}
${memoryPromptSection}
${reactionHint}
${isTemplateNegativeReply(text, historyPrompt) ? buildTemplateNegativeHint() : ''}
${detectAlreadyHasApp(text) ? buildAlreadyHasAppHint() : ''}
${mentionsRokuTv(text, historyPrompt) ? buildRokuTvHint() : ''}
${shouldSendMsxTutorial(text, historyPrompt) ? buildMsxTutorialHint() : ''}
${asksAdultUnlock(text, historyPrompt) ? buildAdultUnlockHint() : ''}
${wantsToSubscribe(text, historyPrompt) ? buildSubscriptionLinkHint() : ''}
${mediaHint}${buildCurrentTimeHint()}
Histórico da conversa recente com o cliente:
${historyPrompt || 'Nenhuma conversa anterior registrada.'}

Cliente diz: "${text}"
Gere uma resposta curta, educada, prestativa e muito natural para o WhatsApp do cliente. Responda como "Você". Não adicione prefixos como "Você:" na resposta final.`;
  return { prompt, historyPrompt };
}

function parseAiReplyAndActions(aiResponse: string): {
  cleanResponse: string;
  actions: RegExpMatchArray[];
} {
  const actionRegex = /\[\[SIGMA_ACTION:([A-Z_]+)(?::([^\]]+))?\]\]/gi;
  const sanitized = stripAiControlAndReasoningTags(aiResponse);
  const stripped = sanitized
    .replace(/^(Você|Atendente|Suporte|Equipe|AI|IA|Bot):\s*/i, '')
    .trim();
  const actions = [...stripped.matchAll(actionRegex)];
  const cleanResponse =
    actions.length > 0 ? stripped.replace(actionRegex, '').trim() : stripped;
  return { cleanResponse, actions };
}

async function trySendVoiceReply(params: {
  instanceName: string;
  phone: string;
  cleanResponse: string;
  actionResult: string;
  mediaBeforeResult: boolean;
}): Promise<boolean> {
  const {
    instanceName,
    phone,
    cleanResponse,
    actionResult,
    mediaBeforeResult,
  } = params;
  if (
    !cleanResponse ||
    typeof evolutionApi.sendAudioUrl !== 'function' ||
    containsCopyableLinksOrCredentials(cleanResponse)
  ) {
    return false;
  }

  try {
    const tts = await synthesizeReplyAudio(cleanResponse);
    if (!tts) return false;

    await evolutionApi.sendAudioUrl(
      instanceName,
      phone,
      tts.mediaUrl,
      cleanResponse
    );
    if (actionResult && !mediaBeforeResult) {
      await evolutionApi.sendTextMessage(instanceName, phone, actionResult);
    }
    return true;
  } catch (err: unknown) {
    logger.warn(
      '[ChatbotTTS] Falha ao enviar resposta em áudio, usando texto',
      {
        phone,
        error: err instanceof Error ? err.message : String(err),
      }
    );
    return false;
  }
}

export async function runChatbotAiResponse(params: {
  phone: string;
  text: string;
  instanceName: string;
  contactName: string | null;
  company: CompanyRecordLike | null;
  config: ChatbotConfigRecordLike;
  apiKey: string;
  mediaAttachments?: ChatbotMediaAttachment[];
  unparsedAudioCount?: number;
}): Promise<void> {
  const { phone, text, instanceName, contactName, config, apiKey } = params;
  const hasInboundAudio = Boolean(
    params.mediaAttachments?.some((att) => att.mediaType === 'audio')
  );
  const images = await collectAiImageParts({
    instanceName,
    phone,
    mediaAttachments: params.mediaAttachments,
  });
  const { prompt, historyPrompt } = await buildChatbotPrompt({
    ...params,
    images,
  });
  const aiResponse = await generateProviderCompletion(
    prompt,
    apiKey,
    config.aiModel || undefined,
    images
  );
  if (!aiResponse) return;

  if (await isPhoneChatbotPaused(phone)) {
    logger.info(
      'Chatbot abortado antes do envio — pausado por resposta manual',
      { phone }
    );
    return;
  }

  const parsed = parseAiReplyAndActions(aiResponse);
  // Trava: quer assinar = link direto; HUMAN_HANDOFF de assinatura não sai
  // (caso Leu, 29/12: agente chamou atendente duas vezes, sem link).
  const subscribeIntent = wantsToSubscribe(text, historyPrompt);
  const actions = subscribeIntent
    ? parsed.actions.filter(
        (a) => a[1].toUpperCase() !== 'HUMAN_HANDOFF'
      )
    : parsed.actions;
  const subscriptionPayUrl = subscribeIntent
    ? (await findPayUrlForPhone(phone)) ||
      (await findConversationCheckoutLink(phone, historyPrompt)) ||
      // Sem checkout salvo (ex.: ainda não gerou teste): site com os planos.
      'https://cineon.ftech-apps.com.br'
    : null;
  const cleanResponse = enforceGreetingTime(
    enforceSubscriptionLinkReply(
      text,
      historyPrompt,
      enforceAdultUnlockReply(
        text,
        historyPrompt,
        enforceRokuTvReply(
          text,
          historyPrompt,
          enforceAlreadyHasAppReply(
            text,
            enforceTemplateNegativeReply(
              text,
              historyPrompt,
              sanitizeAiUrls(
                normalizeZuxoBrandText(
                  await fixCheckoutLinksForPhone(phone, parsed.cleanResponse)
                )
              )
            )
          )
        )
      ),
      subscriptionPayUrl
    )
  );
  const actionOutcome = await runSigmaActionFromMatches(
    actions,
    phone,
    config.trialPanelConfig,
    {
      contactName,
      clientText: text,
      hasText: Boolean(cleanResponse),
      cleanResponse,
      historyPrompt,
      instanceName,
    }
  );
  // Trava: baixou Media Station X = tutorial + teste grátis com dados
  // reais logo em seguida, mesmo se a IA não emitiu CREATE_TRIAL
  // (senão o tutorial pede usuário/senha e nada vai depois).
  if (
    !actionOutcome.trialData &&
    shouldForceMsxTrial(text, historyPrompt)
  ) {
    const forced = await createTrialForLead(
      phone,
      'msx',
      config.trialPanelConfig,
      { instanceName }
    );
    if (forced.success && forced.data) {
      actionOutcome.text = forced.message;
      actionOutcome.trialData = forced.data;
    } else if (forced.data?.alreadyExists) {
      actionOutcome.text =
        'Seu teste grátis neste aplicativo já foi gerado antes 😊 Usa o *usuário* e a *senha* que já te enviei por aqui. Se não achar, me fala que eu te ajudo.';
    } else if (!actionOutcome.text) {
      actionOutcome.text = forced.message;
    }
  }
  const actionResult = actionOutcome.text;
  const hasTrialCopyCard =
    extractTrialCopyButtonsFromData(actionOutcome.trialData).length > 0 &&
    Boolean(actionResult);
  const mediaAssets = extractMediaAssets(actions);
  // Trava: baixou Media Station X = tutorial sempre, sem depender da tag da IA.
  if (shouldSendMsxTutorial(text, historyPrompt) && !mediaAssets.includes('msx')) {
    mediaAssets.push('msx');
  }
  if (
    actionResult &&
    isMsxTrialPayload({ data: actionOutcome.trialData }) &&
    !mediaAssets.includes('msx')
  ) {
    mediaAssets.push('msx');
  }
  const mediaBeforeResult =
    mediaAssets.includes('msx') && Boolean(actionResult);
  const combined = cleanResponse
    ? `${cleanResponse}\n\n${actionResult}`
    : actionResult;
  const fullResponse = actionResult ? combined : cleanResponse;

  const textToSend =
    actionResult && !mediaBeforeResult && !hasTrialCopyCard
      ? combined
      : cleanResponse;
  const sentWelcomeMedia = await trySendWelcomeMediaWithCaption({
    mediaAssets,
    agentMediaRaw: config.agentMedia,
    instanceName,
    phone,
    caption: textToSend,
  });
  const sentAsVoice =
    !sentWelcomeMedia && hasInboundAudio
      ? await trySendVoiceReply({
          instanceName,
          phone,
          cleanResponse,
          actionResult: hasTrialCopyCard ? '' : actionResult,
          mediaBeforeResult,
        })
      : false;

  if (!sentWelcomeMedia && !sentAsVoice) {
    await sendNaturalResponseParts(instanceName, phone, textToSend);
  }
  const sentMedia = await sendRequestedMediaAssets({
    mediaAssets,
    agentMediaRaw: config.agentMedia,
    instanceName,
    phone,
  });
  let loggedResponse = sentMedia.msxTutorialText
    ? [
        cleanResponse,
        ...(mediaBeforeResult
          ? [sentMedia.msxTutorialText, actionResult]
          : [actionResult, sentMedia.msxTutorialText]),
      ]
        .filter(Boolean)
        .join('\n\n')
    : fullResponse;
  if (hasTrialCopyCard) {
    await sendTrialMessageWithCopyButtons({
      instanceName,
      target: phone,
      message: actionResult,
      data: actionOutcome.trialData,
    });
    if (
      isZuxoTrialPayload({
        message: actionResult,
        data: actionOutcome.trialData,
      })
    ) {
      const followUps = await sendZuxoTrialFollowUpMessages({
        instanceName,
        target: phone,
      });
      if (followUps.length > 0) {
        loggedResponse = [fullResponse, ...followUps.map((item) => item.text)]
          .filter(Boolean)
          .join('\n\n');
      }
    }
  } else if (mediaBeforeResult) {
    await evolutionApi.sendTextMessage(instanceName, phone, actionResult);
  }

  await prisma.chatbotLog.create({
    data: {
      phone,
      messageIn: text,
      messageOut: loggedResponse,
      source: 'AI',
    },
  });
  markResponded(phone);
  await syncTrialDownloadFollowupAfterAiReply({
    phone,
    instanceName,
    companyId: params.company?.id ?? null,
    contactName,
    actions,
    clientText: text,
    replyText: loggedResponse,
    createdTrial: Boolean(actionOutcome.trialData),
  });
  extractAndUpdateMemoryAsync({
    phone,
    userMessage: text,
    aiResponse: loggedResponse,
    apiKey,
    existingName: contactName,
    model: config.aiModel || undefined,
  });
}

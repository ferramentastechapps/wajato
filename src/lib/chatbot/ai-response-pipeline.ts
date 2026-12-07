import { GoogleGenerativeAI } from '@google/generative-ai';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';
import { isLunaProvider, callLunaChatCompletions } from '../luna-ai';
import { logger } from '../logger';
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
import { parseAgentMedia } from '../agent-media';
import { markResponded } from './cooldown-and-debounce';
import { buildCompanyKnowledgeSection } from './company-and-rules';
import { buildChatHistoryPrompt } from './history-prompt';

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
`;

async function generateProviderCompletion(
  prompt: string,
  apiKey: string,
  aiModel?: string
): Promise<string> {
  const isGroq = apiKey.startsWith('gsk_');
  const isOpenRouter = apiKey.startsWith('sk-or-');

  if (isLunaProvider()) {
    return callLunaChatCompletions(
      apiKey,
      [{ role: 'user', content: prompt }],
      {
        temperature: 0.7,
        maxTokens: 1000,
        model: aiModel,
      }
    );
  }

  if (isGroq || isOpenRouter) {
    const url = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';
    const modelName = isGroq
      ? 'llama-3.1-8b-instant'
      : 'google/gemini-2.5-flash';

    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (isOpenRouter) {
      headers['HTTP-Referer'] = 'https://wajato.ftech-apps.com.br';
      headers['X-Title'] = 'WaJato';
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: isOpenRouter ? 1000 : 180,
      }),
    });

    const data = await res.json();
    if (!res.ok)
      throw new Error(data.error?.message || `Erro na API (${res.status})`);
    return data.choices[0].message.content.trim();
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { temperature: 0.7, maxOutputTokens: 180 },
  });
  const result = await model.generateContent(prompt);
  return result.response.text().trim();
}

async function sendRequestedMediaAssets(params: {
  mediaAssets: string[];
  agentMediaRaw: unknown;
  instanceName: string;
  phone: string;
}): Promise<void> {
  const { mediaAssets, agentMediaRaw, instanceName, phone } = params;
  if (mediaAssets.length === 0) return;

  const media = parseAgentMedia(agentMediaRaw as string | null | undefined);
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
        if (media?.msxTutorialText) {
          await evolutionApi.sendTextMessage(
            instanceName,
            phone,
            media.msxTutorialText
          );
        }
        if (media?.msxIconUrl) {
          await new Promise((r) => setTimeout(r, 800));
          await evolutionApi.sendMediaMessage(
            instanceName,
            phone,
            media.msxIconUrl,
            'image'
          );
        }
        if (media?.msxVideoUrl) {
          await new Promise((r) => setTimeout(r, 1000));
          await evolutionApi.sendMediaMessage(
            instanceName,
            phone,
            media.msxVideoUrl,
            'video'
          );
        }
      }
    } catch (mediaErr: any) {
      logger.error(
        `[ChatbotMedia] Falha ao enviar a mídia '${asset}' do roteiro para ${phone} — a resposta de texto já foi enviada; seguindo sem a mídia`,
        mediaErr
      );
    }
  }
}

export async function runChatbotAiResponse(params: {
  phone: string;
  text: string;
  instanceName: string;
  contactName: string | null;
  company: any;
  config: any;
  apiKey: string;
}): Promise<void> {
  const { phone, text, instanceName, contactName, company, config, apiKey } =
    params;
  const companyKnowledgeSection = buildCompanyKnowledgeSection(company);
  const contactMemory = await getContactMemory(phone);
  const memoryPromptSection = formatMemoryForPrompt(contactMemory);
  const historyPrompt = await buildChatHistoryPrompt({
    phone,
    instanceName,
    apiKey,
    aiModel: config.aiModel || undefined,
  });

  const flowScript = (config.flowScript || '').trim();
  const flowSection = flowScript ? `\n${flowScript}\n` : '';
  const prompt = `${config.aiContext}
${HUMAN_EMULATION_RULES}
${flowSection}
${companyKnowledgeSection}
${memoryPromptSection}

Histórico da conversa recente com o cliente:
${historyPrompt || 'Nenhuma conversa anterior registrada.'}

Cliente diz: "${text}"
Gere uma resposta curta, educada, prestativa e muito natural para o WhatsApp do cliente. Responda como "Você". Não adicione prefixos como "Você:" na resposta final.`;

  const aiResponse = await generateProviderCompletion(
    prompt,
    apiKey,
    config.aiModel || undefined
  );
  if (!aiResponse) return;

  let cleanResponse = aiResponse
    .replace(/^(Você|Atendente|Suporte|Equipe|AI|IA|Bot):\s*/i, '')
    .trim();
  const actionRegex = /\[\[SIGMA_ACTION:([A-Z_]+)(?::([^\]]+))?\]\]/gi;
  const actions = [...cleanResponse.matchAll(actionRegex)];
  if (actions.length > 0)
    cleanResponse = cleanResponse.replace(actionRegex, '').trim();

  const mainAction = actions.find((a) =>
    ['CREATE_TRIAL', 'CHECK_EXPIRY', 'RESYNC'].includes(a[1].toUpperCase())
  );
  let actionResult = '';
  if (mainAction) {
    const actionType = mainAction[1].toUpperCase();
    const actionParam = mainAction[2]?.trim() || '';
    if (actionType === 'CREATE_TRIAL') {
      actionResult = (
        await createTrialForLead(phone, actionParam, config.trialPanelConfig)
      ).message;
    } else if (actionType === 'CHECK_EXPIRY') {
      actionResult = (await checkCustomerExpiry(phone)).message;
    } else if (actionType === 'RESYNC') {
      actionResult = (await resyncCustomer(phone)).message;
    }
  }

  const mediaAssets = [
    ...new Set(
      actions
        .filter((a) => a[1].toUpperCase() === 'SEND_MEDIA')
        .map((a) => (a[2] || '').trim().toLowerCase())
        .filter(Boolean)
    ),
  ];

  const mediaBeforeResult = mediaAssets.includes('msx') && !!actionResult;
  if (actionResult && !mediaBeforeResult) {
    cleanResponse = cleanResponse
      ? `${cleanResponse}\n\n${actionResult}`
      : actionResult;
  }
  const fullResponse = mediaBeforeResult
    ? cleanResponse
      ? `${cleanResponse}\n\n${actionResult}`
      : actionResult
    : cleanResponse;

  const parts = splitMessageIntoNaturalParts(cleanResponse);
  if (parts.length === 1) {
    const typingDelay = Math.min(Math.max(parts[0].length * 35, 1500), 5000);
    await evolutionApi.sendTextMessage(
      instanceName,
      phone,
      parts[0],
      typingDelay
    );
  } else {
    const delay1 = Math.min(Math.max(parts[0].length * 35, 1200), 3500);
    await evolutionApi.sendTextMessage(instanceName, phone, parts[0], delay1);
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1000));
    const delay2 = Math.min(Math.max(parts[1].length * 30, 1000), 3000);
    await evolutionApi.sendTextMessage(instanceName, phone, parts[1], delay2);
  }

  await sendRequestedMediaAssets({
    mediaAssets,
    agentMediaRaw: config.agentMedia,
    instanceName,
    phone,
  });

  if (mediaBeforeResult) {
    await evolutionApi.sendTextMessage(instanceName, phone, actionResult);
  }

  await prisma.chatbotLog.create({
    data: { phone, messageIn: text, messageOut: fullResponse, source: 'AI' },
  });
  markResponded(phone);
  extractAndUpdateMemoryAsync(
    phone,
    text,
    fullResponse,
    apiKey,
    contactName,
    config.aiModel || undefined
  );
}

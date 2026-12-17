export type Intensity = 'soft' | 'moderate' | 'aggressive';
export type ContextPreset = 'friend' | 'sales' | 'support' | 'love' | 'custom';

export interface WarmupInstanceOption {
  name: string;
  status: string;
  phone?: string | null;
}

export interface WarmupGroupOption {
  id: string;
  subject: string;
}

export const INTENSITY_CONFIG: Record<
  Intensity,
  {
    label: string;
    initial: number;
    max: number;
    days: number;
    description: string;
    icon: string;
  }
> = {
  soft: {
    label: 'Suave',
    initial: 5,
    max: 80,
    days: 30,
    description:
      'Ideal para chips novos. 5 msgs/dia → até 80/dia em 30 dias. Menor risco.',
    icon: '🌱',
  },
  moderate: {
    label: 'Moderado',
    initial: 8,
    max: 120,
    days: 21,
    description:
      'Equilíbrio entre velocidade e segurança. 8 msgs/dia → até 120/dia em 21 dias.',
    icon: '🔥',
  },
  aggressive: {
    label: 'Agressivo',
    initial: 12,
    max: 150,
    days: 14,
    description:
      'Para chips com algum histórico. 12 msgs/dia → até 150/dia em 14 dias. Maior risco.',
    icon: '⚡',
  },
};

export const CUSTOM_CONTEXT_DEFAULT =
  'Você é responsável por simular conversas extremamente humanas entre duas pessoas no WhatsApp.\n\nSiga exatamente as instruções abaixo para definir o comportamento da conversa.\n\nPERSONAS:\n[Descreva quem são os participantes.]\n\nOBJETIVO DA CONVERSA:\n[Explique qual é o contexto da conversa.]\n\nESTILO:\n- Natural e espontâneo.\n- Linguagem brasileira.\n- Mensagens variadas.\n- Uso moderado de gírias.\n- Emojis ocasionais.\n- Perguntas naturais.\n- Sem parecer uma IA.\n\nCOMPORTAMENTO:\n- Nem todas as mensagens precisam receber resposta imediata.\n- Alterne mensagens curtas e longas.\n- Inclua pausas naturais entre as conversas.\n- Evite repetir frases.\n- Os participantes podem enviar áudios, fotos, figurinhas e GIFs (descrevendo apenas como "[áudio]", "[foto]", "[figurinha]" ou "[GIF]").\n- Os assuntos devem evoluir naturalmente.\n- Nunca gere mensagens idênticas ou padronizadas.\n- Faça a conversa parecer uma troca real entre duas pessoas durante dias ou semanas.';

export const CONTEXT_PRESETS: Record<
  ContextPreset,
  { label: string; description: string; prompt: string }
> = {
  friend: {
    label: 'Amizade Casual',
    description:
      'Conversas atuais do dia a dia sobre entregas, séries, Reels, futebol, treinos e planos. Ideal para maturação natural.',
    prompt:
      'Simule uma conversa atual e espontânea entre dois amigos brasileiros no WhatsApp.\n\nCaracterísticas da conversa:\n- Fale sobre assuntos atuais do cotidiano no Brasil: pedidos no iFood, encomendas da Shopee/Mercado Livre, séries e filmes recentes do streaming, Reels/TikTok que viralizaram, futebol da rodada, treino/academia/corrida, home office, uso de IA no trabalho, promoções, Pix, comida na airfryer e planos pro fim de semana.\n- Use linguagem informal e atual do WhatsApp brasileiro.\n- Use abreviações naturais como vc, pq, blz, bora, fechou, kkk, mano, véi, mds, top, suave, tranquilo, tmj quando fizer sentido.\n- Utilize emojis ocasionalmente (😂😅👍🔥🤝😁), sem exagerar.\n- Alterne mensagens bem curtas ("kkk", "bora", "vdd", "sério?") e frases rápidas de 1 a 2 linhas.\n- Faça perguntas naturais e varie os assuntos sem repetir frases ou clichês.\n- Nunca utilize respostas robóticas ou formais.',
  },
  sales: {
    label: 'Comercial / Vendas',
    description:
      'Simula um cliente atual tirando dúvidas sobre produtos, PIX, frete, prazos e condições.',
    prompt:
      'Simule uma conversa atual entre um cliente e uma empresa brasileira pelo WhatsApp de forma natural.\n\nCaracterísticas da conversa:\n- O cliente tira dúvidas sobre produtos ou serviços, pergunta valores, desconto no PIX, parcelamento, garantia, frete ou prazo de entrega.\n- O vendedor responde de forma ágil, educada e natural, entendendo o que o cliente precisa antes de passar a oferta.\n- Use linguagem informal e realista do WhatsApp comercial atual (vc, pq, blz, combinado, fechado, tranquilo).\n- Utilize emojis ocasionalmente (😊👍📦💰🔥), sem exagerar.\n- Varie mensagens curtas e médias, mantendo fluidez sem parecer robô ou resposta automática.',
  },
  support: {
    label: 'Suporte Técnico',
    description:
      'Simula um atendimento realista de pós-venda sobre acesso, app, entrega ou configuração.',
    prompt:
      'Simule uma conversa atual entre um cliente e o suporte técnico de uma empresa pelo WhatsApp.\n\nCaracterísticas da conversa:\n- O cliente relata dúvidas práticas do dia a dia (login no app, código de rastreio, atualização, nota fiscal, configuração ou erro na tela).\n- O atendente responde com empatia e objetividade, fazendo perguntas simples para resolver rápido.\n- O cliente pode mandar mensagens curtas como "já atualizei", "agora foi", "valeu", "ainda deu erro".\n- Utilize linguagem natural e humana de WhatsApp, sem parecer script engessado.',
  },
  love: {
    label: 'Namorados',
    description:
      'Simula um casal atual trocando mensagens carinhosas sobre rotina, séries, delivery e planos.',
    prompt:
      'Simule uma conversa atual entre dois namorados brasileiros que conversam todo dia no WhatsApp.\n\nCaracterísticas da conversa:\n- Assuntos do dia a dia atual: trabalho/home office, almoço/delivery, treino, série que estão vendo juntos, vídeo engraçado, planos pro fim de semana, saudade, rotina e descanso.\n- Demonstrações naturais de carinho como "amor", "vida", "mozão", "lindo(a)", "bom dia", "dorme bem", "te amo", sem exagero.\n- Misture mensagens curtinhas ("kkk", "sério?", "tô indo", "já já") com respostas um pouco maiores.\n- Use abreviações comuns (vc, pq, tbm, né, kkk, rs, mds) e emojis ocasionais (❤️🥰😂😘🤍😊).\n- Mantenha continuidade natural entre os assuntos e evite repetir frases prontas.',
  },
  custom: {
    label: 'Personalizado',
    description:
      'Escreva seu próprio prompt para definir exatamente o comportamento da Inteligência Artificial.',
    prompt: CUSTOM_CONTEXT_DEFAULT,
  },
};

export const WARMUP_SECTION_LABEL_STYLE = {
  fontSize: '0.82rem',
  fontWeight: 700,
  color: 'rgba(255,255,255,0.85)',
  marginBottom: '0.4rem',
  display: 'block',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.05em',
};

export const WARMUP_INPUT_STYLE = {
  width: '100%',
  padding: '0.75rem',
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '10px',
  color: '#fff',
  outline: 'none',
};

export const WARMUP_SUB_INPUT_STYLE = {
  width: '100%',
  padding: '0.55rem',
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '8px',
  color: '#fff',
  outline: 'none',
  fontSize: '0.8rem',
};

export const WARMUP_MODE_CARD_STYLE = {
  padding: '0.75rem',
  background: 'rgba(255,255,255,0.02)',
  border: '1px solid rgba(255,255,255,0.06)',
  borderRadius: '12px',
};

export function validateWarmupStepOne(args: {
  sourceInstance: string;
  enableChat: boolean;
  enableGroup: boolean;
  enableStatus: boolean;
  targetInstance: string;
  targetPhonesInput: string;
  targetGroupInput: string;
}): string | null {
  if (!args.sourceInstance) return 'Selecione a instância de origem.';
  if (
    !args.enableChat &&
    !args.enableGroup &&
    !args.enableStatus &&
    !args.targetInstance
  ) {
    return 'Selecione pelo menos um modo de aquecimento.';
  }
  if (
    args.enableChat &&
    !args.targetPhonesInput.trim() &&
    !args.targetInstance
  ) {
    return 'Informe os telefones de destino.';
  }
  if (args.enableGroup && !args.targetGroupInput.trim())
    return 'Informe o JID do Grupo.';
  if (args.enableGroup && !args.targetGroupInput.trim().endsWith('@g.us')) {
    return 'O JID do grupo deve terminar com @g.us';
  }
  return null;
}

export function buildWarmupSubmitPayload(args: {
  name: string;
  sourceInstance: string;
  targetInstance: string;
  instances: WarmupInstanceOption[];
  enableChat: boolean;
  enableGroup: boolean;
  enableStatus: boolean;
  targetPhonesInput: string;
  targetGroupInput: string;
  contextPreset: ContextPreset;
  customContextInput: string;
  intensity: Intensity;
  startHour: number;
  endHour: number;
  startDay: number;
  statusFrequency: number;
  statusType: 'text' | 'image' | 'random';
  continuousMode: boolean;
}): { error?: string; payload?: Record<string, unknown> } {
  if (!args.sourceInstance)
    return { error: 'Instância de origem é obrigatória.' };
  if (
    !args.enableChat &&
    !args.enableGroup &&
    !args.enableStatus &&
    !args.targetInstance
  ) {
    return { error: 'Selecione pelo menos um modo de aquecimento.' };
  }

  const phonesList: string[] = [];
  if (args.targetInstance) {
    const targetInstObj = args.instances.find(
      (i) => i.name === args.targetInstance
    );
    if (!targetInstObj?.phone) {
      return {
        error:
          'A instância de resposta selecionada não possui um número de telefone registrado.',
      };
    }
    phonesList.push(targetInstObj.phone);
  }

  if (args.enableChat) {
    const chatPhones = args.targetPhonesInput
      .split(/[\s,;]+/)
      .map((p) => p.replace(/\D/g, ''))
      .filter(Boolean);
    if (chatPhones.length === 0 && !args.targetInstance) {
      return { error: 'Insira pelo menos um telefone de destino válido.' };
    }
    phonesList.push(...chatPhones);
  }

  if (args.enableGroup) {
    const gJid = args.targetGroupInput.trim();
    if (!gJid || !gJid.endsWith('@g.us')) {
      return {
        error:
          'Por favor, informe um JID de grupo válido (deve terminar com @g.us).',
      };
    }
    phonesList.push(gJid);
  }

  if (args.enableStatus && phonesList.length === 0) phonesList.push('STATUS');
  if (args.startHour >= args.endHour)
    return { error: 'Hora de início deve ser menor que hora de fim.' };

  const selectedPreset = CONTEXT_PRESETS[args.contextPreset];
  const finalContext =
    args.contextPreset === 'custom'
      ? args.customContextInput
      : selectedPreset.prompt;
  if (args.contextPreset === 'custom' && !args.customContextInput.trim()) {
    return {
      error: 'Por favor, escreva a instrução da sua persona personalizada.',
    };
  }

  const config = INTENSITY_CONFIG[args.intensity];
  return {
    payload: {
      name: args.name || undefined,
      sourceInstance: args.sourceInstance,
      targetInstance: args.targetInstance || null,
      targetPhone: phonesList[0],
      targetPhones: phonesList.join(','),
      customContext: finalContext,
      isGroup: false,
      totalDays: config.days,
      initialMsgsPerDay: config.initial,
      maxMsgsPerDay: config.max,
      startHour: args.startHour,
      endHour: args.endHour,
      startDay: args.startDay,
      enableStatus: args.enableStatus,
      statusFrequency: args.statusFrequency,
      statusType: args.statusType,
      continuousMode: args.continuousMode,
    },
  };
}

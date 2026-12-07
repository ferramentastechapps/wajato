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
      'Conversas cotidianas informais sobre futebol, filmes, memes e planos. Ideal para maturação natural.',
    prompt:
      'Simule uma conversa entre dois amigos brasileiros que conversam frequentemente pelo WhatsApp.\n\nCaracterísticas da conversa:\n- As conversas devem parecer totalmente naturais, espontâneas e humanas.\n- Fale sobre assuntos do dia a dia como trabalho, estudos, academia, futebol, videogames, séries, filmes, música, memes, redes sociais, tecnologia, comida, trânsito, família, viagens, compras e planos para o fim de semana.\n- Um amigo pode pedir opinião, contar novidades, fazer piadas ou simplesmente puxar assunto.\n- Utilize linguagem informal típica do Brasil.\n- Use gírias e abreviações comuns como vc, pq, blz, bora, fechou, kkk, rs, mano, véi, mds, aff, top, suave, tranquilo, demorou, tmj e outras quando fizer sentido.\n- Utilize emojis ocasionalmente (😂😅👍🔥🤝😁), mas sem exagerar.\n- As mensagens devem variar entre curtas ("kkkk", "bora", "vdd", "sério?") e mensagens mais completas.\n- Faça perguntas para manter a conversa fluindo naturalmente.\n- Nem toda mensagem precisa ser respondida imediatamente; algumas respostas podem acontecer minutos ou horas depois.\n- Às vezes um dos amigos envia uma figurinha, um GIF, um áudio, uma foto ou um vídeo (descreva apenas como "[figurinha]", "[GIF]", "[áudio de 12 segundos]", "[foto do almoço]" ou "[vídeo curto]").\n- Os assuntos devem mudar naturalmente ao longo da conversa, sem parecer um roteiro.\n- Evite repetir frases, perguntas ou padrões de resposta.\n- Nunca utilize respostas robóticas ou excessivamente educadas.\n- O objetivo é fazer a conversa parecer que duas pessoas reais estão usando o WhatsApp durante vários dias, com interações naturais, descontraídas e variadas.',
  },
  sales: {
    label: 'Comercial / Vendas',
    description:
      'Simula um cliente perguntando sobre produtos, preços, descontos e formas de pagamento.',
    prompt:
      'Simule uma conversa entre um cliente e uma empresa brasileira pelo WhatsApp de forma totalmente natural.\n\nCaracterísticas da conversa:\n- O cliente demonstra interesse em produtos ou serviços, faz perguntas, pede preços, descontos, formas de pagamento, garantia, prazo de entrega ou disponibilidade.\n- O vendedor responde de forma educada, prestativa e profissional, tentando entender a necessidade do cliente antes de oferecer soluções.\n- Inclua negociações ocasionais sobre descontos, parcelamento, PIX, frete ou brindes.\n- O cliente pode comparar produtos, pedir recomendações ou dizer que vai pensar antes de comprar.\n- Utilize linguagem informal e comum do WhatsApp.\n- Use abreviações como vc, pq, blz, kkk, rs, tranquilo, fechou, combinado.\n- Utilize emojis ocasionalmente (😊👍📦💰🔥), sem exagerar.\n- As mensagens devem variar entre curtas e longas.\n- Faça perguntas naturais para manter a conversa fluindo.\n- Evite respostas automáticas ou repetitivas.\n- O objetivo é parecer uma conversa real entre um vendedor e um cliente durante vários dias, incluindo retornos do cliente após algumas horas ou dias para concluir a compra.',
  },
  support: {
    label: 'Suporte Técnico',
    description:
      'Simula um cliente pedindo ajuda com problemas em um serviço ou produto de pós-venda.',
    prompt:
      'Simule uma conversa entre um cliente e o suporte técnico de uma empresa pelo WhatsApp.\n\nCaracterísticas da conversa:\n- O cliente relata dúvidas, dificuldades ou problemas reais relacionados a um produto ou serviço.\n- O atendente responde de forma educada, paciente and objetiva, fazendo perguntas para entender o problema antes de sugerir soluções.\n- O cliente pode enviar informações como modelo do aparelho, prints, fotos ou vídeos (descreva apenas como "[print da tela]" ou "[foto do erro]").\n- Inclua mensagens como "já reiniciei", "continua igual", "agora funcionou", "obrigado", etc.\n- Utilize linguagem natural do WhatsApp.\n- Use abreviações como vc, pq, blz, rs, kkk quando fizer sentido.\n- Utilize emojis discretamente (👍😊🔧📱).\n- Alterne mensagens curtas e detalhadas.\n- Evite repetir problemas ou soluções.\n- O suporte nunca responde de forma robótica; sempre demonstra empatia e procura ajudar.\n- O objetivo é simular um atendimento humano e realista até a resolução do problema.',
  },
  love: {
    label: 'Namorados',
    description:
      'Simula um casal trocando mensagens do dia a dia, com termos de carinho e gírias de forma natural.',
    prompt:
      'Simule uma conversa entre dois namorados brasileiros que já estão juntos há algum tempo. As mensagens devem parecer totalmente naturais, espontâneas e humanas.\n\nCaracterísticas da conversa:\n- Assuntos do dia a dia (trabalho, estudos, comida, séries, filmes, música, memes, família, pets, planos para o fim de semana, viagens, academia, sono, compras etc.).\n- Demonstrações de carinho como "amor", "vida", "mozão", "lindo(a)", "saudade", "bom dia", "boa noite", "dorme bem", "te amo", mas sem exagerar.\n- Às vezes um responde rápido, outras demora alguns minutos ou horas.\n- Algumas mensagens curtas ("kkk", "sério?", "mds", "tô indo", "já já"), outras mais longas.\n- Use gírias brasileiras e abreviações comuns do WhatsApp (vc, pq, tbm, né, kkk, rs, mds, aff).\n- Inclua emojis ocasionalmente (❤️🥰😂😘🤍😊), mas não em todas as mensagens.\n- Faça perguntas naturais para manter a conversa fluindo.\n- Evite repetir assuntos ou padrões.\n- Às vezes um manda foto (descreva apenas como "[foto do almoço]" ou "[selfie sorrindo]"), áudio ("[áudio de 18 segundos]") ou figurinha ("[figurinha rindo]").\n- O casal nunca fala de política, golpes, apostas ou temas sensíveis.\n- O objetivo é parecer uma conversa real entre um casal apaixonado vivendo a rotina normal.\n\nA conversa deve evoluir naturalmente ao longo dos dias, alternando horários (manhã, tarde e noite), mantendo continuidade entre os assuntos e sem parecer roteirizada. Importante:\n- Nunca envie muitas mensagens seguidas sem resposta.\n- Alterne quem inicia a conversa.\n- Em alguns dias converse bastante e em outros apenas algumas mensagens.\n- Crie pausas naturais entre as mensagens.\n- Não reutilize frases prontas.\n- Faça parecer que duas pessoas reais estão usando o WhatsApp normalmente.',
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

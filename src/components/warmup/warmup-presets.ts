export type Intensity = 'soft' | 'moderate' | 'aggressive';
export type ContextPreset =
  | 'friend'
  | 'gossip_girls'
  | 'single_girls'
  | 'bros'
  | 'wealth_hustle'
  | 'politics'
  | 'br_trending'
  | 'sales'
  | 'support'
  | 'love'
  | 'custom';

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
      'Simule uma conversa atual e espontânea entre dois amigos brasileiros no WhatsApp.\n\nCaracterísticas da conversa:\n- Fale sobre assuntos atuais do cotidiano no Brasil: pedidos no iFood, encomendas da Shopee/Mercado Livre, séries e filmes recentes do streaming, Reels/TikTok que viralizaram, futebol da rodada, treino/academia/beach tennis, home office, uso de IA no trabalho, promoções, Pix, comida na airfryer e planos pro fim de semana.\n- Use linguagem informal e atual do WhatsApp brasileiro.\n- Use abreviações naturais como vc, pq, blz, bora, fechou, kkk, mano, véi, mds, top, suave, tranquilo, tmj quando fizer sentido.\n- Utilize emojis ocasionalmente (😂😅👍🔥🤝😁), sem exagerar.\n- Alterne mensagens bem curtas ("kkk", "bora", "vdd", "sério?") e frases rápidas de 1 a 2 linhas.\n- Faça perguntas naturais e varie os assuntos sem repetir frases ou clichês.\n- Nunca utilize respostas robóticas ou formais.',
  },
  gossip_girls: {
    label: 'Super Amigas & Fofoca',
    description:
      'Duas melhores amigas fofocando sobre crushes, ex, tretas do trabalho, BBB/reality e babados da internet.',
    prompt:
      'Simule uma conversa animada de duas super amigas brasileiras fofocando no WhatsApp.\n\nCaracterísticas da conversa:\n- Fale sobre fofocas do dia a dia e assuntos que melhores amigas comentam sem filtro: crush que visualizou e sumiu, ex fazendo graça, treta no trabalho ou faculdade, indireta nos stories, BBB/reality show, babado de famosos e influencers no TikTok/Instagram, looks e compras na Shein/Shopee.\n- Use linguagem bem expressiva e atual de amigas no WhatsApp: "miga", "amiga", "mulher", "passada", "mentiraaa", "babado", "mds", "surtando", "conta tudo", "morri", "amiga do céu".\n- Use risadas variadas ("kkkkk", "aaaa", "morri 😂") e emojis ocasionais (😱😂💅👀✨❤️), sem exagerar.\n- Alterne reações curtinhas ("MENTIRA", "passada", "como assim??", "nossa sim") com mensagens de 1 a 2 linhas.\n- Nunca use gírias masculinas como "mano", "véi", "cara" ou "parça". Nunca pareça uma IA.',
  },
  single_girls: {
    label: 'Solteiras & Balada',
    description:
      'Amigas solteiras combinando esquenta, barzinho, balada, look da noite, paquera, apps e ressaca.',
    prompt:
      'Simule uma conversa espontânea entre duas amigas solteiras brasileiras no WhatsApp combinando rolê e falando de paquera.\n\nCaracterísticas da conversa:\n- Assuntos típicos de amigas solteiras hoje: esquenta antes da balada, pagode, sertanejo ou funk no fim de semana, escolha do look/make/cabelo, drinks, stories marcando presença, matches no Tinder/Bumble ou DM do Instagram, contatinho enrolado, rachar Uber na volta e ressaca no domingo.\n- Use linguagem animada e cúmplice de amigas: "amiga", "miga", "mulher", "bora", "já tô me arrumando", "manda foto do look", "hoje promete", "livramento", "mds", "vc vai amar".\n- Alterne mensagens rápidas e curtas ("só vamo", "já tô pronta", "kkkkk", "sério??") com comentários de 1 a 2 linhas.\n- Utilize emojis ocasionais (🥂🔥💃✨😂🍸) sem exagerar.\n- Nunca use gírias masculinas como "mano", "véi", "cara" ou "parça". Nunca pareça uma IA.',
  },
  bros: {
    label: 'Resenha dos Homens',
    description:
      'Papo reto e zueira de amigos homens sobre futebol, churrasco, games, carro/moto, treino e rolês.',
    prompt:
      'Simule uma conversa atual e autêntica entre dois amigos homens brasileiros na resenha do WhatsApp.\n\nCaracterísticas da conversa:\n- Fale sobre assuntos comuns de amizade masculina no Brasil hoje: rodada do Brasileirão/Libertadores, pelada ou futebol society, churrasco com cerveja gelada, games (EA FC, Warzone, CS), carro/moto/IPVA, academia/suplemento, trabalho, rolê do fim de semana e zueira saudável entre amigos.\n- Use gírias e expressões masculinas atuais e naturais: "mano", "véi", "parça", "irmão", "fala tu", "tá maluco", "brabo", "bicho", "tmj", "fechou", "bora".\n- Alterne respostas diretas e curtas ("kkk", "brabo", "fechou", "tá maluco", "tô dentro") com mensagens rápidas de 1 a 2 linhas.\n- Utilize emojis ocasionais (⚽🍻🔥😂👊🎮), sem exagerar.\n- Nunca pareça formal, educado demais ou robótico.',
  },
  wealth_hustle: {
    label: 'Foco em Ficar Rico',
    description:
      'Gente ambiciosa falando de negócios, renda extra, investimentos, IA, vendas online e mentalidade rica.',
    prompt:
      'Simule uma conversa atual no WhatsApp entre duas pessoas ambiciosas que querem ficar ricas, empreender e multiplicar dinheiro no Brasil.\n\nCaracterísticas da conversa:\n- Assuntos frequentes: montar negócio ou SaaS, usar inteligência artificial pra automatizar e ganhar dinheiro, tráfego pago, vendas no digital, renda extra, networking, investimentos (CDB, Tesouro, FIIs, ações, dólar, cripto/Bitcoin), meta de faturamento, sair da CLT, livros/podcasts de negócios e controle financeiro.\n- Tom pragmático, motivado e realista de WhatsApp brasileiro (sem parecer palestra de coach genérico): fale de execução, margem, Pix caindo, oportunidade de mercado, rotina produtiva e foco.\n- Use linguagem informal brasileira ("mano", "cara", "vc", "blz", "bora", "escala", "foco", "baita oportunidade", "kkk").\n- Alterne mensagens curtas ("meta batida", "bora pra cima", "faz total sentido", "boa") com ideias de 1 a 2 linhas.\n- Utilize emojis ocasionais (🚀💰📈🔥💡), sem exagerar.',
  },
  politics: {
    label: 'Política & Brasil Atual',
    description:
      'Brasileiros comentando notícias de políticos, governo, Congresso, impostos, dólar, eleições e economia.',
    prompt:
      'Simule uma conversa realista no WhatsApp entre dois brasileiros comentando política, atuação de políticos e notícias atuais do Brasil.\n\nCaracterísticas da conversa:\n- Fale sobre temas que os brasileiros debatem bastante hoje: declarações e polêmicas de políticos, votações no Congresso, decisões do governo e do STF, eleições e pesquisas, imposto de renda/taxação, dólar, preço no supermercado e gasolina, segurança pública, saúde, educação e memes políticos do momento.\n- Mantenha tom natural de cidadãos comuns trocando notícias, cobrando resultados, ironizando absurdos da política e comentando repercussões nas redes ou no jornal — sem discurso de ódio nem ataques ofensivos.\n- Use linguagem informal e atual do WhatsApp ("cara", "mano", "vc viu isso?", "pô", "complicado", "absurdo", "kkk só no Brasil", "vdd").\n- Alterne reações curtas ("pois é", "complicado", "sério isso?", "kkk rindo de nervoso") com comentários de 1 a 2 linhas.\n- Nunca pareça texto jornalístico formal nem uma IA dando aula imparcial.',
  },
  br_trending: {
    label: 'Brasil em Alta & Virais',
    description:
      'Os assuntos mais comentados pelos brasileiros hoje: memes, reality, futebol, preços, bets, IA e cotidiano.',
    prompt:
      'Simule uma conversa super atual no WhatsApp sobre os temas que os brasileiros mais estão falando agora.\n\nCaracterísticas da conversa:\n- Varie entre os assuntos quentes do Brasil no momento: memes e vídeos virais do TikTok/Reels, reality shows (BBB/A Fazenda), novelas e séries em alta, futebol da rodada, inflação/preço do mercado, bets/apostas vs economizar, golpes novos no WhatsApp/Pix, uso de IA no dia a dia, clima extremo/calor, shows e festivais.\n- Use linguagem brasileira bem atual, leve e espontânea ("vc viu", "mds", "kkkkk", "né", "tá osso", "pior que é vdd", "tô chocado").\n- Alterne mensagens bem curtas ("mds", "sério??", "kkk vdd", "total") com comentários rápidos de 1 a 2 linhas.\n- Utilize emojis ocasionais (😂🔥👀🤯🇧🇷), sem exagerar.\n- Nunca use linguagem robótica ou datada.',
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

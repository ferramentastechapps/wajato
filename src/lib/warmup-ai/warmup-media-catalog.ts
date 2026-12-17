// ─── Áudios de Warmup (OGG/OPUS — compatível com WhatsApp PTT) ───────────────
export const WARMUP_AUDIO_URLS = [
  'https://archive.org/download/testmp3testfile/testmp3testfile_64kb.ogg',
  'https://archive.org/download/acousticguitar_201507/ag_b01.ogg',
  'https://archive.org/download/testmp3testfile/testmp3testfile_128kb.ogg',
  'https://filesamples.com/samples/audio/ogg/sample1.ogg',
  'https://filesamples.com/samples/audio/ogg/sample2.ogg',
  'https://filesamples.com/samples/audio/ogg/sample3.ogg',
  'https://cdn.freesound.org/previews/28/28693_236757-lq.ogg',
  'https://cdn.freesound.org/previews/66/66717_931655-lq.ogg',
  'https://www.vorbis.com/music/Hydrate-Kenny_Beltrey.ogg',
];

// ─── Enquetes de Warmup ──────────────────────────────────────────────────────
export const WARMUP_POLLS = [
  {
    name: 'Hoje vai de marmita ou delivery?',
    options: [
      'Marmita de casa 🍱',
      'iFood mesmo 🛵',
      'Restaurante perto 🍽️',
      'Lanche rápido 🥪',
    ],
  },
  {
    name: 'Você rende mais no home office ou presencial?',
    options: [
      'Home office 100% 💻',
      'Híbrido é o ideal ⚖️',
      'Prefiro presencial 🏢',
      'Tanto faz, só quero café ☕',
    ],
  },
  {
    name: 'Qual é sua bebida obrigatória pela manhã?',
    options: [
      'Café sem açúcar ☕',
      'Café com leite 🥛',
      'Suco natural 🍊',
      'Só água mesmo 💧',
    ],
  },
  {
    name: 'Como tá o clima aí hoje?',
    options: [
      'Calor absurdo 🔥',
      'Friozinho bom 🧥',
      'Nublado ☁️',
      'Chovendo 🌧️',
    ],
  },
  {
    name: 'Qual é a boa do fim de semana?',
    options: [
      'Churrasco / rolê com amigos 🥳',
      'Maratonar série em casa 🛋️',
      'Treino ou corrida 🏃',
      'Dormir até tarde 😴',
    ],
  },
  {
    name: 'Como tá a fase do seu time nessa temporada?',
    options: [
      'Embalado! ⚽🏆',
      'Só passando raiva 😬',
      'Oscilando demais 😭',
      'Nem tô acompanhando 🤷',
    ],
  },
  {
    name: 'Onde você passa mais tempo assistindo vídeo?',
    options: [
      'YouTube 📺',
      'Reels / TikTok 📱',
      'Netflix / Max 🎬',
      'Prime Video 📦',
    ],
  },
  {
    name: 'Prefere resolver tudo por áudio ou texto?',
    options: [
      'Texto curto ✍️',
      'Áudio rápido 🎙️',
      'Depende do assunto 😄',
      'Ligação só em emergência 📞',
    ],
  },
];

// ─── vCards (Contatos Fictícios) ─────────────────────────────────────────────
export const WARMUP_VCARDS = [
  {
    displayName: 'Ana Paula Santos',
    vcard:
      'BEGIN:VCARD\nVERSION:3.0\nFN:Ana Paula Santos\nTEL;type=CELL;type=VOICE;waid=5511987654321:+55 11 98765-4321\nEND:VCARD',
  },
  {
    displayName: 'Carlos Eduardo Lima',
    vcard:
      'BEGIN:VCARD\nVERSION:3.0\nFN:Carlos Eduardo Lima\nTEL;type=CELL;type=VOICE;waid=5521976543210:+55 21 97654-3210\nEND:VCARD',
  },
  {
    displayName: 'Fernanda Costa',
    vcard:
      'BEGIN:VCARD\nVERSION:3.0\nFN:Fernanda Costa\nTEL;type=CELL;type=VOICE;waid=5531965432109:+55 31 96543-2109\nEND:VCARD',
  },
  {
    displayName: 'Ricardo Mendes',
    vcard:
      'BEGIN:VCARD\nVERSION:3.0\nFN:Ricardo Mendes\nTEL;type=CELL;type=VOICE;waid=5541954321098:+55 41 95432-1098\nEND:VCARD',
  },
  {
    displayName: 'Juliana Oliveira',
    vcard:
      'BEGIN:VCARD\nVERSION:3.0\nFN:Juliana Oliveira\nTEL;type=CELL;type=VOICE;waid=5551943210987:+55 51 94321-0987\nEND:VCARD',
  },
];

// ─── Banco de Tópicos de Conversa (Atuais e Cotidianos) ──────────────────────
export const CONVERSATION_TOPICS = [
  'pedido no iFood ou entrega que demorou/chegou rápido',
  'encomenda da Shopee ou Mercado Livre parada no rastreio',
  'uma série ou filme novo no streaming que vale a pena maratonar',
  'um Reels ou vídeo curto engraçado que apareceu no feed hoje',
  'futebol da rodada atual (Brasileirão, Libertadores ou Copa)',
  'o preço das coisas no mercado ou no café da esquina',
  'usar inteligência artificial pra agilizar trabalho ou estudo',
  'treino na academia, corrida de rua ou beach tennis',
  'home office vs trânsito e correria no presencial',
  'receita rápida na airfryer que deu certo (ou errado)',
  'cupom, cashback ou promoção relâmpago que achou online',
  'podcast ou corte interessante que ouviu no caminho',
  'o calor absurdo ou mudança brusca de tempo hoje',
  'churrasco, barzinho ou descanso pro fim de semana',
  'atualização do WhatsApp/celular que mudou tudo de lugar',
  'um lugar ou viagem bate-volta que tá querendo fazer',
  'música ou show recente que tá todo mundo comentando',
  'café da manhã ou almoço de hoje',
  'pet fazendo bagunça ou dormindo em posição estranha',
  'jogo no celular, console ou PC que voltou a jogar',
  'sono acumulado da semana e vontade de tirar um cochilo',
  'golpe ou mensagem suspeita bizarra que tentaram mandar no WhatsApp',
  'compra de algum gadget, fone bluetooth ou acessório novo',
  'chuva forte que pegou de surpresa no meio da tarde',
  'aniversário, amigo oculto ou confraternização chegando',
  'documentário ou caso de true crime que prendeu a atenção',
  'restaurante, hamburgueria ou cafeteria nova que abriu no bairro',
  'organizar contas do mês e Pix que não para de sair',
  'dica de aplicativo útil ou ferramenta pra produtividade',
  'preguiça pós-almoço tentando render no trabalho',
];

// ─── Emojis de Resposta Rápida e Reações ─────────────────────────────────────
export const QUICK_EMOJI_RESPONSES = [
  '😂',
  '👍',
  '❤️',
  '😅',
  '🙌',
  '🤣',
  '😍',
  '🔥',
  '💯',
  '😎',
  '👏',
  '😮',
  '🫡',
  '🤙',
  '😂😂',
  '👍👍',
  '❤️🔥',
];

export const WARMUP_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];

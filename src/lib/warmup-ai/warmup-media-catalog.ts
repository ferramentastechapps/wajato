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
    name: 'O que você vai almoçar hoje?',
    options: [
      'Marmita de casa 🍱',
      'Restaurante por quilo 🍽️',
      'Delivery 🛵',
      'Salgado rápido 🥪',
    ],
  },
  {
    name: 'Que horas você acorda normalmente?',
    options: [
      'Antes das 6h 🌅',
      'Entre 6h e 7h',
      'Entre 7h e 8h ☕',
      'Depois das 8h 😴',
    ],
  },
  {
    name: 'Qual é sua bebida favorita pela manhã?',
    options: ['Café ☕', 'Suco natural 🍊', 'Chá 🍵', 'Água mesmo 💧'],
  },
  {
    name: 'Como tá o tempo aí?',
    options: ['Calor absurdo 🔥', 'Frio 🧥', 'Nublado ☁️', 'Chuva 🌧️'],
  },
  {
    name: 'O que você prefere no fim de semana?',
    options: [
      'Sair com amigos 🥳',
      'Ficar em casa 🛋️',
      'Viajar 🚗',
      'Malhar 💪',
    ],
  },
  {
    name: 'Seu time tá bem esse ano?',
    options: [
      'Muito bem! ⚽🏆',
      'Mais ou menos 😬',
      'Horrível 😭',
      'Não ligo pra futebol 🤷',
    ],
  },
  {
    name: 'Qual streaming você mais usa?',
    options: ['Netflix 🎬', 'Disney+ 🏰', 'Prime Video 📦', 'YouTube mesmo 📺'],
  },
  {
    name: 'Você prefere comunicar como?',
    options: ['Áudio 🎙️', 'Texto ✍️', 'Ligação 📞', 'Tanto faz 😄'],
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

// ─── Banco de Tópicos de Conversa ───────────────────────────────────────────
export const CONVERSATION_TOPICS = [
  'futebol e campeonato brasileiro',
  'uma série ou filme no streaming que assistiu recentemente',
  'planos para o fim de semana',
  'o calor absurdo que está fazendo',
  'comida — o que almoçou ou o que quer comer',
  'trabalho e a semana pesada',
  'um lugar que quer visitar nas próximas férias',
  'a última música que ficou na cabeça',
  'academia ou exercício físico',
  'uma compra que fez recentemente (roupa, eletrônico, etc.)',
  'trânsito e o caos do dia a dia',
  'aplicativo ou jogo no celular',
  'uma receita ou restaurante que recomendou',
  'notícia engraçada ou absurda que viu nas redes',
  'planos para o feriado',
  'aniversário de alguém próximo',
  'um meme ou vídeo engraçado',
  'como o time favorito foi no fim de semana',
  'uma série de crime real (true crime) que está vendo',
  'mudanças no bairro ou cidade',
  'dificuldade com tecnologia (celular novo, atualização, etc.)',
  'pet — cachorro ou gato fazendo algo engraçado',
  'chuva inesperada no meio do dia',
  'uma promoção boa que achou',
  'viagem de carro ou de ônibus desconfortável',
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

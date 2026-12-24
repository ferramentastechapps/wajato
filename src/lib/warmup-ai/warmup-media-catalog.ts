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
  'encomenda da Shopee, Shein ou Mercado Livre parada no rastreio',
  'uma série ou filme novo no streaming que vale a pena maratonar',
  'um Reels ou vídeo curto do TikTok que viralizou hoje',
  'futebol da rodada atual (Brasileirão, Libertadores ou Copa)',
  'o preço das coisas no mercado, no café da esquina ou no delivery',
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
  'música, show ou festival que tá todo mundo comentando',
  'café da manhã ou almoço de hoje',
  'pet fazendo bagunça ou dormindo em posição estranha',
  'jogo no celular, console ou PC que voltou a jogar',
  'sono acumulado da semana e vontade de tirar um cochilo',
  'dica de série policial ou suspense novo no streaming',
  'compra de algum gadget, fone bluetooth ou acessório novo',
  'chuva forte que pegou de surpresa no meio da tarde',
  'aniversário, amigo oculto ou confraternização chegando',
  'documentário ou caso de true crime que prendeu a atenção',
  'restaurante, hamburgueria ou cafeteria nova que abriu no bairro',
  'organizar contas do mês e Pix que não para de sair',
  'dica de aplicativo útil ou ferramenta pra produtividade',
  'preguiça pós-almoço tentando render no trabalho',
  'reality show ou treta recente da internet brasileira',
  'povo viciado em bet/aposta vs tentar guardar dinheiro',
];

export type PersonaTopicKey =
  | 'gossip_girls'
  | 'single_girls'
  | 'bros'
  | 'wealth_hustle'
  | 'politics'
  | 'br_trending'
  | 'love'
  | 'sales'
  | 'support';

export const PERSONA_TOPICS: Record<PersonaTopicKey, string[]> = {
  gossip_girls: [
    'crush que visualizou o story e não respondeu a mensagem',
    'ex mandando mensagem do nada depois de meses sumido',
    'treta ou climão recente no trabalho ou na faculdade',
    'indireta pesada que alguém postou nos melhores amigos',
    'último babado do BBB/reality ou de influencer no TikTok',
    'fofoca de casal famoso que terminou ou voltou de repente',
    'amiga contando que encontrou conhecido num lugar inesperado',
    'comprinhas na Shein/Shopee e look que chegou totalmente diferente da foto',
    'cabeleireiro, unha, skincare ou procedimento que deu o que falar',
    'aquele áudio gigante de 4 minutos resumindo uma história absurda',
    'gente falsa no grupo da família ou do trabalho',
    'planos pro fim de semana e atualização da vida amorosa',
  ],
  single_girls: [
    'esquenta em casa antes de ir pro pagode, sertanejo ou balada',
    'escolha do look, salto ou tênis e make pra noite de hoje',
    'match bizarro ou papo furado que apareceu no Tinder/Bumble',
    'contatinho que sumiu na sexta e reapareceu domingo à noite',
    'postar foto no Instagram esperando a reação de quem interessa',
    'barzinho novo com drinks bons pra ir com as amigas',
    'rachar Uber tarde da noite e perrengue na saída do rolê',
    'ressaca de domingo jurando que nunca mais vai beber',
    'show ou festival chegando e organizar ingresso com a galera',
    'aquela amiga que disse que não ia beber e sumiu no meio da festa',
    'ficante enrolado que não assume nada e o livramento que veio',
    'plano de viagem de amigas pra praia ou feriadão',
  ],
  bros: [
    'rodada do Brasileirão ou Libertadores e zueira com o time rival',
    'pelada/racha da semana e quem pipocou ou se machucou',
    'churrasco de fim de semana, picanha/linguiça e cerveja gelada',
    'partida de EA FC (FIFA), Warzone, CS ou jogo novo no console',
    'carro, moto, revisão cara no mecânico ou preço da gasolina/IPVA',
    'treino na academia, meta de carga ou suplemento/creatina',
    'barzinho, sinuca ou resenha pra botar o papo em dia',
    'meme pesado de futebol ou corte de podcast esportivo',
    'perrengue no trabalho ou chefe pedindo coisa de última hora',
    'compra de setup, placa de vídeo, celular ou ferramenta nova',
    'aposta zoada entre amigos valendo uma coca ou um churrasco',
    'história antiga de rolê que sempre volta na roda de conversa',
  ],
  wealth_hustle: [
    'ideia de negócio ou micro-SaaS usando inteligência artificial',
    'estratégia de vendas online, tráfego pago e funil no WhatsApp',
    'como tá rendendo CDB, Tesouro, FIIs, ações ou Bitcoin/cripto hoje',
    'meta de faturamento do mês e planos pra escalar os ganhos',
    'projeto de renda extra pra não depender só de salário/CLT',
    'dica de ferramenta ou automação com IA que economizou horas de trabalho',
    'livro, podcast ou entrevista de empreendedor que deu um insight bom',
    'alta do dólar e como proteger patrimônio ou ganhar em moeda forte',
    'networking com gente focada em crescer e fechar parcerias',
    'erro caro num projeto que serviu de aprendizado pro próximo passo',
    'organizar fluxo de caixa, margem de lucro e cortar gasto inútil',
    'rotina produtiva cedo, treino e foco pra bater as metas da semana',
  ],
  politics: [
    'declaração polêmica de algum político que dominou o noticiário hoje',
    'votação importante no Congresso ou medida nova do governo',
    'decisão recente do STF que deu o que falar nas redes',
    'impacto de impostos, taxação e custo de vida no bolso do brasileiro',
    'alta ou queda do dólar e preço dos alimentos no mercado',
    'cenário das eleições, pesquisas e movimentação dos partidos',
    'preço da gasolina, energia elétrica ou transporte público na cidade',
    'debate sobre segurança pública, saúde ou educação no estado',
    'meme político viral que resume a semana em Brasília',
    'promessa de campanha vs o que realmente tá saindo do papel',
    'repercussão de entrevista ou debate político na TV e nos podcasts',
    'burocracia e taxa nova que complica a vida de quem trabalha ou empreende',
  ],
  br_trending: [
    'vídeo ou trend do TikTok/Reels que todo mundo no Brasil tá replicando',
    'polêmica ou eliminação recente de reality show (BBB/A Fazenda)',
    'preço absurdo no supermercado ou no delivery essa semana',
    'febre das bets/apostas online e histórias bizarras sobre isso',
    'novidade ou promoção relâmpago que tá todo mundo comentando',
    'inteligência artificial virando meme ou facilitando a rotina no trabalho',
    'jogo grande de futebol ou lance polêmico do VAR que viralizou',
    'novela, série nacional ou filme brasileiro bombando no streaming',
    'onda de calor absurda ou temporal travando o trânsito da cidade',
    'show internacional ou festival no Brasil com ingresso disputado',
    'notícia curiosa ou bizarra que pareceu meme mas era real',
    'discussão clássica da internet brasileira sobre comida ou costume regional',
  ],
  love: [
    'saudade no meio da correria do dia e vontade de se ver logo',
    'escolher série ou filme pra assistir agarradinho à noite',
    'combinar jantar, delivery ou cozinhar algo gostoso juntos',
    'como foi a manhã ou tarde no trabalho e mandar energia boa',
    'planos românticos pro fim de semana ou passeio juntos',
    'lembrança fofa ou vídeo engraçado que lembrou o outro',
    'perguntar se já almoçou, bebeu água e tá se cuidando',
    'combinar dormir cedo ou ligar rapidinho antes de descansar',
  ],
  sales: [
    'dúvida sobre preço, desconto no Pix e formas de parcelamento',
    'prazo de entrega, frete e código de rastreio do pedido',
    'comparação entre planos ou modelos disponíveis antes de fechar',
    'garantia, troca e suporte após a compra',
    'disponibilidade em estoque e condição especial pra fechar hoje',
  ],
  support: [
    'dificuldade pra fazer login ou redefinir senha no aplicativo',
    'dúvida sobre atualização recente ou configuração inicial',
    'acompanhar status de entrega, rastreio ou nota fiscal',
    'mensagem de erro na tela e passo a passo pra resolver rápido',
    'confirmar ativação de plano, pagamento ou acesso liberado',
  ],
};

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

import type { PersonaTopicKey } from './warmup-media-catalog';

export type PersonaKind = 'friend' | PersonaTopicKey;

const PERSONA_DETECTION_RULES: Array<[PersonaKind, RegExp]> = [
  [
    'love',
    /\b(namoro|namorado|namorada|namorados|casal|relacionamento|mozão)\b/,
  ],
  [
    'gossip_girls',
    /(super amigas|fofoca|fofocando|babado|amigas brasileiras.*fofoc)/,
  ],
  [
    'single_girls',
    /(amigas solteiras|solteiras.*balada|esquenta antes da balada|contatinho)/,
  ],
  [
    'bros',
    /(amigos homens|resenha masculina|resenha dos homens|pelada ou futebol)/,
  ],
  [
    'wealth_hustle',
    /(ficar ric[oa]s?|enriquecer|foco em ficar rico|multiplicar dinheiro|meta de faturamento|mentalidade rica)/,
  ],
  [
    'politics',
    /(pol[íi]tica|pol[íi]ticos|bras[íi]lia|congresso|elei[çc][õo]es|\bstf\b)/,
  ],
  [
    'br_trending',
    /(brasil em alta|mais est[ãa]o falando agora|temas que os brasileiros)/,
  ],
  [
    'sales',
    /(comercial \/ vendas|vendedor responde|cliente e uma empresa|desconto no pix)/,
  ],
  [
    'support',
    /(suporte t[ée]cnico|p[óo]s-venda|c[óo]digo de rastreio|atendente responde)/,
  ],
];

/**
 * Identifica o tipo de persona a partir do prompt ou nome da campanha.
 */
export function detectPersonaKind(context: string): PersonaKind {
  const lower = context.toLowerCase();
  const matched = PERSONA_DETECTION_RULES.find(([, pattern]) =>
    pattern.test(lower)
  );
  return matched ? matched[0] : 'friend';
}

interface FallbackTemplateSet {
  empty: string[];
  modelLast: string[];
  reply: string[];
}

function buildSpecializedFallbackMap(
  saudacao: string,
  periodo: string
): Partial<Record<PersonaKind, FallbackTemplateSet>> {
  return {
    love: {
      empty: [
        `{Oii|Oi|Eii} {amor|vida|mozão}, {tudo bem?|como tá o dia aí?|já almoçou?}`,
        `${saudacao} {amor|vida}! {Tudo certo por aí?|Acordou bem?}`,
        `{Oi|Oii} {amor|lindo(a)}, {tá na correria aí?|conseguiu descansar?}`,
        `{Passando só pra dar um oi|Lembrei de vc agora} {amor|vida} ❤️ {como tão as coisas?}`,
      ],
      modelLast: [
        `E por aí {amor|vida}, como {tão as coisas?|tá essa ${periodo}?}`,
        '{Hoje tá uma correria|Tô resolvendo mil coisas aqui} {amor|vida} kkk',
        '{Mais tarde a gente se fala direito|Depois me conta como foi}, {amor|vida} ❤️',
        '{Não esquece de tomar água|Se cuida aí viu}, {amor|mozão} 😘',
      ],
      reply: [
        '{Aqui tá tudo certo|Tudo tranquilo por aqui|Tô bem sim} {amor|vida}. {E com vc?|E aí?}',
        '{Kkkk|Rsrs} {sério isso?|pior que é verdade} {amor|vida} 😂',
        '{Que bom|Massa demais} {amor|vida}! {Tava precisando disso mesmo|Depois quero saber mais} ❤️',
        '{Nossa sim|Totalmente}! {Hoje o dia tá puxado|Essa semana tá voando} kkk',
      ],
    },
    gossip_girls: {
      empty: [
        `{Migaaa|Amigaaa|Mulher}, {vc não sabe da maior|para tudo e vem cá|preciso te contar um babado} 👀`,
        `${saudacao} {miga|amiga}! {Sobrevivendo aí?|Já viu o que rolou hoje?} 😱`,
        `{Amiga do céu|Miga}, {tô passada até agora|lembrei de vc na hora} kkkkk`,
      ],
      modelLast: [
        `{E aí amiga|Miga}, {me atualiza de tudo|como tá essa ${periodo} por aí?} 👀`,
        `{Tô aqui surtando sozinha|Depois me manda áudio contando tudo} {amiga|miga} kkkkk`,
      ],
      reply: [
        `{MENTIRAAA|PASSADA|NÃO ACREDITO} {amiga|miga} 😱 {conta tudo direito!}`,
        `{Kkkkkk|Mds} {mulher, tô chocada|eu sabia que ia dar nisso} 😂`,
        `{Nossa sim|Totalmente amiga}! {Que babado viu|Depois quero detalhes} 👀`,
      ],
    },
    single_girls: {
      empty: [
        `{Migaaa|Amiga}, {já tem plano pra hoje?|bora animar esse rolê ou quê?} 🥂`,
        `${saudacao} {amiga|mulher}! {Sobreviveu ou tá só o pó hoje?} 😂`,
        `{Amiga|Miga}, {tô olhando look aqui já|o que vai rolar esse fds?} 🔥`,
      ],
      modelLast: [
        `{E aí amiga|Bora?}, {já decidiu o look ou tá na dúvida ainda?} ✨`,
        `{Hoje promete viu|Quero nem saber, hoje a gente sai} {miga|amiga} kkk 🍸`,
      ],
      reply: [
        `{Só vamo|Fechadíssimo|Bora demaaais} {amiga|miga} 🔥 {já tô animando!}`,
        `{Kkkkkk|Mds} {livramento puro viu|esse aí não dá não} 😂`,
        `{Amei!!|Perfeito amiga!} {Manda foto do look depois|Tô pronta já quase} ✨`,
      ],
    },
    bros: {
      empty: [
        `{E aí|Fala|Opa} {mano|parça|irmão}, {suave?|como tá essa ${periodo}?}`,
        `${saudacao} {véi|parça}! {Bora pra cima hoje?|Viu o jogo ontem?}`,
        `{Fala tu|Salve} {mano|irmão}, {tá na correria ou tranquilo?} 👊`,
      ],
      modelLast: [
        `E aí {mano|parça}, {qual a boa de hoje?|vai colar no rolê ou ficar em casa?}`,
        `{Aqui tá corrido hoje|Só no foco por aqui} {véi|mano} kkk`,
      ],
      reply: [
        `{Brabo demais|Fechou então|Tmj} {mano|parça} 👊`,
        `{Kkkkk|Tá maluco} {véi, nem me fale|pior que é vdd} 😂`,
        `{Demorou|Bora!} {Depois a gente combina direito|Só chamar} 🔥`,
      ],
    },
    wealth_hustle: {
      empty: [
        `{Fala|Opa} {mano|cara}, {como tão os projetos aí?|batendo meta hoje?} 🚀`,
        `${saudacao}! {Foco total nos negócios hoje?|Como tá a operação aí?}`,
        `{E aí|Bora}, {pensando em escala hoje ou resolvendo b.o.?} 💰`,
      ],
      modelLast: [
        `E por aí, {como tá o faturamento essa semana?|alguma novidade boa no projeto?} 📈`,
        `{Foco no longo prazo|Acertando os processos aqui} pra escalar forte 🚀`,
      ],
      reply: [
        `{Boa demais|Faz total sentido|Visão braba} 🚀 {Bora executar isso!}`,
        `{Pois é|Total}, {quem não automatiza fica pra trás|o jogo é consistência} 📈`,
        `{Show|Top demais}! {Depois trocamos ideia sobre os números|Tô testando algo parecido} 💰`,
      ],
    },
    politics: {
      empty: [
        `{Cara|Mano}, {vc viu as notícias de Brasília hoje?|que semana doida na política viu} 👀`,
        `${saudacao}! {Viu a última polêmica que saiu hoje?|Acompanhando esse caos todo?}`,
        `{E aí|Pô}, {tá difícil acompanhar política no Brasil ultimamente viu} kkk`,
      ],
      modelLast: [
        `E vc, {o que tá achando dessa história toda?|acha que isso vai pra frente?}`,
        `{O brasileiro não tem um dia de paz mesmo|Cada dia uma novidade diferente} kkk`,
      ],
      reply: [
        `{Complicado demais|Absurdo isso|Pois é cara}... {só no Brasil mesmo} 🤦`,
        `{Kkkk rindo de nervoso|Nem me fale}, {quem paga a conta é sempre a gente} 😅`,
        `{Vdd|Totalmente}, {vamos ver o que vai dar no Congresso|o dólar não perdoa} 👀`,
      ],
    },
  };
}

export function selectPersonaFallbackTemplates(opts: {
  personaKind: PersonaKind;
  isEmpty: boolean;
  isModelLast: boolean;
  saudacao: string;
  periodo: string;
}): string[] {
  const { personaKind, isEmpty, isModelLast, saudacao, periodo } = opts;
  const specialized = buildSpecializedFallbackMap(saudacao, periodo)[
    personaKind
  ];
  if (specialized) {
    if (isEmpty) return specialized.empty;
    if (isModelLast) return specialized.modelLast;
    return specialized.reply;
  }

  if (isEmpty) {
    return [
      `{E aí|Opa|Fala} {mano|cara|véi}, {tudo certo?|como tá a ${periodo} aí?|tranquilo?}`,
      `${saudacao}! {Tudo em ordem por aí?|Sobrevivendo à semana?}`,
      `{Fala|Diz aí|E aí} {mano|parça}, {tá na correria hoje?|de boa por aí?}`,
      `{Opa|Salve}! {Viu o que saiu hoje?|Tá conseguindo resolver as coisas aí?}`,
    ];
  }
  if (isModelLast) {
    return [
      `E por aí, como {tá essa ${periodo}?|tão as coisas hoje?}`,
      '{Dia hoje tá voando|Aqui tá uma correria braba} kkk',
      '{Depois me conta|Quando puder responde} {tranquilo|de boa} 👍',
      '{Tô só pelo café hoje|Precisando de um café forte agora} kkk',
    ];
  }
  return [
    '{Tudo certo|Tranquilo|Na paz} por aqui. {E com vc?|E por aí, muita correria?}',
    '{Kkkk|Haha} {pior que é vdd|totalmente|demais isso} 😂',
    '{Show|Massa|Boa demais}! {Curti a ideia|Faz todo sentido}.',
    '{Pois é|Nem me fale}... {essa semana tá puxada|o dia passou voando}.',
    '{Sério mesmo?|Mentira!} {Depois me manda mais detalhes|Nem tinha visto isso} 👀',
  ];
}

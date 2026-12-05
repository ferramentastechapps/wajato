/**
 * Detecção de pedido de opt-out em mensagens recebidas.
 *
 * Usado pelo webhook para marcar o contato como opt-out (e aplicar a tag
 * "opt-out") quando o cliente pede para não receber mais mensagens.
 *
 * A detecção tem três camadas, da mais restrita para a mais ampla:
 *  a) Palavras únicas fortes: só valem como mensagem inteira ou no
 *     começo/fim da frase (evita falso positivo em "vou sair amanhã").
 *  b) Frases fortes: valem em qualquer posição da mensagem, sempre com
 *     fronteira de palavra (ex.: "pode parar de me mandar mensagem").
 *  c) Verbos de remoção (retirar, excluir, apagar...) combinados com um
 *     termo de contexto (número, lista, meu, contato...). Sem contexto,
 *     o verbo sozinho NÃO é opt-out (ex.: "vou retirar o aparelho amanhã").
 */

// ── Camada (a): palavras únicas ──────────────────────────────────────────────
const SINGLE_WORD_KEYWORDS = [
  'sair',
  'parar',
  'cancelar',
  'stop',
  'descadastrar',
  'remover',
  'chega',
  'desinscrever',
];

// ── Camada (b): frases fortes (qualquer posição, fronteira de palavra) ──────
const STRONG_PHRASES = [
  'nao quero',
  'nao quero receber',
  'nao quero mais',
  'para de',
  'parar de',
  'pare de',
  'nao me manda',
  'nao me envia',
  'nao manda mais',
  'me tira',
  'tira meu',
  'me remove',
  'sair da lista',
  'sem mensagens',
  'nao receber mais',
  'retira meu',
  'retire meu',
];

// ── Camada (c): verbo de remoção + contexto ──────────────────────────────────
const REMOVAL_VERBS = [
  'retirar',
  'retire',
  'excluir',
  'exclui',
  'apagar',
  'apaga',
];
const CONTEXT_TOKENS = [
  'numero',
  'lista',
  'mensag',
  'meu',
  'mim',
  'contato',
  'cadastro',
  'nome',
];

/**
 * Normaliza o texto para comparação: minúsculas, sem acentos, sem
 * pontuação e com espaços colapsados.
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Retorna true se a mensagem é um pedido de opt-out (não receber mais
 * mensagens), conforme as três camadas descritas acima.
 */
export function detectOptOutRequest(text: string): boolean {
  if (!text) return false;
  const msg = normalizeText(text);
  if (!msg) return false;

  // (a) Palavra única: mensagem inteira ou no começo/fim da frase
  for (const kw of SINGLE_WORD_KEYWORDS) {
    if (msg === kw || msg.startsWith(kw + ' ') || msg.endsWith(' ' + kw)) {
      return true;
    }
  }

  // (b) Frase forte em qualquer posição (fronteira de palavra via padding)
  const padded = ` ${msg} `;
  for (const phrase of STRONG_PHRASES) {
    if (padded.includes(` ${phrase} `)) {
      return true;
    }
  }

  // (c) Verbo de remoção como palavra inteira + termo de contexto
  const tokens = msg.split(' ');
  const hasRemovalVerb = tokens.some((t) => REMOVAL_VERBS.includes(t));
  if (hasRemovalVerb) {
    const hasContext = tokens.some((t) =>
      CONTEXT_TOKENS.some((ctx) => t.startsWith(ctx))
    );
    if (hasContext) return true;
  }

  return false;
}

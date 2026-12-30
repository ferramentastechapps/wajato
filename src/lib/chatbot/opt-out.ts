// Opt-out automático (pedido do Jota em 30/12/2026): cliente diz que não
// tem interesse -> contato entra em opt-out na hora, sem depender de regra
// cadastrada no painel nem da IA. Caso do print: "Obrigado, não tenho
// interesse" só encerrou o atendimento e o contato seguiu recebendo campanha.
//
// Cuidado com falso positivo: "Não" sozinho depois do template
// "Você já conhece o Zuxo Player?" é "não conheço", NÃO é recusa
// (correção de 28/12) — por isso "não"/"não tenho"/"não conheço" sozinhos
// nunca disparam opt-out.

export const OPT_OUT_REPLY =
  'Tudo bem, obrigado por avisar! Atendimento encerrado. 😊';

const OPT_OUT_PATTERNS = [
  // Sem interesse — o pedido literal do Jota e variações naturais.
  /\bnao\s+(tenho|temos)\s+(nenhum\s+|muito\s+)?interesse\b/,
  /\bsem\s+interesse\b/,
  /\bnao\s+me\s+interessa\b/,
  /\bnao\s+estou\s+interessad[oa]\b/,
  // Não quer receber / parar de mandar.
  /\bnao\s+quero\s+(receber|mais\s+(mensagem|mensagens|receber)|nada|obrigad[oa])\b/,
  /\bnao\s+me\s+(mande|envie|chame|ligue)\b/,
  /\bpara\s+de\s+(mandar|enviar|me\s+mandar|me\s+enviar)\b/,
  /\bpare\s+de\s+(mandar|enviar|me\s+mandar|me\s+enviar)\b/,
  // Descadastro explícito.
  /\b(descadastrar|desinscrever|me\s+remove|me\s+remova|me\s+tira|me\s+tire|me\s+retira|me\s+retire)\b/,
  /\bnao\s+quero\s+receber\s+mensagens?\b/,
];

// Palavra sozinha de saída (mensagem inteira, com pontuação opcional).
const OPT_OUT_EXACT = /^(sair|parar|cancelar|stop|remover|chega|basta)[.!]?$/;

export function detectOptOut(text: string): boolean {
  const norm = text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!norm) return false;

  // "não tenho interesse nesse, mas quero o outro" não é opt-out.
  if (/\bmas\b[^.]*\bquero\b/.test(norm)) return false;
  // Interesse positivo explícito sem negação antes.
  if (/(^|\s)(tenho|muito)\s+interesse\b/.test(norm) && !/\bnao\s+(tenho|temos)\b/.test(norm)) {
    return false;
  }

  if (OPT_OUT_EXACT.test(norm)) return true;
  return OPT_OUT_PATTERNS.some((pattern) => pattern.test(norm));
}

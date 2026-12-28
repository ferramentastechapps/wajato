/**
 * TV Roku FUNCIONA (caso Jhowene, 28/12/2026).
 *
 * O agente respondeu que não confirmava o Zuxo na Roku e mandou o portal
 * slim pelo navegador. Errado: na Roku o cliente procura o *Zuxo Player*
 * na loja de aplicativos; se não achar, procura o *Media Station X*, e
 * avisa qual baixou — aí seguem as configurações de instalação.
 * Nunca mandar portal slim / link de navegador pra quem tem Roku.
 */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Cliente mencionou Roku agora ou no histórico recente? */
export function mentionsRokuTv(text: string, historyPrompt = ''): boolean {
  return /\broku\b/.test(normalize(`${text}\n${historyPrompt}`));
}

export function buildRokuTvHint(): string {
  return `
[TV ROKU - REGRA CRÍTICA]:
O cliente tem TV com sistema Roku e FUNCIONA sim. Nunca diga que não funciona, que não confirma a disponibilidade ou que é só pelo navegador, e NUNCA mande portal slim/link de navegador (ex.: slim.webplayer) pra Roku.
- Oriente assim: procurar por *Zuxo Player* na loja de aplicativos da TV Roku; se não achar, procurar por *Media Station X*.
- Pergunte qual dos dois ele baixou ("me fala qual você baixou") — com a resposta, seguem as configurações de instalação daquele aplicativo.
- Teste grátis só depois que ele disser que baixou/instalou, como no roteiro normal.
`;
}

const BAD_ROKU_REPLY_REGEX =
  /(slim\.|webplayer|portal (abaixo|slim)|pelo navegador|nao consigo confirmar|nao (funciona|roda|esta disponivel|tem) (na|no|pra|para) roku|roku[^.]{0,60}nao (funciona|roda|suporta))/;

/** A resposta mandou portal/navegador ou negou a Roku? */
export function isBadRokuReply(text: string): boolean {
  return BAD_ROKU_REPLY_REGEX.test(normalize(text));
}

export const ROKU_TV_FALLBACK_REPLY =
  'Funciona sim 😊 Na sua TV Roku, procura por *Zuxo Player* na loja de aplicativos. Se não achar, procura por *Media Station X*. Me fala qual você baixou que eu te passo a configuração certinha.';

/**
 * Trava determinística: conversa de Roku + resposta com portal slim,
 * navegador ou negativa = troca pela orientação certa.
 */
export function enforceRokuTvReply(
  clientText: string,
  historyPrompt: string,
  aiReply: string
): string {
  if (!mentionsRokuTv(clientText, historyPrompt)) return aiReply;
  if (!isBadRokuReply(aiReply)) return aiReply;
  return ROKU_TV_FALLBACK_REPLY;
}

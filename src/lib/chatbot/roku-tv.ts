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

/**
 * Cliente baixou/escolheu o Media Station X? (28/12/2026)
 *
 * O tutorial MSX só saía se a IA emitisse a tag SEND_MSX_TUTORIAL ou se o
 * teste fosse criado como msx — ou seja, NÃO era garantido. Esta trava
 * determinística força o envio do pacote tutorial (texto+ícone+vídeo do
 * painel) sempre que o cliente confirma que baixou o Media Station X,
 * em qualquer aparelho (Roku, Samsung etc.).
 */
export function shouldSendMsxTutorial(
  clientText: string,
  historyPrompt = ''
): boolean {
  const client = normalize(clientText);
  const history = normalize(historyPrompt);
  const mentionsMsx = /media\s*station|\bmsx\b/;
  const clientMsx = mentionsMsx.test(client);
  const historyMsx = mentionsMsx.test(history);
  if (!clientMsx && !historyMsx) return false;

  // Tutorial já enviado nesta conversa: não reenvia, salvo se pedir de novo.
  const tutorialAlreadySent = /msx-view\.com/.test(history);
  const asksTutorialAgain =
    /(tutorial|configur|como (faz|faco|configura|instala)|passo a passo|me (manda|passa|ensina))/.test(
      client
    );
  if (tutorialAlreadySent && !asksTutorialAgain) return false;
  if (asksTutorialAgain && (clientMsx || historyMsx)) return true;

  const downloaded =
    /(baixei|instalei|baixado|instalado|ja tenho|tenho ele|pronto|foi esse|esse ai|esse mesmo)/.test(
      client
    );
  // Cliente nomeia o MSX como resposta (ex.: "media station x", "baixei o media station")
  if (clientMsx && (downloaded || client.trim().split(/\s+/).length <= 5)) {
    return true;
  }
  // "baixei esse" só vale se o histórico só ofereceu MSX (sem Zuxo junto,
  // senão é ambíguo qual dos dois ele baixou).
  if (downloaded && historyMsx && !/zuxo/.test(history)) return true;
  return false;
}

/**
 * Tutorial MSX vai junto com o teste grátis (caso Ricardinho, 28/12/2026):
 * o tutorial pedia usuário/senha, mas se a IA não emitia CREATE_TRIAL
 * nenhum dado ia depois e o placeholder ficava estranho. Cliente que
 * baixou/escolheu o Media Station X = gerar o teste MSX na mesma
 * resposta e mandar os dados reais logo em seguida, sem depender da IA.
 * Pedir o tutorial de novo (já enviado) não gera teste novo.
 */
export function shouldForceMsxTrial(
  clientText: string,
  historyPrompt = ''
): boolean {
  if (!shouldSendMsxTutorial(clientText, historyPrompt)) return false;
  const client = normalize(clientText);
  const history = normalize(historyPrompt);
  if (/msx-view\.com/.test(history)) return false;
  const downloaded =
    /(baixei|instalei|baixado|instalado|ja tenho|tenho ele|pronto|foi esse|esse ai|esse mesmo)/.test(
      client
    );
  const clientMsx = /media\s*station|\bmsx\b/.test(client);
  return downloaded || (clientMsx && client.trim().split(/\s+/).length <= 5);
}

export function buildMsxTutorialHint(): string {
  return `\n[MEDIA STATION X - TUTORIAL AUTOMÁTICO]:\nO cliente baixou/escolheu o Media Station X e o tutorial completo de configuração (texto, ícone e vídeo cadastrados no painel) será enviado AUTOMATICAMENTE nesta resposta, sem depender de você. Responda curto confirmando e dizendo que segue o passo a passo; NÃO repita as etapas de configuração no seu texto e NÃO mande portal/link de navegador. O teste grátis do Media Station X também é gerado AUTOMATICAMENTE e os dados reais (usuário/senha) vão logo depois do tutorial — não escreva placeholder de usuário/senha nem prometa enviar depois.\n`;
}

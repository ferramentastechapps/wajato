/**
 * Tutorial MSX sem placeholder estranho (caso Ricardinho, 28/12/2026):
 * o texto do painel trazia "Usuário: (o que vou enviar logo em seguida)"
 * e idem pra senha, mas nem sempre os dados iam depois. As linhas de
 * placeholder saem e entra uma linha só avisando que usuário/senha do
 * teste vão na mensagem logo abaixo (o pipeline gera o teste junto).
 */
export function sanitizeMsxTutorialText(text: string): string {
  const placeholderLine =
    /^[^\n]*(usu[aá]rio|senha)[^\n]*\(o que vou (te )?enviar[^\n]*\n?/gim;
  if (!placeholderLine.test(text)) return text;
  const cleaned = text.replace(placeholderLine, '');
  const note =
    '*Usuário e senha:* os do seu teste grátis, te envio logo abaixo 👇\n';
  // Insere a nota depois da linha do Código, se houver; senão no fim.
  if (/^[^\n]*c[oó]digo[^\n]*\n/im.test(cleaned)) {
    return cleaned.replace(/^([^\n]*c[oó]digo[^\n]*\n)/im, `$1${note}`);
  }
  return `${cleaned.trimEnd()}\n\n${note}`;
}

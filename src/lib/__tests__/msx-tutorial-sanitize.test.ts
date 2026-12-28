import { describe, expect, it } from 'vitest';
import { sanitizeMsxTutorialText } from '../msx-tutorial-text';

describe('sanitizeMsxTutorialText', () => {
  it('caso Ricardinho: placeholder de usuário/senha sai do tutorial', () => {
    const tutorial = [
      '7️⃣ Preencha os dados:',
      '',
      '*Código:* `slim`',
      '*Usuário:* `(o que vou enviar logo em seguida)`',
      '*Senha:* `(o que vou enviar logo em seguida)`',
      '',
      '8️⃣ Clique em *Entrar* e aguarde carregar.',
    ].join('\n');
    const cleaned = sanitizeMsxTutorialText(tutorial);
    expect(cleaned).not.toContain('o que vou enviar');
    expect(cleaned).toContain('*Código:* `slim`');
    expect(cleaned).toContain('te envio logo abaixo');
    expect(cleaned).toContain('Clique em *Entrar*');
  });

  it('tutorial sem placeholder passa intacto', () => {
    const ok = '*Código:* `slim`\nPreencha com os dados do seu teste.';
    expect(sanitizeMsxTutorialText(ok)).toBe(ok);
  });
});

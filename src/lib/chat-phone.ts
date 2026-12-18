/**
 * Gera variantes brasileiras de um telefone (com/sem DDI 55 e com/sem 9º dígito)
 * para casamento consistente entre Evolution API, Contact e ChatMessage.
 */
export function expandBrazilianPhoneVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return [];

  const variants = new Set<string>([digits]);
  const without55 = digits.startsWith('55') ? digits.slice(2) : digits;
  const with55 = digits.startsWith('55') ? digits : `55${digits}`;

  variants.add(without55);
  variants.add(with55);

  if (without55.length === 10) {
    const withNine = `${without55.slice(0, 2)}9${without55.slice(2)}`;
    variants.add(withNine);
    variants.add(`55${withNine}`);
  } else if (without55.length === 11 && without55[2] === '9') {
    const withoutNine = `${without55.slice(0, 2)}${without55.slice(3)}`;
    variants.add(withoutNine);
    variants.add(`55${withoutNine}`);
  }

  return Array.from(variants);
}

function stripBrazilNine(dddAndNumber: string): string {
  const num = dddAndNumber.slice(2);
  return num.length === 9 && num.startsWith('9') ? num.slice(1) : num;
}

/**
 * Compara dois telefones tolerando DDI 55 e o 9º dígito brasileiro.
 */
export function matchBrazilianPhoneLoose(
  phone1: string,
  phone2: string
): boolean {
  const p1 = phone1.replace(/\D/g, '');
  const p2 = phone2.replace(/\D/g, '');
  if (!p1 || !p2) return false;
  if (p1 === p2) return true;

  const clean1 = p1.startsWith('55') ? p1.slice(2) : p1;
  const clean2 = p2.startsWith('55') ? p2.slice(2) : p2;
  if (clean1.length < 10 || clean2.length < 10) return false;
  if (clean1.slice(0, 2) !== clean2.slice(0, 2)) return false;

  return stripBrazilNine(clean1) === stripBrazilNine(clean2);
}

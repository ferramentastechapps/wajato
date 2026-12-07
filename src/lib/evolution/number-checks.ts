import { logger } from '../logger';
import { evolutionClient, formatPhone } from './client';
import { toEvolutionErrorMeta } from './types';

interface WhatsAppNumberResultItem {
  exists?: boolean;
  jid?: string;
  name?: string;
  number?: string;
}

function buildNumberCheckVariants(formattedPhone: string): string[] {
  const numbersToCheck = [formattedPhone];
  if (formattedPhone.startsWith('55') && formattedPhone.length === 13) {
    numbersToCheck.push(formattedPhone.slice(0, 4) + formattedPhone.slice(5));
  } else if (formattedPhone.startsWith('55') && formattedPhone.length === 12) {
    numbersToCheck.push(
      formattedPhone.slice(0, 4) + '9' + formattedPhone.slice(4)
    );
  }
  return numbersToCheck;
}

function extractNumberResults(data: unknown): WhatsAppNumberResultItem[] {
  if (Array.isArray(data)) return data as WhatsAppNumberResultItem[];
  if (data && typeof data === 'object') {
    const obj = data as { numbers?: unknown };
    if (Array.isArray(obj.numbers)) {
      return obj.numbers as WhatsAppNumberResultItem[];
    }
  }
  return [];
}

/**
 * Verifica se um número de telefone está registrado no WhatsApp.
 */
export async function checkWhatsAppNumber(
  instanceName: string,
  phone: string
): Promise<{ exists: boolean; jid: string | null; name: string | null }> {
  try {
    const formattedPhone = formatPhone(phone);
    const numbersToCheck = buildNumberCheckVariants(formattedPhone);

    const response = await evolutionClient.post(
      `/chat/whatsappNumbers/${instanceName}`,
      { numbers: numbersToCheck }
    );
    const results = extractNumberResults(response.data);
    const found = results.find((r) => r.exists === true);
    if (found) {
      return {
        exists: true,
        jid: found.jid ?? `${formattedPhone}@s.whatsapp.net`,
        name: found.name ?? null,
      };
    }
    return { exists: false, jid: null, name: null };
  } catch (error: unknown) {
    const errText = error instanceof Error ? error.message : String(error);
    logger.warn(
      `[Pre-flight] Falha técnica ao verificar WhatsApp para ${phone} via ${instanceName} (${errText}), prosseguindo com envio normal.`
    );
    return { exists: true, jid: null, name: null };
  }
}

/**
 * Verifica em lote uma lista de telefones no WhatsApp.
 */
export async function checkWhatsAppNumbers(
  instanceName: string,
  phones: string[]
): Promise<
  Array<{
    phone: string;
    formattedPhone: string;
    exists: boolean;
    jid: string | null;
    name: string | null;
  }>
> {
  try {
    const formattedList = phones.map((p) => ({
      original: p,
      formatted: formatPhone(p),
    }));
    const numbersToSend = formattedList
      .map((item) => item.formatted)
      .filter(Boolean);

    if (numbersToSend.length === 0) return [];

    const response = await evolutionClient.post(
      `/chat/whatsappNumbers/${instanceName}`,
      { numbers: numbersToSend }
    );
    const results = extractNumberResults(response.data);

    return formattedList.map((item) => {
      const match = results.find((r) => {
        const rNum = String(r.number || r.jid || '').replace(/\D/g, '');
        const myNum = item.formatted.replace(/\D/g, '');
        return rNum.includes(myNum) || myNum.includes(rNum);
      });
      return {
        phone: item.original,
        formattedPhone: item.formatted,
        exists: match?.exists === true,
        jid:
          match?.jid ??
          (match?.exists ? `${item.formatted}@s.whatsapp.net` : null),
        name: match?.name ?? null,
      };
    });
  } catch (error: unknown) {
    logger.error(
      'Erro ao verificar lote de números no WhatsApp',
      toEvolutionErrorMeta(error)
    );
    return phones.map((p) => ({
      phone: p,
      formattedPhone: formatPhone(p),
      exists: true,
      jid: null,
      name: null,
    }));
  }
}

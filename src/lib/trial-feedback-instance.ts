import { prisma } from './prisma';
import { getPhoneCandidates } from './repositories/subscription-repository';
import { pickInstanceWithFallback } from './subscriptions-warnings';

export function buildPhoneKeyCandidates(phone: string): string[] {
  const clean = phone.replace(/\D/g, '');
  if (!clean) return [];
  const candidates = getPhoneCandidates(clean);
  return candidates.length > 0 ? candidates : [clean];
}

async function pickPreferredConnectedInstance(
  candidateNames: string[],
  companyId?: string | null
): Promise<string | null> {
  const connected = await prisma.whatsAppInstance.findMany({
    where: {
      name: { in: candidateNames },
      status: 'CONNECTED',
    },
    select: { name: true, companyId: true },
  });

  for (const candidateName of candidateNames) {
    if (companyId) {
      const exactMatch = connected.find(
        (inst) => inst.name === candidateName && inst.companyId === companyId
      );
      if (exactMatch) return exactMatch.name;
    }
    const anyMatch = connected.find((inst) => inst.name === candidateName);
    if (anyMatch) return anyMatch.name;
  }
  return null;
}

/**
 * Seleciona a instância WhatsApp priorizando:
 * 1) Chip em que o lead conversou (`preferredInstanceName`)
 * 2) Chip que gerou o teste (`trialInstanceName`)
 * 3) Histórico de ChatMessage / chip oficial / maior saúde (via `pickInstanceWithFallback`)
 */
export async function pickTrialFeedbackInstance(params: {
  companyId?: string | null;
  phone: string;
  preferredInstanceName?: string | null;
  trialInstanceName?: string | null;
}): Promise<string | null> {
  const { companyId, phone, preferredInstanceName, trialInstanceName } = params;
  const candidateNames = Array.from(
    new Set(
      [preferredInstanceName?.trim(), trialInstanceName?.trim()].filter(
        (name): name is string => Boolean(name)
      )
    )
  );

  if (candidateNames.length > 0) {
    const preferred = await pickPreferredConnectedInstance(
      candidateNames,
      companyId
    );
    if (preferred) return preferred;
  }

  const fallback = await pickInstanceWithFallback(companyId, phone);
  return fallback?.name ?? null;
}

'use client';

import { useState } from 'react';

export function usePairingCode() {
  const [pairingCodes, setPairingCodes] = useState<Record<string, string>>({});
  const [pairingLoading, setPairingLoading] = useState<Record<string, boolean>>(
    {}
  );
  const [pairingErrors, setPairingErrors] = useState<Record<string, string>>(
    {}
  );

  const handleGeneratePairingCode = async (
    instanceName: string,
    rawPhone: string
  ) => {
    if (!rawPhone || !rawPhone.trim()) {
      setPairingErrors((prev) => ({
        ...prev,
        [instanceName]: 'Informe o telefone com DDI e DDD.',
      }));
      return;
    }
    const cleanPhone = rawPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setPairingErrors((prev) => ({
        ...prev,
        [instanceName]: 'Número muito curto. Digite com DDD.',
      }));
      return;
    }
    setPairingErrors((prev) => ({ ...prev, [instanceName]: '' }));
    setPairingLoading((prev) => ({ ...prev, [instanceName]: true }));
    try {
      const res = await fetch(
        `/api/whatsapp/instances/${instanceName}/pairing`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: cleanPhone }),
        }
      );
      const data = await res.json();
      if (res.ok) {
        setPairingCodes((prev) => ({ ...prev, [instanceName]: data.code }));
      } else {
        setPairingErrors((prev) => ({
          ...prev,
          [instanceName]: data.error || 'Falha ao obter código.',
        }));
      }
    } catch {
      setPairingErrors((prev) => ({
        ...prev,
        [instanceName]: 'Erro ao conectar ao servidor.',
      }));
    } finally {
      setPairingLoading((prev) => ({ ...prev, [instanceName]: false }));
    }
  };

  return {
    pairingCodes,
    setPairingCodes,
    pairingLoading,
    pairingErrors,
    handleGeneratePairingCode,
  };
}

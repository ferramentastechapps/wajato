#!/usr/bin/env tsx
/**
 * Reconecta chips WhatsApp automaticamente após restart do Evolution API.
 * Tenta restaurar sessões existentes antes de gerar novos QR codes.
 */

import { prisma } from '../src/lib/prisma';
import axios from 'axios';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;

if (!EVOLUTION_API_KEY) {
  console.error('❌ EVOLUTION_API_KEY não configurado no .env');
  process.exit(1);
}

const evolutionClient = axios.create({
  baseURL: EVOLUTION_API_URL,
  headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
});

async function reconnectChips() {
  console.log('🔄 Reconectando chips WhatsApp...\n');

  const chips = await prisma.whatsAppInstance.findMany({
    select: { name: true, phone: true },
  });

  for (const chip of chips) {
    try {
      // Tenta criar instância (reconecta se já existe no volume)
      const response = await evolutionClient.post('/instance/create', {
        name: chip.name,
        instanceName: chip.name,
        token: `wajato_token_${chip.name}`,
        qrcode: true,
      });

      const state = response.data?.instance?.state;
      const pairingCode = response.data?.qrcode?.pairingCode || response.data?.pairingCode;

      if (state === 'open') {
        console.log(`✅ ${chip.name}: Reconectado automaticamente`);
        await prisma.whatsAppInstance.update({
          where: { name: chip.name },
          data: { status: 'CONNECTED' },
        });
      } else if (pairingCode) {
        console.log(`⏳ ${chip.name}: Precisa parear - código: ${pairingCode}`);
        await prisma.whatsAppInstance.update({
          where: { name: chip.name },
          data: { status: 'DISCONNECTED', qrCode: pairingCode },
        });
      } else {
        console.log(`⚠️  ${chip.name}: Aguardando QR code`);
      }
    } catch (error: any) {
      const msg = error?.response?.data?.error || error.message;
      console.log(`❌ ${chip.name}: ${msg}`);
    }
  }

  console.log('\n✅ Reconexão concluída');
  await prisma.$disconnect();
}

reconnectChips();

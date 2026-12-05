#!/usr/bin/env tsx
/**
 * Força reconexão de chips desconectados: logout + create para gerar novo QR.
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

async function forceReconnect() {
  console.log('🔄 Forçando reconexão de chips desconectados...\n');

  const chips = await prisma.whatsAppInstance.findMany({
    where: { status: 'DISCONNECTED' },
    select: { name: true },
  });

  if (chips.length === 0) {
    console.log('✅ Nenhum chip desconectado');
    await prisma.$disconnect();
    return;
  }

  for (const chip of chips) {
    try {
      // 1. Deleta instância existente
      try {
        await evolutionClient.delete(`/instance/delete/${chip.name}`);
        console.log(`🗑️  ${chip.name}: deletado`);
      } catch (delErr: any) {
        console.log(`⚠️  ${chip.name}: delete - ${delErr.response?.status || 'erro'}`);
      }

      await new Promise(r => setTimeout(r, 1500));

      // 2. Cria novamente para gerar QR
      const response = await evolutionClient.post('/instance/create', {
        name: chip.name,
        instanceName: chip.name,
        token: `wajato_token_${chip.name}`,
        qrcode: true,
      });

      const state = response.data?.instance?.state;
      const pairingCode = response.data?.qrcode?.pairingCode || response.data?.pairingCode;
      const qrBase64 = response.data?.qrcode?.base64;

      if (state === 'open') {
        console.log(`✅ ${chip.name}: Reconectado automaticamente`);
        await prisma.whatsAppInstance.update({
          where: { name: chip.name },
          data: { status: 'CONNECTED', qrCode: null },
        });
      } else if (pairingCode) {
        console.log(`📱 ${chip.name}: Código de pareamento: ${pairingCode}`);
        await prisma.whatsAppInstance.update({
          where: { name: chip.name },
          data: { status: 'DISCONNECTED', qrCode: pairingCode },
        });
      } else if (qrBase64) {
        console.log(`📱 ${chip.name}: QR code gerado (base64)`);
        await prisma.whatsAppInstance.update({
          where: { name: chip.name },
          data: { status: 'DISCONNECTED', qrCode: qrBase64 },
        });
      } else {
        console.log(`⏳ ${chip.name}: Aguardando conexão`);
      }
    } catch (error: any) {
      const msg = error?.response?.data?.error || error?.response?.data?.message || error.message;
      console.log(`❌ ${chip.name}: ${msg}`);
    }

    await new Promise(r => setTimeout(r, 500));
  }

  console.log('\n✅ Reconexão forçada concluída');
  await prisma.$disconnect();
}

forceReconnect();

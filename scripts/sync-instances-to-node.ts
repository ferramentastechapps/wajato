#!/usr/bin/env tsx
/**
 * Sincroniza instâncias conectadas do Evolution Go (8080) para Evolution Node (8082)
 * para permitir busca de grupos WhatsApp.
 */

import 'dotenv/config';
import axios from 'axios';

const EVOLUTION_GO_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVOLUTION_NODE_URL = process.env.EVOLUTION_NODE_URL || 'http://localhost:8082';
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;

if (!EVOLUTION_API_KEY) {
  console.error('❌ EVOLUTION_API_KEY não configurado no .env');
  process.exit(1);
}

const evolutionGo = axios.create({
  baseURL: EVOLUTION_GO_URL,
  headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
});

const evolutionNode = axios.create({
  baseURL: EVOLUTION_NODE_URL,
  headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
});

async function syncInstances() {
  console.log('🔄 Sincronizando instâncias Go → Node...\n');

  // 1. Busca instâncias conectadas no Evolution Go
  const goResponse = await evolutionGo.get('/instance/all');
  const goInstances = goResponse.data?.data || [];
  const connected = goInstances.filter((i: any) => i.connected);

  console.log(`📱 Instâncias conectadas no Go: ${connected.length}`);

  // 2. Busca instâncias existentes no Evolution Node
  const nodeResponse = await evolutionNode.get('/instance/fetchInstances');
  const nodeInstances = nodeResponse.data || [];
  const nodeNames = nodeInstances.map((i: any) => i.instanceName);

  console.log(`📱 Instâncias no Node: ${nodeInstances.length}\n`);

  // 3. Cria instâncias faltantes no Node
  for (const inst of connected) {
    if (nodeNames.includes(inst.name)) {
      console.log(`✓ ${inst.name}: já existe no Node`);
      continue;
    }

    try {
      await evolutionNode.post('/instance/create', {
        instanceName: inst.name,
        token: inst.token || `wajato_token_${inst.name}`,
        qrcode: false,
      });
      console.log(`✅ ${inst.name}: criado no Node`);
    } catch (error: any) {
      const msg = error?.response?.data?.response?.message || error.message;
      console.log(`❌ ${inst.name}: ${msg}`);
    }

    await new Promise(r => setTimeout(r, 500));
  }

  console.log('\n✅ Sincronização concluída');
  console.log('ℹ️  Instâncias no Node podem não ter sessão ativa — são usadas apenas para buscar grupos');
}

syncInstances().catch(console.error);

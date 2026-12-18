import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { evolutionApi } from '@/lib/evolution';
import { evolutionClient, getInstanceToken } from '@/lib/evolution/client';
import type { EvolutionInstanceSummary } from '@/lib/evolution/types';
import { logger } from '@/lib/logger';
import { syncGatewayConnectionState } from '@/lib/repositories/whatsapp-repository';

const execFileAsync = promisify(execFile);

const DEFAULT_EVENTS = [
  'MESSAGE',
  'SEND_MESSAGE',
  'READ_RECEIPT',
  'CONNECTION',
];
const DEFAULT_CONTAINER_NAME = 'wajato-evolution';
const SAFE_CONTAINER_RE = /^[a-zA-Z0-9_.-]+$/;

export interface ReconnectGatewayResult {
  total: number;
  connectedCount: number;
  disconnectedCount: number;
  connectedNames: string[];
  disconnectedNames: string[];
  gatewayRestarted: boolean;
  restartWarning?: string;
}

let activeReconnectPromise: Promise<ReconnectGatewayResult> | null = null;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getContainerName(): string {
  const configured =
    process.env.EVOLUTION_DOCKER_CONTAINER?.trim() || DEFAULT_CONTAINER_NAME;
  if (!SAFE_CONTAINER_RE.test(configured)) {
    throw new Error(`Nome de container inválido: ${configured}`);
  }
  return configured;
}

function resolveDefaultWebhookUrl(): string {
  if (process.env.EVOLUTION_WEBHOOK_URL?.trim()) {
    return process.env.EVOLUTION_WEBHOOK_URL.trim();
  }
  const appUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://host.docker.internal:3000';
  return `${appUrl.replace(/\/$/, '')}/api/webhook`;
}

function extractWebhookSettings(inst: EvolutionInstanceSummary): {
  webhookUrl: string;
  subscribe: string[];
} {
  const rawWebhook =
    typeof inst.raw?.webhook === 'string' && inst.raw.webhook.trim()
      ? inst.raw.webhook.trim()
      : resolveDefaultWebhookUrl();

  const rawEvents =
    typeof inst.raw?.events === 'string' && inst.raw.events.trim()
      ? inst.raw.events
          .split(',')
          .map((e) => e.trim())
          .filter(Boolean)
      : DEFAULT_EVENTS;

  return {
    webhookUrl: rawWebhook,
    subscribe: rawEvents.length > 0 ? rawEvents : DEFAULT_EVENTS,
  };
}

async function restartEvolutionContainer(): Promise<{
  restarted: boolean;
  warning?: string;
}> {
  const container = getContainerName();
  try {
    await execFileAsync('docker', ['restart', container], { timeout: 25000 });
    return { restarted: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn(
      `[ReconnectGateway] Não foi possível reiniciar container ${container}`,
      { message: msg }
    );
    return { restarted: false, warning: msg };
  }
}

async function waitForEvolutionReady(maxWaitMs = 15000): Promise<boolean> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const res = await evolutionClient.get('/server/ok', { timeout: 2000 });
      if (res.status === 200) return true;
    } catch {
      // Aguarda container subir completamente
    }
    await delay(500);
  }
  return false;
}

async function connectSingleGatewayInstance(
  inst: EvolutionInstanceSummary
): Promise<void> {
  const name = inst.name;
  if (!name) return;

  const token =
    typeof inst.token === 'string' && inst.token.trim()
      ? inst.token.trim()
      : getInstanceToken(name);
  const settings = extractWebhookSettings(inst);

  try {
    await evolutionClient.post('/instance/connect', settings, {
      headers: { apikey: token },
      timeout: 10000,
    });
  } catch (err: unknown) {
    logger.warn(`[ReconnectGateway] Falha ao reconectar instância ${name}`, {
      message: err instanceof Error ? err.message : String(err),
    });
  }
}

async function syncAllStatusesWithDatabase(
  instances: EvolutionInstanceSummary[]
): Promise<{ connectedNames: string[]; disconnectedNames: string[] }> {
  const connectedNames: string[] = [];
  const disconnectedNames: string[] = [];

  for (const inst of instances) {
    if (!inst.name) continue;
    const isConnected = inst.connectionStatus === 'open';
    if (isConnected) {
      connectedNames.push(inst.name);
    } else {
      disconnectedNames.push(inst.name);
    }
    await syncGatewayConnectionState(inst.name, isConnected).catch(
      (err: unknown) => {
        logger.warn(
          `[ReconnectGateway] Erro ao atualizar banco de ${inst.name}`,
          {
            message: err instanceof Error ? err.message : String(err),
          }
        );
      }
    );
  }

  return { connectedNames, disconnectedNames };
}

async function executeReconnectAll(): Promise<ReconnectGatewayResult> {
  const restart = await restartEvolutionContainer();
  if (restart.restarted) {
    const ready = await waitForEvolutionReady();
    if (!ready) {
      throw new Error(
        'Container reiniciado, mas a Evolution API não respondeu a tempo.'
      );
    }
  }

  const instances = await evolutionApi.fetchInstances();
  const toConnect = instances.filter(
    (inst) => inst.name && inst.connectionStatus !== 'open'
  );

  for (const inst of toConnect) {
    await connectSingleGatewayInstance(inst);
    await delay(350);
  }

  if (toConnect.length > 0) {
    await delay(4000);
  }

  const finalInstances = await evolutionApi.fetchInstances();
  const { connectedNames, disconnectedNames } =
    await syncAllStatusesWithDatabase(finalInstances);

  logger.info('[ReconnectGateway] Reconexão em lote concluída', {
    total: finalInstances.length,
    connectedCount: connectedNames.length,
    disconnectedCount: disconnectedNames.length,
    gatewayRestarted: restart.restarted,
  });

  return {
    total: finalInstances.length,
    connectedCount: connectedNames.length,
    disconnectedCount: disconnectedNames.length,
    connectedNames,
    disconnectedNames,
    gatewayRestarted: restart.restarted,
    restartWarning: restart.warning,
  };
}

/**
 * Reinicia o gateway Evolution Go (limpando sockets travados em Reconnecting)
 * e reconecta todas as instâncias preservando suas sessões salvas.
 */
export async function reconnectAllGatewayChips(): Promise<ReconnectGatewayResult> {
  if (activeReconnectPromise) {
    return activeReconnectPromise;
  }

  activeReconnectPromise = executeReconnectAll().finally(() => {
    activeReconnectPromise = null;
  });

  return activeReconnectPromise;
}

import type { ProtectionAlertType } from '@/lib/whatsapp/instances-protection';
import type { PauseTimestampSource } from '@/lib/whatsapp/alert-diagnostics-types';
import type { Alert } from './connections-types';

export type NamedAlert = Alert & {
  chipName: string;
  instanceName: string;
};

export function inferAlertType(alert: Alert): ProtectionAlertType {
  if (alert.type) return alert.type;
  const msg = alert.message.toLowerCase();
  if (msg.includes('pausado por segurança')) return 'UNREPLIED_BLOCK';
  if (
    msg.includes('pausado por disparos do dia') ||
    msg.includes('atingiu o limite diário')
  ) {
    return 'DAILY_LIMIT_REACHED';
  }
  if (msg.includes('sem proxy')) return 'NO_PROXY';
  if (msg.includes('saúde crítica')) return 'HEALTH_CRITICAL';
  if (msg.includes('saúde degradada')) return 'HEALTH_DEGRADED';
  if (msg.includes('limite diário')) return 'DAILY_LIMIT_NEAR';
  if (msg.includes('limite horário')) return 'HOURLY_LIMIT_NEAR';
  return 'COLD_CHIP';
}

function getDateKeyBRT(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

export function formatAlertTimeBadge(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const timeStr = date.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  });
  if (getDateKeyBRT(date) === getDateKeyBRT(new Date())) {
    return timeStr;
  }
  const dayMonth = date.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
  });
  return `${dayMonth} ${timeStr}`;
}

const SEVERITY_RANK: Record<NamedAlert['severity'], number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

function getAlertTimestampMs(alert: NamedAlert): number | null {
  const raw = alert.triggeredAt ?? alert.pausedAt;
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function sortProtectionAlerts(alerts: NamedAlert[]): NamedAlert[] {
  return [...alerts].sort((a, b) => {
    const timeA = getAlertTimestampMs(a);
    const timeB = getAlertTimestampMs(b);
    if (timeA !== null && timeB !== null && timeA !== timeB) {
      return timeB - timeA;
    }
    if (timeA !== null && timeB === null) return -1;
    if (timeA === null && timeB !== null) return 1;
    const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.chipName.localeCompare(b.chipName, 'pt-BR');
  });
}

export function formatDateTimeBRT(iso: string | null | undefined): string {
  if (!iso) return 'Não disponível';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Não disponível';
  return date.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'agora mesmo';
  if (diffMin < 60) return `há ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `há ${hours}h ${mins}min` : `há ${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `há ${days}d ${remHours}h` : `há ${days}d`;
}

export function getPauseSourceBadge(
  source: PauseTimestampSource | null
): string {
  if (source === 'EXACT') return 'Horário exato da pausa';
  if (source === 'ESTIMATED_LAST_SEND')
    return 'Estimado pelo último envio sem resposta';
  if (source === 'ESTIMATED_UPDATED_AT')
    return 'Estimado pela última atualização do chip';
  return '';
}

const ALERT_META_MAP: Record<
  ProtectionAlertType,
  { title: string; whatItMeans: string; actions: string[] }
> = {
  UNREPLIED_BLOCK: {
    title: 'Chip Pausado por Segurança',
    whatItMeans:
      'O chip atingiu o limite configurado de mensagens consecutivas enviadas sem nenhuma resposta de clientes. O roteador pausou automaticamente novos envios de campanha neste número para evitar bloqueio por spam no WhatsApp.',
    actions: [
      'Aguarde qualquer cliente responder para o contador zerar automaticamente.',
      'Se quiser retomar antes, envie um "oi" de outro número seu e responda, ou clique em "Zerar contador e reativar" abaixo.',
      'Revise a abordagem/copy da campanha se muitos leads estiverem ignorando.',
    ],
  },
  DAILY_LIMIT_REACHED: {
    title: 'Chip Pausado por Limite de Disparos do Dia',
    whatItMeans:
      'O chip atingiu o limite diário configurado para disparos de campanha ou o teto total de mensagens do dia. O roteador pausou novos envios neste chip até a virada do dia às 00:00 (horário de Brasília).',
    actions: [
      'Aguarde a virada do dia às 00:00 (BRT), quando os contadores reiniciam automaticamente.',
      'Se precisar de mais volume hoje, habilite outros chips no rodízio ou aumente o limite de disparo/dia no card deste chip.',
    ],
  },
  HEALTH_CRITICAL: {
    title: 'Saúde Crítica do Chip',
    whatItMeans:
      'A pontuação de saúde caiu abaixo de 40% devido a falhas repetidas de envio ou quedas de sessão. Envios contínuos neste estado aumentam muito o risco de banimento.',
    actions: [
      'Pause campanhas neste chip por 24 horas para recuperação.',
      'Verifique se a sessão WhatsApp está estável e se o proxy responde normalmente.',
      'Quando estabilizar, cada envio bem-sucedido recupera +1% de saúde (máximo 100%).',
    ],
  },
  HEALTH_DEGRADED: {
    title: 'Saúde Degradada do Chip',
    whatItMeans:
      'A saúde está entre 40% e 69%. Isso acontece quando há falhas no envio (números inválidos, timeouts ou instabilidade de conexão) ou quedas de autenticação que aplicam penalidades automáticas.',
    actions: [
      'Confira os erros listados abaixo para identificar se é erro de lista/número ou queda de conexão.',
      'Mantenha o aquecimento ativo: cada mensagem enviada com sucesso recupera +1% de saúde.',
      'Evite picos de disparo até voltar para ≥ 70%.',
    ],
  },
  NO_PROXY: {
    title: 'Chip Sem Proxy Dedicado',
    whatItMeans:
      'Sem proxy configurado, este número usa o IP padrão do servidor junto com os demais chips sem proxy. A Meta detecta múltiplos números no mesmo IP e pode aplicar banimento em cascata.',
    actions: [
      'Localize o card deste chip abaixo e clique em "Alt" no bloco Proxy.',
      'Vincule um proxy residencial ou 4G dedicado para isolar o IP do número.',
    ],
  },
  DAILY_LIMIT_NEAR: {
    title: 'Próximo do Limite Diário',
    whatItMeans:
      'O chip já ultrapassou 80% da cota diária de segurança (200 msgs/dia). Ao atingir o limite diário, o roteador bloqueia novos envios até a virada do dia às 00:00 (horário de Brasília).',
    actions: [
      'Adicione mais chips maturados ao rodízio para dividir o volume.',
      'O contador diário reinicia automaticamente à meia-noite (BRT).',
    ],
  },
  HOURLY_LIMIT_NEAR: {
    title: 'Próximo do Limite Horário',
    whatItMeans:
      'O chip enviou mais de 48 mensagens na janela deslizante dos últimos 60 minutos (limite máximo de 60 msgs/hora). Rajadas rápidas disparam filtros anti-spam do WhatsApp.',
    actions: [
      'Reduza a velocidade/cadência da campanha ou habilite mais chips em rodízio.',
      'A janela desliza minuto a minuto e libera espaço automaticamente.',
    ],
  },
  COLD_CHIP: {
    title: 'Chip Frio — Precisa de Aquecimento',
    whatItMeans:
      'Este número ainda não tem ciclo de aquecimento ativo e está com pontuação de aquecimento baixa (< 50). Disparar campanhas em chip frio gera alto índice de denúncia e ban imediato.',
    actions: [
      'Inicie um aquecimento individual ou em pool antes de liberar campanhas.',
      'Mantenha o chip trocando conversas naturais por 7 a 30 dias até maturar.',
    ],
  },
};

export function getAlertMeta(type: ProtectionAlertType) {
  return ALERT_META_MAP[type];
}

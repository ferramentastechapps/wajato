import type { CompleteAnalyticsResult } from '@/lib/analytics';
import type { AnalyticsPeriod } from '@/lib/analytics/periods';

export type { AnalyticsPeriod };
export type AnalyticsTabId = 'overview' | 'templates' | 'saudacao' | 'chips';

export interface AnalyticsFilterMeta {
  campaigns: Array<{
    id: string;
    name: string;
    status: string;
    companyId: string | null;
  }>;
  companies: Array<{
    id: string;
    name: string;
  }>;
}

export interface AnalyticsApiResponse {
  success: boolean;
  analytics: CompleteAnalyticsResult;
  filtersMeta: AnalyticsFilterMeta;
}

export function formatPct(rate: number, decimals = 1): string {
  return `${(rate * 100).toFixed(decimals)}%`;
}

export function formatDurationSec(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

function buildTemplateCsvLines(data: CompleteAnalyticsResult): string[] {
  const header = [
    'Template',
    'Usa Saudação Base',
    'Contatos Alcançados',
    'Envios Principais',
    'Saudações Enviadas',
    'Entregues',
    'Lidas',
    'Falhas',
    'Respostas Saudação',
    'Respostas Principal',
    'Respostas Totais',
    'Taxa Resposta Total (%)',
    'Opt-outs',
    'Tempo Médio Resposta',
  ].join(',');

  const rows = data.templates.map((t) =>
    [
      escapeCsvCell(t.templateName),
      escapeCsvCell(t.enableHook ? 'Sim' : 'Não'),
      t.contactsReached,
      t.mainSent,
      t.hookSent,
      t.delivered,
      t.read,
      t.failed,
      t.hookReplies,
      t.mainReplies,
      t.totalReplies,
      (t.totalReplyRate * 100).toFixed(2),
      t.optOuts,
      escapeCsvCell(formatDurationSec(t.avgResponseSec)),
    ].join(',')
  );

  return ['=== TEMPLATES ===', header, ...rows];
}

function buildSaudacaoCsvLines(data: CompleteAnalyticsResult): string[] {
  const header = [
    'Template',
    'Tipo',
    'Texto da Saudação',
    'Enviadas',
    'Entregues',
    'Lidas',
    'Respostas Saudação',
    'Taxa Resposta Saudação (%)',
    'Avançou p/ Principal',
    'Respostas Principal Pós-Saudação',
    'Conversão Ponta-a-Ponta (%)',
    'Tempo Médio Resposta',
  ].join(',');

  const rows = data.hookVariants.map((h) =>
    [
      escapeCsvCell(h.templateName),
      escapeCsvCell(h.optionLabel),
      escapeCsvCell(h.hookText),
      h.sent,
      h.delivered,
      h.read,
      h.hookReplies,
      (h.hookReplyRate * 100).toFixed(2),
      h.advancedToMain,
      h.mainRepliesAfterHook,
      (h.fullFunnelRate * 100).toFixed(2),
      escapeCsvCell(formatDurationSec(h.avgResponseSec)),
    ].join(',')
  );

  return [
    '',
    '=== MENSAGEM CURTA PRINCIPAL (SAUDAÇÃO BASE) & VARIAÇÕES ===',
    header,
    ...rows,
  ];
}

function buildChipsCsvLines(data: CompleteAnalyticsResult): string[] {
  const header = [
    'Chip',
    'Nome Perfil',
    'Status',
    'Saúde',
    'Contatos Alcançados',
    'Envios Principais',
    'Saudações Enviadas',
    'Total Mensagens',
    'Entregues',
    'Lidas',
    'Falhas',
    'Respostas Saudação',
    'Respostas Principal',
    'Respostas Totais',
    'Taxa Resposta (%)',
    'Opt-outs',
    'Tempo Médio Resposta',
  ].join(',');

  const rows = data.chips.map((c) =>
    [
      escapeCsvCell(c.chipName),
      escapeCsvCell(c.profileName || ''),
      escapeCsvCell(c.status),
      c.healthScore,
      c.contactsReached,
      c.mainSent,
      c.hookSent,
      c.totalMessagesSent,
      c.delivered,
      c.read,
      c.failed,
      c.hookReplies,
      c.mainReplies,
      c.totalReplies,
      (c.replyRate * 100).toFixed(2),
      c.optOuts,
      escapeCsvCell(formatDurationSec(c.avgResponseSec)),
    ].join(',')
  );

  return ['', '=== CHIPS / INSTÂNCIAS ===', header, ...rows];
}

function buildConversionCsvLines(data: CompleteAnalyticsResult): string[] {
  const c = data.conversion;
  if (!c) return [];
  const header = [
    'Contatos Alcançados (Disparos)',
    'Respostas nos Disparos',
    'Respostas Saudação',
    'Respostas Template',
    'Taxa Resposta Disparos (%)',
    'Testes Grátis Gerados',
    'Testes Vindos dos Disparos',
    'Pessoas que Viraram Clientes',
    'Clientes Vindos de Testes',
    'Clientes Vindos dos Disparos',
    'Taxa Conversão Teste -> Cliente (%)',
  ].join(',');

  const row = [
    c.dispatchContactsReached,
    c.dispatchReplies,
    c.dispatchHookReplies,
    c.dispatchMainReplies,
    (c.dispatchReplyRate * 100).toFixed(2),
    c.trialsGenerated,
    c.trialsFromDispatches,
    c.clientsConverted,
    c.clientsFromTrials,
    c.clientsFromDispatches,
    (c.trialToClientRate * 100).toFixed(2),
  ].join(',');

  return ['=== RESUMO DE RESPOSTAS, TESTES E CLIENTES ===', header, row, ''];
}

export function exportCompleteAnalyticsCsv(
  data: CompleteAnalyticsResult
): void {
  const lines = [
    ...buildConversionCsvLines(data),
    ...buildTemplateCsvLines(data),
    ...buildSaudacaoCsvLines(data),
    ...buildChipsCsvLines(data),
  ];

  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `analise_respostas_wajato_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

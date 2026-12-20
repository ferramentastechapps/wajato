import type { AnalyticsPeriod } from '@/lib/analytics/periods';
import type { ConversionMetricsSummary } from '@/lib/conversion-metrics';

export interface FailedLog {
  id: string;
  status: string;
  error: string | null;
  updatedAt: string;
  contact: { name: string | null; phone: string };
  campaign: { name: string };
}

export interface ExportLog {
  id: string;
  status: string;
  error: string | null;
  updatedAt: string;
  contact: { name: string | null; phone: string };
  campaign: { name: string };
}

export interface DailyMetric {
  date: string;
  label?: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
}

export interface ChipMetric {
  name: string;
  phone: string | null;
  status: string;
  dailyMsgCount: number;
  healthScore: number;
  profileName: string | null;
}

export interface MetricsData {
  period?: AnalyticsPeriod;
  statusCounts: {
    PENDING: number;
    SENT: number;
    DELIVERED: number;
    READ: number;
    FAILED: number;
  };
  conversion?: ConversionMetricsSummary;
  campaignsCount: number;
  contactsCount: number;
  failedLogs: FailedLog[];
  exportLogs: ExportLog[];
  dailyHistory: DailyMetric[];
  chipPerformance: ChipMetric[];
}

export function exportMetricsToCsv(exportLogs: ExportLog[]): void {
  if (exportLogs.length === 0) {
    alert('Nenhum dado disponível para exportação.');
    return;
  }

  const headers = [
    'ID Registro',
    'Campanha',
    'Nome Contato',
    'Telefone',
    'Status',
    'Erro',
    'Data Atualização',
  ];
  const rows = exportLogs.map((log) => [
    log.id,
    log.campaign.name,
    log.contact.name || '',
    log.contact.phone,
    log.status,
    log.error || '',
    new Date(log.updatedAt).toLocaleString('pt-BR'),
  ]);

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [
      headers.join(','),
      ...rows.map((r) =>
        r.map((val) => `"${val.replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    `relatorio_envios_wajato_${new Date().toISOString().split('T')[0]}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

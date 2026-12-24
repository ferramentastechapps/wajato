import React from 'react';

export interface CampaignMessageLog {
  id: string;
  status: 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  hookStatus?: string | null;
  error: string | null;
  sentAt: string | null;
  updatedAt: string;
  contact: {
    name: string | null;
    phone: string;
  };
}

export interface VariantReply {
  contactName: string | null;
  phone: string;
  repliedAt: string;
  text: string | null;
}

export interface VariantStat {
  variantText: string;
  legacy: boolean;
  sent: number;
  delivered: number;
  read: number;
  replies: number;
  replyRate: number;
  readRate: number;
  replyDetails: VariantReply[];
}

export interface CampaignDetails {
  id: string;
  name: string;
  status: 'DRAFT' | 'QUEUED' | 'SENDING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  delayMin: number;
  delayMax: number;
  group?: { name: string; description?: string | null } | null;
  segment?: { name: string } | null;
  template: {
    name: string;
    body: string;
    imageUrl: string | null;
    enableHook?: boolean;
    hookMode?: string | null;
  };
  logs: CampaignMessageLog[];
  createdAt: string;
}

const CAMPAIGN_STATUS_MAP: Record<
  string,
  { label: string; className: string }
> = {
  DRAFT: { label: 'Rascunho', className: 'badge badge-info' },
  QUEUED: { label: 'Na Fila', className: 'badge badge-warning' },
  SENDING: { label: 'Enviando', className: 'badge badge-success pulse-glow' },
  PAUSED: { label: 'Pausada', className: 'badge badge-warning' },
  COMPLETED: { label: 'Concluída', className: 'badge badge-success' },
  CANCELLED: { label: 'Cancelada', className: 'badge badge-error' },
};

const LOG_STATUS_MAP: Record<
  string,
  { label: string; className: string; extraBg?: string }
> = {
  PENDING: { label: 'Aguardando', className: 'badge badge-info' },
  SENT: { label: 'Enviado', className: 'badge badge-info' },
  DELIVERED: { label: 'Entregue', className: 'badge badge-success' },
  READ: {
    label: 'Lido',
    className: 'badge badge-success',
    extraBg: 'rgba(16,185,129,0.15)',
  },
  FAILED: { label: 'Falhou', className: 'badge badge-error' },
};

export function renderCampaignStatusBadge(status: string) {
  const cfg = CAMPAIGN_STATUS_MAP[status];
  return (
    <span className={cfg ? cfg.className : 'badge badge-info'}>
      {cfg ? cfg.label : status}
    </span>
  );
}

export function renderMessageLogStatusBadge(status: string) {
  const cfg = LOG_STATUS_MAP[status];
  return (
    <span
      className={cfg ? cfg.className : 'badge badge-info'}
      style={{
        fontSize: '0.7rem',
        ...(cfg?.extraBg ? { backgroundColor: cfg.extraBg } : {}),
      }}
    >
      {cfg ? cfg.label : status}
    </span>
  );
}

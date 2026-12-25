'use client';

import React, { useState } from 'react';
import { AlertTriangle, LogOut, RefreshCw, Trash2 } from 'lucide-react';
import { InstanceCardHeader } from './InstanceCardHeader';
import { InstanceDisconnectedPanel } from './InstanceDisconnectedPanel';
import { InstanceDisconnectionSummary } from './InstanceDisconnectionSummary';
import { InstanceMetricsSection } from './InstanceMetricsSection';
import { InstanceTogglesSection } from './InstanceTogglesSection';
import type { CompanyOption, Instance } from './connections-types';

interface InstanceCardProps {
  inst: Instance;
  companies: CompanyOption[];
  actionLoading: string | null;
  pairingCode?: string;
  isPairLoading: boolean;
  pairError?: string;
  savingCompany: boolean;
  allowCampaignsOverride?: boolean;
  savingAllowCampaigns: boolean;
  isOfficialOverride?: boolean;
  savingIsOfficial: boolean;
  autoWarmupOverride?: boolean;
  savingAutoWarmup: boolean;
  onOpenEditProfile: (inst: Instance) => void;
  onUpdateProxy: (name: string, rawProxy: string) => Promise<boolean>;
  onSavedProtection: () => Promise<void>;
  onToggleAllowCampaigns: (next: boolean) => void;
  onToggleIsOfficial: (next: boolean) => void;
  onToggleAutoWarmup: (next: boolean) => void;
  onUpdateCompany: (companyId: string) => void;
  onGeneratePairingCode: (phone: string) => void;
  onClearPairingCode: () => void;
  onRefresh: () => void;
  onForceSync: () => void;
  onLogout: () => void;
  onDelete: () => void;
  onOpenDisconnectionHistory: (instanceName: string) => void;
}

export function InstanceCard(props: InstanceCardProps) {
  const { inst } = props;
  const [connectTab, setConnectTab] = useState<'qr' | 'code'>('qr');
  const [pairingPhone, setPairingPhone] = useState('');

  const isConnected = inst.status === 'CONNECTED';
  const isInitializing = inst.status === 'INITIALIZING';
  const isActLoading = props.actionLoading === inst.name;
  const hasHighAlert = (inst.alerts || []).some((a) => a.severity === 'HIGH');

  return (
    <div
      className="card-glass card-glow"
      style={{
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        border: hasHighAlert
          ? '1px solid rgba(239,68,68,0.25)'
          : isConnected
            ? '1px solid rgba(16,185,129,0.2)'
            : '1px solid rgba(255,255,255,0.06)',
        overflow: 'hidden',
      }}
    >
      <InstanceCardHeader
        inst={inst}
        onOpenEditProfile={props.onOpenEditProfile}
      />

      <div
        style={{
          padding: '1rem 1.25rem',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          minHeight: '250px',
        }}
      >
        {isConnected ? (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
          >
            <InstanceMetricsSection
              inst={inst}
              actionLoading={props.actionLoading}
              onUpdateProxy={props.onUpdateProxy}
              onSavedProtection={props.onSavedProtection}
            />
            <InstanceTogglesSection
              inst={inst}
              companies={props.companies}
              savingCompany={props.savingCompany}
              allowCampaignsOverride={props.allowCampaignsOverride}
              savingAllowCampaigns={props.savingAllowCampaigns}
              isOfficialOverride={props.isOfficialOverride}
              savingIsOfficial={props.savingIsOfficial}
              autoWarmupOverride={props.autoWarmupOverride}
              savingAutoWarmup={props.savingAutoWarmup}
              onToggleAllowCampaigns={props.onToggleAllowCampaigns}
              onToggleIsOfficial={props.onToggleIsOfficial}
              onToggleAutoWarmup={props.onToggleAutoWarmup}
              onUpdateCompany={props.onUpdateCompany}
            />
            <InstanceDisconnectionSummary
              inst={inst}
              variant="connected"
              onOpenHistory={props.onOpenDisconnectionHistory}
            />
          </div>
        ) : (
          <>
            <InstanceDisconnectedPanel
              inst={inst}
              currentTab={connectTab}
              onTabChange={setConnectTab}
              pairingCode={props.pairingCode}
              isActLoading={isActLoading}
              isPairLoading={props.isPairLoading}
              pairError={props.pairError}
              pairingPhone={pairingPhone}
              onPairingPhoneChange={setPairingPhone}
              onGeneratePairingCode={() =>
                props.onGeneratePairingCode(pairingPhone)
              }
              onClearPairingCode={props.onClearPairingCode}
            />
            <InstanceDisconnectionSummary
              inst={inst}
              variant="disconnected"
              onOpenHistory={props.onOpenDisconnectionHistory}
            />
          </>
        )}
      </div>

      <div
        style={{
          padding: '0.6rem 1rem',
          background: 'rgba(0,0,0,0.15)',
          borderTop: '1px solid rgba(255,255,255,0.05)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        {isInitializing && (
          <div
            style={{
              flex: '1 1 100%',
              padding: '0.5rem',
              background: 'rgba(251,191,36,0.1)',
              border: '1px solid rgba(251,191,36,0.3)',
              borderRadius: '6px',
              fontSize: '0.7rem',
              color: '#fbbf24',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <AlertTriangle size={12} />
            <span>
              Travado em &quot;Iniciando&quot;? Clique para forçar sincronização
              →
            </span>
          </div>
        )}

        {isConnected ? (
          <button
            className="btn btn-secondary"
            style={{
              flex: 1,
              padding: '0.35rem 0.5rem',
              fontSize: '0.75rem',
              justifyContent: 'center',
            }}
            onClick={props.onLogout}
            disabled={isActLoading}
          >
            <LogOut size={13} />
            Desconectar
          </button>
        ) : (
          <>
            {isInitializing && (
              <button
                className="btn btn-primary"
                style={{
                  flex: 1,
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  justifyContent: 'center',
                }}
                onClick={props.onForceSync}
                disabled={isActLoading}
                title="Forçar sincronização de status"
              >
                <RefreshCw size={13} className={isActLoading ? 'spin' : ''} />
                {isActLoading ? 'Sincronizando...' : 'Forçar Sync'}
              </button>
            )}
            <button
              className="btn btn-primary"
              style={{
                flex: 1,
                padding: '0.35rem 0.5rem',
                fontSize: '0.75rem',
                justifyContent: 'center',
              }}
              onClick={() =>
                connectTab === 'qr'
                  ? props.onRefresh()
                  : props.onGeneratePairingCode(pairingPhone)
              }
              disabled={isActLoading || props.isPairLoading}
            >
              <RefreshCw
                size={13}
                className={isActLoading || props.isPairLoading ? 'spin' : ''}
              />
              {isActLoading || props.isPairLoading
                ? 'Gerando...'
                : connectTab === 'qr'
                  ? inst.qrCode
                    ? 'Atualizar QR Code'
                    : 'Gerar QR Code'
                  : 'Gerar Código'}
            </button>
          </>
        )}

        <button
          className="btn btn-secondary"
          style={{
            padding: '0.35rem 0.5rem',
            color: '#ef4444',
            borderColor: 'rgba(239,68,68,0.2)',
            flexShrink: 0,
          }}
          onClick={props.onDelete}
          disabled={isActLoading}
          title="Excluir Conexão"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

import React from 'react';
import {
  CalendarClock,
  Plus,
  X,
  Search,
  Check,
  AlertTriangle,
} from 'lucide-react';

export interface SubscriptionNotice {
  kind: 'success' | 'warn' | 'error';
  text: string;
}

interface SubscriptionsHeaderAndFiltersProps {
  expiringSoon: number;
  notice: SubscriptionNotice | null;
  onDismissNotice: () => void;
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  onOpenCreate: () => void;
}

export function SubscriptionsHeaderAndFilters({
  expiringSoon,
  notice,
  onDismissNotice,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onOpenCreate,
}: SubscriptionsHeaderAndFiltersProps) {
  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '1.4rem',
              fontWeight: 700,
              color: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <CalendarClock size={22} /> Assinaturas
          </h1>
          <p
            style={{
              color: '#94a3b8',
              fontSize: '0.9rem',
              marginTop: '0.25rem',
            }}
          >
            Controle de vencimentos da CineON nos dois painéis. Quem vence em 3
            dias recebe o aviso no WhatsApp com o link de renovação.
            {expiringSoon > 0 && (
              <span style={{ color: '#fbbf24', fontWeight: 600 }}>
                {' '}
                ⚠️ {expiringSoon}{' '}
                {expiringSoon === 1 ? 'assinatura vence' : 'assinaturas vencem'}{' '}
                em até 3 dias.
              </span>
            )}
          </p>
        </div>
        <button
          onClick={onOpenCreate}
          className="btn btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={16} /> Nova Assinatura
        </button>
      </div>

      {notice && (
        <div
          style={{
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            borderRadius: '0.5rem',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            ...(notice.kind === 'success'
              ? {
                  background: 'rgba(34,197,94,0.1)',
                  border: '1px solid rgba(34,197,94,0.3)',
                  color: '#86efac',
                }
              : notice.kind === 'warn'
                ? {
                    background: 'rgba(245,158,11,0.1)',
                    border: '1px solid rgba(245,158,11,0.3)',
                    color: '#fcd34d',
                  }
                : {
                    background: 'rgba(239,68,68,0.1)',
                    border: '1px solid rgba(239,68,68,0.3)',
                    color: '#fca5a5',
                  }),
          }}
        >
          {notice.kind === 'success' ? (
            <Check size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}
          <span style={{ flex: 1 }}>{notice.text}</span>
          <X
            size={16}
            style={{ cursor: 'pointer', flexShrink: 0 }}
            onClick={onDismissNotice}
          />
        </div>
      )}

      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          marginBottom: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1', minWidth: '220px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#6b7280',
            }}
          />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por telefone, usuário ou plano..."
            className="input-control"
            style={{ paddingLeft: '2.25rem' }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="input-control"
          style={{ width: 'auto' }}
        >
          <option value="all">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="trial">Testes</option>
          <option value="expired">Vencidos</option>
        </select>
      </div>
    </>
  );
}

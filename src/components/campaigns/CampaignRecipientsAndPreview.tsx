import React from 'react';
import { AlertCircle, FileText } from 'lucide-react';
import {
  CampaignDetails,
  renderMessageLogStatusBadge,
} from '@/components/campaigns/campaign-detail-types';

export function CampaignRecipientsAndPreview({
  campaign,
}: {
  campaign: CampaignDetails;
}) {
  return (
    <div className="campaign-detail-grid">
      <div className="card-glass" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <h3 style={{ fontSize: '1.125rem' }}>
            Lista de Destinatários e Status
          </h3>
        </div>

        <div
          className="table-container"
          style={{
            border: 'none',
            borderRadius: 0,
            maxHeight: '500px',
            overflowY: 'auto',
          }}
        >
          <table className="custom-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Telefone</th>
                <th style={{ width: '120px' }}>Status</th>
                <th>Data Envio / Erro</th>
              </tr>
            </thead>
            <tbody>
              {campaign.logs.map((log) => (
                <tr key={log.id}>
                  <td style={{ fontWeight: 500 }}>
                    {log.contact.name || (
                      <span style={{ color: '#6b7280', fontStyle: 'italic' }}>
                        Sem nome
                      </span>
                    )}
                  </td>
                  <td style={{ fontFamily: 'monospace' }}>
                    {log.contact.phone}
                  </td>
                  <td>
                    {log.status === 'PENDING' && log.hookStatus === 'SENT' ? (
                      <span
                        className="badge badge-info"
                        style={{ fontSize: '0.7rem' }}
                      >
                        Gancho enviado
                      </span>
                    ) : (
                      renderMessageLogStatusBadge(log.status)
                    )}
                  </td>
                  <td style={{ fontSize: '0.75rem' }}>
                    {log.status === 'FAILED' ? (
                      <span
                        style={{
                          color: '#ef4444',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <AlertCircle size={12} style={{ flexShrink: 0 }} />
                        {log.error || 'Erro no disparo'}
                      </span>
                    ) : log.sentAt ? (
                      <span style={{ color: '#9ca3af' }}>
                        {new Date(log.updatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    ) : (
                      <span style={{ color: '#6b7280' }}>-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h4 style={{ fontSize: '1rem', color: '#9ca3af', fontWeight: 500 }}>
          Conteúdo da Mensagem Enviada
        </h4>

        <div className="card-glass" style={{ padding: '1.5rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1rem',
              color: '#9ca3af',
              fontSize: '0.875rem',
            }}
          >
            <FileText size={16} />
            <span>
              Template original: <strong>{campaign.template.name}</strong>
            </span>
          </div>

          <div
            className="wa-preview"
            style={{ width: '100%', minHeight: '280px', margin: '0 auto' }}
          >
            <div
              className="wa-message"
              style={{ width: '90%', maxWidth: '280px' }}
            >
              {campaign.template.imageUrl && (
                <div className="wa-message-media">
                  <img
                    src={campaign.template.imageUrl}
                    alt="Template Media"
                    className="wa-message-image"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
              )}

              <div
                style={{
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                  lineHeight: '1.3',
                }}
              >
                {campaign.template.body
                  .replace(/{{nome}}/g, 'João Silva')
                  .replace(
                    /{{link}}/g,
                    campaign.group?.description ||
                      'https://chat.whatsapp.com/...'
                  )}
              </div>

              <div className="wa-message-time">12:00</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

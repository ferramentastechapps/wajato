'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  StopCircle, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle,
  Eye,
  FileText,
  Clock,
  ChevronDown,
  MessageSquare
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';

interface MessageLog {
  id: string;
  status: 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  error: string | null;
  sentAt: string | null;
  updatedAt: string;
  contact: {
    name: string | null;
    phone: string;
  };
}

interface VariantReply {
  contactName: string | null;
  phone: string;
  repliedAt: string;
  text: string | null;
}

interface VariantStat {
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

interface CampaignDetails {
  id: string;
  name: string;
  status: 'DRAFT' | 'QUEUED' | 'SENDING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  delayMin: number;
  delayMax: number;
  group: { name: string; description: string | null };
  template: { name: string; body: string; imageUrl: string | null };
  logs: MessageLog[];
  createdAt: string;
}

export default function CampaignDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;

  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [variantStats, setVariantStats] = useState<VariantStat[]>([]);
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [replyVisibleCount, setReplyVisibleCount] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const fetchDetails = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await fetch(`/api/campaigns/${id}`);
      if (response.ok) {
        const data = await response.json();
        setCampaign(data.campaign);
      }
      const statsResp = await fetch(`/api/campaigns/${id}/variant-stats`);
      if (statsResp.ok) {
        const statsData = await statsResp.json();
        setVariantStats(statsData.stats || []);
      }
    } catch (err) {
      console.error('Erro ao carregar detalhes:', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails(true);
  }, [id]);

  // Efeito para auto-atualizar a tela caso a campanha esteja enviando
  useEffect(() => {
    if (!campaign || campaign.status !== 'SENDING') return;

    // Atualiza a cada 5 segundos
    const interval = setInterval(() => {
      fetchDetails(false);
    }, 5000);

    return () => clearInterval(interval);
  }, [campaign?.status]);

  const handleCampaignAction = async (action: 'START' | 'PAUSE' | 'CANCEL') => {
    setIsActionLoading(true);
    try {
      const response = await fetch(`/api/campaigns/${id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      const data = await response.json();
      if (!response.ok) {
        alert(data.message || 'Erro ao processar ação.');
      }
      
      await fetchDetails(false);
    } catch (err) {
      console.error(err);
      alert('Erro ao conectar com o servidor.');
    } finally {
      setIsActionLoading(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Detalhes da Campanha">
        <div className="card-glass" style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}>
          <div style={{ width: '32px', height: '32px', border: '3px solid rgba(59, 130, 246,0.1)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
          <span>Carregando detalhes da campanha...</span>
        </div>
      </AppLayout>
    );
  }

  if (!campaign) {
    return (
      <AppLayout title="Erro">
        <div className="card-glass" style={{ padding: '3rem', textAlign: 'center' }}>
          <AlertCircle size={48} style={{ color: '#ef4444', marginBottom: '1rem' }} />
          <h3>Campanha não encontrada!</h3>
          <Link href="/campaigns" className="btn btn-secondary" style={{ marginTop: '1.5rem', display: 'inline-flex' }}>
            <ArrowLeft size={16} /> Voltar para Campanhas
          </Link>
        </div>
      </AppLayout>
    );
  }

  // Estatísticas Rápidas
  const total = campaign.logs.length;
  const sent = campaign.logs.filter(l => ['SENT', 'DELIVERED', 'READ'].includes(l.status)).length;
  const delivered = campaign.logs.filter(l => ['DELIVERED', 'READ'].includes(l.status)).length;
  const read = campaign.logs.filter(l => l.status === 'READ').length;
  const failed = campaign.logs.filter(l => l.status === 'FAILED').length;
  const pending = campaign.logs.filter(l => l.status === 'PENDING').length;

  const percent = total > 0 ? (sent / total) * 100 : 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT': return <span className="badge badge-info">Rascunho</span>;
      case 'QUEUED': return <span className="badge badge-warning">Na Fila</span>;
      case 'SENDING': return <span className="badge badge-success pulse-glow">Enviando</span>;
      case 'PAUSED': return <span className="badge badge-warning">Pausada</span>;
      case 'COMPLETED': return <span className="badge badge-success">Concluída</span>;
      case 'CANCELLED': return <span className="badge badge-error">Cancelada</span>;
      default: return <span className="badge badge-info">{status}</span>;
    }
  };

  const getLogStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING': return <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>Aguardando</span>;
      case 'SENT': return <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>Enviado</span>;
      case 'DELIVERED': return <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>Entregue</span>;
      case 'READ': return <span className="badge badge-success" style={{ fontSize: '0.7rem', backgroundColor: 'rgba(16,185,129,0.15)' }}>Lido</span>;
      case 'FAILED': return <span className="badge badge-error" style={{ fontSize: '0.7rem' }}>Falhou</span>;
      default: return <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>{status}</span>;
    }
  };

  return (
    <AppLayout title={`Campanha: ${campaign.name}`}>
      {/* Botão de Retorno e Ações rápidas */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <Link href="/campaigns" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center' }}>
          <ArrowLeft size={16} />
          Voltar
        </Link>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {campaign.status !== 'SENDING' && campaign.status !== 'COMPLETED' && (
            <button
              onClick={() => handleCampaignAction('START')}
              className="btn btn-primary"
              disabled={isActionLoading}
            >
              <Play size={16} />
              Iniciar / Retomar
            </button>
          )}
          {campaign.status === 'SENDING' && (
            <button
              onClick={() => handleCampaignAction('PAUSE')}
              className="btn btn-secondary"
              style={{ backgroundColor: '#d97706', color: '#fff', borderColor: '#d97706' }}
              disabled={isActionLoading}
            >
              <Pause size={16} />
              Pausar
            </button>
          )}
          {(campaign.status === 'SENDING' || campaign.status === 'PAUSED') && (
            <button
              onClick={() => handleCampaignAction('CANCEL')}
              className="btn btn-danger"
              disabled={isActionLoading}
            >
              <StopCircle size={16} />
              Cancelar
            </button>
          )}
          <button onClick={() => fetchDetails(false)} className="btn btn-secondary">
            <RefreshCw size={16} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Header Info */}
      <div className="card-glass" style={{ marginBottom: '2rem', padding: '2rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{campaign.name}</h2>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.875rem', color: '#9ca3af' }}>
              <span>Grupo de Contatos: <strong>{campaign.group.name}</strong></span>
              <span>Template: <strong>{campaign.template.name}</strong></span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }} translate="no">
                <Clock size={14} />
                Atraso por mensagem: {campaign.delayMin} seg a {campaign.delayMax} seg
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#38bdf8' }}>
                ⏰ Janela de Horários: {String((campaign as any).startHour ?? 8).padStart(2, '0')}:00 às {String((campaign as any).endHour ?? 20).padStart(2, '0')}:00
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: (campaign as any).instanceMode === 'SPECIFIC' ? '#a78bfa' : '#22c55e', fontWeight: 600 }}>
                📱 {(campaign as any).instanceMode === 'SPECIFIC' && (campaign as any).instanceNames?.length ? `${(campaign as any).instanceNames.join(', ')}` : '⚡ Rotação Segura (Chips 100% Maturados)'}
              </span>
            </div>
          </div>
          <div>
            {getStatusBadge(campaign.status)}
          </div>
        </div>

        {/* Progresso de Envio */}
        <div style={{ marginTop: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', color: '#9ca3af', marginBottom: '0.5rem' }}>
            <span>Status da Transmissão</span>
            <strong>{sent} / {total} Mensagens Processadas ({percent.toFixed(1)}%)</strong>
          </div>
          <div className="progress-container" style={{ height: '12px' }}>
            <div 
              className={`progress-bar ${campaign.status === 'SENDING' ? 'progress-bar-animated' : ''}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Grid de Estatísticas Detalhadas */}
      <div className="dashboard-grid" style={{ marginBottom: '2rem' }}>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Alvo Total</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem' }}>{total}</p>
        </div>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Aguardando</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: '#9ca3af' }}>{pending}</p>
        </div>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#3b82f6' }}>Enviadas</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: '#3b82f6' }}>{sent}</p>
        </div>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#3b82f6' }}>Entregues</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: '#3b82f6' }}>{delivered}</p>
        </div>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#10b981' }}>Lidas (WhatsApp Webhook)</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: '#10b981' }}>{read}</p>
        </div>
        <div className="card-glass" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#ef4444' }}>Falhas</span>
          <p style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: '#ef4444' }}>{failed}</p>
        </div>
      </div>

      {/* Desempenho por Variação da Mensagem */}
      {variantStats.length > 0 && (
        <div className="card-glass" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Desempenho por variação da mensagem</h3>
          <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginBottom: '1rem' }}>
            Qual versão da mensagem gera mais respostas. Conta como resposta o contato responder em até 7 dias após o envio. Expanda uma variação para ler o que os contatos responderam.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {variantStats.map((s, i) => (
              <div key={i} style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '0.875rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1, minWidth: '220px' }}>
                    {s.legacy ? <em style={{ color: '#9ca3af' }}>{s.variantText}</em> : s.variantText}
                  </span>
                  {i === 0 && s.replies > 0 && (
                    <span className="badge badge-success">🏆 Mais respostas</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginTop: '0.5rem', fontSize: '0.8rem', color: '#9ca3af' }}>
                  <span>Enviadas: <strong style={{ color: '#e5e7eb' }}>{s.sent}</strong></span>
                  <span>Entregues: <strong style={{ color: '#e5e7eb' }}>{s.delivered}</strong></span>
                  <span>Lidas: <strong style={{ color: '#e5e7eb' }}>{s.read}</strong> ({(s.readRate * 100).toFixed(1)}%)</span>
                  <span>Respostas: <strong style={{ color: '#3b82f6' }}>{s.replies}</strong> ({(s.replyRate * 100).toFixed(1)}%)</span>
                </div>
                {s.replies > 0 && s.replyDetails && s.replyDetails.length > 0 && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                      onClick={() => setExpandedReplies(prev => ({ ...prev, [s.variantText]: !prev[s.variantText] }))}
                    >
                      <MessageSquare size={14} />
                      {expandedReplies[s.variantText] ? 'Ocultar respostas' : `Ver respostas (${s.replyDetails.length})`}
                      <ChevronDown size={14} style={{ transform: expandedReplies[s.variantText] ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                    </button>
                    {expandedReplies[s.variantText] && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.75rem' }}>
                        {s.replyDetails.slice(0, replyVisibleCount[s.variantText] || 5).map((r, j) => (
                          <div key={j} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.75rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.8rem' }}>
                                <strong>{r.contactName || r.phone}</strong>
                                {r.contactName && <span style={{ color: '#9ca3af' }}> · {r.phone}</span>}
                                <span style={{ color: '#9ca3af' }}> · {new Date(r.repliedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                              </span>
                              <Link
                                href={`/chat?phone=${r.phone.replace(/\D/g, '')}`}
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem' }}
                              >
                                Abrir conversa
                              </Link>
                            </div>
                            {r.text ? (
                              <p style={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: '0.4rem', color: '#e5e7eb' }}>{r.text}</p>
                            ) : (
                              <p style={{ fontSize: '0.85rem', fontStyle: 'italic', color: '#9ca3af', marginTop: '0.4rem' }}>Texto da resposta não encontrado no histórico local.</p>
                            )}
                          </div>
                        ))}
                        {s.replyDetails.length > (replyVisibleCount[s.variantText] || 5) && (
                          <button
                            className="btn btn-secondary"
                            style={{ alignSelf: 'flex-start', padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                            onClick={() => setReplyVisibleCount(prev => ({ ...prev, [s.variantText]: (prev[s.variantText] || 5) + 10 }))}
                          >
                            Mostrar mais respostas ({s.replyDetails.length - (replyVisibleCount[s.variantText] || 5)} restantes)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grid: Preview Template e Destinatários */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* Tabela de Destinatários */}
        <div className="card-glass" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ fontSize: '1.125rem' }}>Lista de Destinatários e Status</h3>
          </div>

          <div className="table-container" style={{ border: 'none', borderRadius: 0, maxHeight: '500px', overflowY: 'auto' }}>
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
                    <td style={{ fontWeight: 500 }}>{log.contact.name || <span style={{ color: '#6b7280', fontStyle: 'italic' }}>Sem nome</span>}</td>
                    <td style={{ fontFamily: 'monospace' }}>{log.contact.phone}</td>
                    <td>{getLogStatusBadge(log.status)}</td>
                    <td style={{ fontSize: '0.75rem' }}>
                      {log.status === 'FAILED' ? (
                        <span style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <AlertCircle size={12} style={{ flexShrink: 0 }} />
                          {log.error || 'Erro no disparo'}
                        </span>
                      ) : log.sentAt ? (
                        <span style={{ color: '#9ca3af' }}>
                          {new Date(log.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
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

        {/* Visualização da Mensagem Enviada */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h4 style={{ fontSize: '1rem', color: '#9ca3af', fontWeight: 500 }}>Conteúdo da Mensagem Enviada</h4>
          
          <div className="card-glass" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: '#9ca3af', fontSize: '0.875rem' }}>
              <FileText size={16} />
              <span>Template original: <strong>{campaign.template.name}</strong></span>
            </div>

            <div className="wa-preview" style={{ width: '100%', minHeight: '280px', margin: '0 auto' }}>
              <div className="wa-message" style={{ width: '90%', maxWidth: '280px' }}>
                {campaign.template.imageUrl && (
                  <div className="wa-message-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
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
                
                <div style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap', lineHeight: '1.3' }}>
                  {/* Mostra com exemplo simulado */}
                  {campaign.template.body
                    .replace(/{{nome}}/g, 'João Silva')
                    .replace(/{{link}}/g, campaign.group.description || 'https://chat.whatsapp.com/...')}
                </div>
                
                <div className="wa-message-time">
                  12:00
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}

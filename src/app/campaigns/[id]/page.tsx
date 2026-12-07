'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import {
  CampaignDetails,
  VariantStat,
} from '@/components/campaigns/campaign-detail-types';
import { CampaignDetailHeader } from '@/components/campaigns/CampaignDetailHeader';
import { CampaignVariantStatsCard } from '@/components/campaigns/CampaignVariantStatsCard';
import { CampaignRecipientsAndPreview } from '@/components/campaigns/CampaignRecipientsAndPreview';

export default function CampaignDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [variantStats, setVariantStats] = useState<VariantStat[]>([]);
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

  useEffect(() => {
    if (!campaign || campaign.status !== 'SENDING') return;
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
      if (!response.ok) alert(data.message || 'Erro ao processar ação.');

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
        <div
          className="card-glass"
          style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af' }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid rgba(59, 130, 246,0.1)',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <span>Carregando detalhes da campanha...</span>
        </div>
      </AppLayout>
    );
  }

  if (!campaign) {
    return (
      <AppLayout title="Erro">
        <div
          className="card-glass"
          style={{ padding: '3rem', textAlign: 'center' }}
        >
          <AlertCircle
            size={48}
            style={{ color: '#ef4444', marginBottom: '1rem' }}
          />
          <h3>Campanha não encontrada!</h3>
          <Link
            href="/campaigns"
            className="btn btn-secondary"
            style={{ marginTop: '1.5rem', display: 'inline-flex' }}
          >
            <ArrowLeft size={16} /> Voltar para Campanhas
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title={`Campanha: ${campaign.name}`}>
      <CampaignDetailHeader
        campaign={campaign}
        isActionLoading={isActionLoading}
        onAction={handleCampaignAction}
        onRefresh={() => fetchDetails(false)}
      />

      <CampaignVariantStatsCard variantStats={variantStats} />
      <CampaignRecipientsAndPreview campaign={campaign} />

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </AppLayout>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Filter } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import {
  CreateSegmentModal,
  type SegmentEngagementLevel,
  type SegmentFunnelPreset,
  type SegmentGroupOption,
} from '@/components/contacts/CreateSegmentModal';
import {
  SegmentCardsGrid,
  type SegmentItem,
} from '@/components/contacts/SegmentCardsGrid';

export default function SegmentsPage() {
  const [segments, setSegments] = useState<SegmentItem[]>([]);
  const [groups, setGroups] = useState<SegmentGroupOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddSegment, setShowAddSegment] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [groupId, setGroupId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [excludedTagsInput, setExcludedTagsInput] = useState('');
  const [engagement, setEngagement] = useState<SegmentEngagementLevel>('ALL');
  const [funnelPreset, setFunnelPreset] = useState<SegmentFunnelPreset>('ALL');
  const [excludeActiveSubscribers, setExcludeActiveSubscribers] =
    useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchSegmentsAndGroups = async () => {
    setLoading(true);
    try {
      const segRes = await fetch('/api/contacts/segments');
      if (segRes.ok) {
        const segData = await segRes.json();
        setSegments(segData.segments || []);
      }

      const groupsRes = await fetch('/api/contacts');
      if (groupsRes.ok) {
        const groupsData = await groupsRes.json();
        setGroups(groupsData.groups || []);
      }
    } catch (err) {
      console.error('Erro ao buscar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSegmentsAndGroups();
  }, []);

  const handleOpenModal = () => {
    setName('');
    setDescription('');
    setGroupId('');
    setTagsInput('');
    setExcludedTagsInput('');
    setEngagement('ALL');
    setFunnelPreset('ALL');
    setExcludeActiveSubscribers(true);
    setErrorMsg('');
    setShowAddSegment(true);
  };

  const handleCreateSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('O nome do segmento é obrigatório');
      return;
    }

    const tags = tagsInput
      ? tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];
    const excludedTags = excludedTagsInput
      ? excludedTagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/contacts/segments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          filters: {
            groupId: groupId || null,
            tags,
            excludedTags,
            engagement,
            funnelPreset,
            excludeActiveSubscribers,
            excludeOptOut: excludeActiveSubscribers,
          },
        }),
      });

      if (response.ok) {
        setShowAddSegment(false);
        fetchSegmentsAndGroups();
      } else {
        const data = await response.json();
        setErrorMsg(data.message || 'Erro ao criar segmento.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Erro de conexão.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSegment = async (id: string) => {
    if (!confirm('Deseja realmente excluir este segmento?')) return;

    try {
      const response = await fetch(`/api/contacts/segments?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchSegmentsAndGroups();
      } else {
        const data = await response.json();
        alert(data.message || 'Erro ao excluir segmento.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão.');
    }
  };

  return (
    <AppLayout title="Segmentações Dinâmicas">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <p style={{ color: '#9ca3af', margin: 0, fontSize: '0.9rem' }}>
          Crie filtros avançados e dinâmicos para campanhas segmentadas (tags
          inclusas/exclusas e engajamento).
        </p>
        <button onClick={handleOpenModal} className="btn btn-primary">
          <Plus size={16} />
          Nova Segmentação
        </button>
      </div>

      {loading ? (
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
          <span>Carregando segmentações...</span>
        </div>
      ) : segments.length === 0 ? (
        <div
          className="card-glass"
          style={{ padding: '4rem', textAlign: 'center', color: '#6b7280' }}
        >
          <Filter
            size={48}
            style={{ marginBottom: '1rem', strokeWidth: 1.5 }}
          />
          <p>Nenhuma segmentação dinâmica criada.</p>
          <button
            onClick={handleOpenModal}
            className="btn btn-primary"
            style={{ marginTop: '1rem' }}
          >
            Criar Primeira Segmentação
          </button>
        </div>
      ) : (
        <SegmentCardsGrid
          segments={segments}
          groups={groups}
          onDeleteSegment={handleDeleteSegment}
        />
      )}

      <CreateSegmentModal
        isOpen={showAddSegment}
        onClose={() => setShowAddSegment(false)}
        onSubmit={handleCreateSegment}
        groups={groups}
        name={name}
        onNameChange={setName}
        description={description}
        onDescriptionChange={setDescription}
        groupId={groupId}
        onGroupIdChange={setGroupId}
        tagsInput={tagsInput}
        onTagsInputChange={setTagsInput}
        excludedTagsInput={excludedTagsInput}
        onExcludedTagsInputChange={setExcludedTagsInput}
        engagement={engagement}
        onEngagementChange={setEngagement}
        funnelPreset={funnelPreset}
        onFunnelPresetChange={setFunnelPreset}
        excludeActiveSubscribers={excludeActiveSubscribers}
        onExcludeActiveSubscribersChange={setExcludeActiveSubscribers}
        errorMsg={errorMsg}
        isSubmitting={isSubmitting}
      />

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AppLayout>
  );
}

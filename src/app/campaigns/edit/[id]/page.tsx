'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { EditCampaignScheduleFields } from '@/components/campaigns/EditCampaignScheduleFields';

export default function EditCampaignPage() {
  const params = useParams();
  const router = useRouter();
  const campaignId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [targetType, setTargetType] = useState<'GROUP' | 'SEGMENT'>('GROUP');
  const [groupId, setGroupId] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [delayMin, setDelayMin] = useState(20);
  const [delayMax, setDelayMax] = useState(60);
  const [batchSize, setBatchSize] = useState(0);
  const [batchCooldown, setBatchCooldown] = useState(600);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(20);
  const [allowedDays, setAllowedDays] = useState([1, 2, 3, 4, 5, 6]);
  const [instanceMode, setInstanceMode] = useState('AUTO_MATURE');
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);

  // Options
  const [templates, setTemplates] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [segments, setSegments] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [instances, setInstances] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, [campaignId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [campRes, tplRes, grpRes, segRes, compRes, instRes] =
        await Promise.all([
          fetch(`/api/campaigns/${campaignId}`),
          fetch('/api/templates'),
          fetch('/api/contacts/groups'),
          fetch('/api/contacts/segments'),
          fetch('/api/companies'),
          fetch('/api/whatsapp/instances'),
        ]);

      if (!campRes.ok) throw new Error('Campanha não encontrada');

      const campData = await campRes.json();
      const camp = campData.campaign || campData;
      const tpls = tplRes.ok ? await tplRes.json() : [];
      const grps = grpRes.ok ? await grpRes.json() : [];
      const segs = segRes.ok ? await segRes.json() : [];
      const comps = compRes.ok ? await compRes.json() : [];
      const insts = instRes.ok ? await instRes.json() : [];

      setName(camp.name || '');
      setTemplateId(camp.templateId || '');
      setTargetType(camp.groupId ? 'GROUP' : 'SEGMENT');
      setGroupId(camp.groupId || '');
      setSegmentId(camp.segmentId || '');
      setCompanyId(camp.companyId || '');
      setDelayMin(camp.delayMin || 20);
      setDelayMax(camp.delayMax || 60);
      setBatchSize(camp.batchSize || 0);
      setBatchCooldown(camp.batchCooldown || 600);
      setStartHour(camp.startHour || 8);
      setEndHour(camp.endHour || 20);
      setAllowedDays(camp.allowedDays ?? [1, 2, 3, 4, 5, 6]);
      setInstanceMode(camp.instanceMode || 'AUTO_MATURE');
      setSelectedInstances(camp.instanceNames ?? []);

      setTemplates(tpls);
      setGroups(grps);
      setSegments(segs);
      setCompanies(comps);
      setInstances(insts);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !templateId) {
      setError('Nome e template são obrigatórios');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          templateId,
          groupId: targetType === 'GROUP' ? groupId : null,
          segmentId: targetType === 'SEGMENT' ? segmentId : null,
          companyId,
          delayMin,
          delayMax,
          batchSize,
          batchCooldown,
          startHour,
          endHour,
          allowedDays,
          instanceMode,
          instanceNames: instanceMode === 'SPECIFIC' ? selectedInstances : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Erro ao salvar');
      }

      router.push('/campaigns');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Editar Campanha">
        <div
          className="card-glass"
          style={{ padding: '4rem', textAlign: 'center' }}
        >
          Carregando...
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Editar Campanha">
      <div className="page-header">
        <div>
          <Link
            href="/campaigns"
            className="btn btn-secondary"
            style={{ marginBottom: '1rem' }}
          >
            <ArrowLeft size={16} /> Voltar
          </Link>
          <h1 className="page-title">Editar Campanha</h1>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '1rem',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid #ef4444',
            borderRadius: '8px',
            color: '#ef4444',
            marginBottom: '1.5rem',
          }}
        >
          {error}
        </div>
      )}

      <div className="card-glass" style={{ padding: '2rem' }}>
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
        >
          {/* Nome */}
          <div>
            <label className="form-label">Nome da Campanha *</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Promoção Black Friday"
            />
          </div>

          {/* Template */}
          <div>
            <label className="form-label">Template *</label>
            <select
              className="form-control"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              <option value="">Selecione um template</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Target */}
          <div>
            <label className="form-label">Enviar para</label>
            <div
              style={{ display: 'flex', gap: '1rem', marginBottom: '0.5rem' }}
            >
              <label
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <input
                  type="radio"
                  checked={targetType === 'GROUP'}
                  onChange={() => setTargetType('GROUP')}
                />
                Grupo
              </label>
              <label
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <input
                  type="radio"
                  checked={targetType === 'SEGMENT'}
                  onChange={() => setTargetType('SEGMENT')}
                />
                Segmento
              </label>
            </div>
            {targetType === 'GROUP' ? (
              <select
                className="form-control"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
              >
                <option value="">Selecione um grupo</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            ) : (
              <select
                className="form-control"
                value={segmentId}
                onChange={(e) => setSegmentId(e.target.value)}
              >
                <option value="">Selecione um segmento</option>
                {segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <EditCampaignScheduleFields
            delayMin={delayMin}
            onDelayMinChange={setDelayMin}
            delayMax={delayMax}
            onDelayMaxChange={setDelayMax}
            startHour={startHour}
            onStartHourChange={setStartHour}
            endHour={endHour}
            onEndHourChange={setEndHour}
            allowedDays={allowedDays}
            onAllowedDaysChange={setAllowedDays}
            batchSize={batchSize}
            onBatchSizeChange={setBatchSize}
            batchCooldown={batchCooldown}
            onBatchCooldownChange={setBatchCooldown}
            instanceMode={instanceMode}
            onInstanceModeChange={setInstanceMode}
            selectedInstances={selectedInstances}
            onSelectedInstancesChange={setSelectedInstances}
            instances={instances}
            companyId={companyId}
            onCompanyIdChange={setCompanyId}
            companies={companies}
          />

          {/* Botões */}
          <div
            style={{
              display: 'flex',
              gap: '1rem',
              paddingTop: '1rem',
              borderTop: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <button
              onClick={handleSave}
              disabled={saving}
              className="btn btn-primary"
              style={{ flex: 1 }}
            >
              <Save size={16} />
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
            <Link href="/campaigns" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

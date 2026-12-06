'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';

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
      const [campRes, tplRes, grpRes, segRes, compRes, instRes] = await Promise.all([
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
        <div className="card-glass" style={{ padding: '4rem', textAlign: 'center' }}>
          Carregando...
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Editar Campanha">
      <div className="page-header">
        <div>
          <Link href="/campaigns" className="btn btn-secondary" style={{ marginBottom: '1rem' }}>
            <ArrowLeft size={16} /> Voltar
          </Link>
          <h1 className="page-title">Editar Campanha</h1>
        </div>
      </div>

      {error && (
        <div style={{ padding: '1rem', background: 'rgba(239,68,68,0.1)', border: '1px solid #ef4444', borderRadius: '8px', color: '#ef4444', marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}

      <div className="card-glass" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Nome */}
          <div>
            <label className="form-label">Nome da Campanha *</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ex: Promoção Black Friday"
            />
          </div>

          {/* Template */}
          <div>
            <label className="form-label">Template *</label>
            <select className="form-control" value={templateId} onChange={e => setTemplateId(e.target.value)}>
              <option value="">Selecione um template</option>
              {templates.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          {/* Target */}
          <div>
            <label className="form-label">Enviar para</label>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="radio" checked={targetType === 'GROUP'} onChange={() => setTargetType('GROUP')} />
                Grupo
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="radio" checked={targetType === 'SEGMENT'} onChange={() => setTargetType('SEGMENT')} />
                Segmento
              </label>
            </div>
            {targetType === 'GROUP' ? (
              <select className="form-control" value={groupId} onChange={e => setGroupId(e.target.value)}>
                <option value="">Selecione um grupo</option>
                {groups.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            ) : (
              <select className="form-control" value={segmentId} onChange={e => setSegmentId(e.target.value)}>
                <option value="">Selecione um segmento</option>
                {segments.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
          </div>

          {/* Delays */}
          <div>
            <label className="form-label">Intervalo entre mensagens (segundos)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Mínimo</label>
                <input type="number" className="form-input" value={delayMin} onChange={e => setDelayMin(Number(e.target.value))} min={5} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Máximo</label>
                <input type="number" className="form-input" value={delayMax} onChange={e => setDelayMax(Number(e.target.value))} min={5} />
              </div>
            </div>
          </div>

          {/* Horários */}
          <div>
            <label className="form-label">Horário de envio</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Início</label>
                <input type="number" className="form-input" value={startHour} onChange={e => setStartHour(Number(e.target.value))} min={0} max={23} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Fim</label>
                <input type="number" className="form-input" value={endHour} onChange={e => setEndHour(Number(e.target.value))} min={0} max={23} />
              </div>
            </div>
          </div>

          {/* Dias da semana */}
          <div>
            <label className="form-label">Dias permitidos</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day, idx) => {
                const isChecked = Array.isArray(allowedDays) && allowedDays.includes(idx);
                return (
                  <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', background: isChecked ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {
                        if (!Array.isArray(allowedDays)) {
                          setAllowedDays([idx]);
                          return;
                        }
                        if (allowedDays.includes(idx)) {
                          setAllowedDays(allowedDays.filter(d => d !== idx));
                        } else {
                          setAllowedDays([...allowedDays, idx].sort());
                        }
                      }}
                    />
                    {day}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Lotes */}
          <div>
            <label className="form-label">Envio em lotes (opcional)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Tamanho do lote (0 = desabilitado)</label>
                <input type="number" className="form-input" value={batchSize} onChange={e => setBatchSize(Number(e.target.value))} min={0} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Pausa entre lotes (segundos)</label>
                <input type="number" className="form-input" value={batchCooldown} onChange={e => setBatchCooldown(Number(e.target.value))} min={60} />
              </div>
            </div>
          </div>

          {/* Modo de instância */}
          <div>
            <label className="form-label">Chips utilizados</label>
            <select className="form-control" value={instanceMode} onChange={e => setInstanceMode(e.target.value)}>
              <option value="AUTO_MATURE">Automático (apenas chips maduros)</option>
              <option value="AUTO_ALL">Automático (todos disponíveis)</option>
              <option value="SPECIFIC">Específicos</option>
            </select>
            {instanceMode === 'SPECIFIC' && (
              <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {instances.filter(i => i.status === 'CONNECTED').map(inst => (
                  <label key={inst.name} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={selectedInstances.includes(inst.name)}
                      onChange={() => {
                        if (selectedInstances.includes(inst.name)) {
                          setSelectedInstances(selectedInstances.filter(n => n !== inst.name));
                        } else {
                          setSelectedInstances([...selectedInstances, inst.name]);
                        }
                      }}
                    />
                    {inst.name}
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Empresa */}
          {companies.length > 0 && (
            <div>
              <label className="form-label">Empresa / Agente IA (opcional)</label>
              <select className="form-control" value={companyId} onChange={e => setCompanyId(e.target.value)}>
                <option value="">Padrão do sistema</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Botões */}
          <div style={{ display: 'flex', gap: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <button onClick={handleSave} disabled={saving} className="btn btn-primary" style={{ flex: 1 }}>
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

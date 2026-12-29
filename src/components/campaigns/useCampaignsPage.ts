import { useState, useEffect, useCallback } from 'react';
import {
  createCampaignRequest,
  deleteCampaignRequest,
  fetchCampaignFormOptions,
  postCampaignActionRequest,
  validateCreateCampaignInput,
} from './campaigns-api';
import {
  BATCH_PRESETS,
  DELAY_PRESETS,
  computeCampaignRisk,
  estimateCampaignDuration,
  parseSpintax,
  type CampaignCompanyOption,
  type CampaignGroupOption,
  type CampaignInstanceOption,
  type CampaignItem,
  type CampaignSegmentOption,
  type CampaignTemplateOption,
  EMPTY_WEEKEND_HOURS,
  type HourPresetId,
  type WeekendHours,
} from './campaigns-types';

export function useCampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [groups, setGroups] = useState<CampaignGroupOption[]>([]);
  const [templates, setTemplates] = useState<CampaignTemplateOption[]>([]);
  const [segments, setSegments] = useState<CampaignSegmentOption[]>([]);
  const [companies, setCompanies] = useState<CampaignCompanyOption[]>([]);
  const [instances, setInstances] = useState<CampaignInstanceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddCampaign, setShowAddCampaign] = useState(false);

  const [name, setName] = useState('');
  const [targetType, setTargetType] = useState<'GROUP' | 'SEGMENT'>('GROUP');
  const [groupId, setGroupId] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [followUpEnabled, setFollowUpEnabled] = useState(false);
  const [followUpTemplateId, setFollowUpTemplateId] = useState('');
  const [followUpDelayHours, setFollowUpDelayHours] = useState(24);
  const [delayMin, setDelayMin] = useState(300);
  const [delayMax, setDelayMax] = useState(600);
  const [delayPreset, setDelayPreset] = useState<string>('medium');
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(20);
  const [allowedDays, setAllowedDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [weekendHours, setWeekendHours] =
    useState<WeekendHours>(EMPTY_WEEKEND_HOURS);
  const [hourPreset, setHourPreset] = useState<HourPresetId>('expanded');
  const [instanceMode, setInstanceMode] = useState<'AUTO_MATURE' | 'SPECIFIC'>(
    'AUTO_MATURE'
  );
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [batchSize, setBatchSize] = useState(0);
  const [batchCooldown, setBatchCooldown] = useState(600);
  const [batchPresetIdx, setBatchPresetIdx] = useState(0);
  const [previewText, setPreviewText] = useState('');

  const fetchCampaigns = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/campaigns');
      if (r.ok) setCampaigns((await r.json()).campaigns || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async () => {
    try {
      const opts = await fetchCampaignFormOptions();
      if (opts.groups) {
        const gList = opts.groups;
        setGroups(gList);
        setGroupId((prev) =>
          prev && gList.some((g) => g.id === prev) ? prev : gList[0]?.id || ''
        );
      }
      if (opts.templates) {
        const tList = opts.templates;
        setTemplates(tList);
        setTemplateId((prev) =>
          prev && tList.some((t) => t.id === prev) ? prev : tList[0]?.id || ''
        );
      }
      if (opts.segments) {
        const sList = opts.segments;
        setSegments(sList);
        setSegmentId((prev) =>
          prev && sList.some((s) => s.id === prev) ? prev : sList[0]?.id || ''
        );
      }
      if (opts.companies) {
        setCompanies(opts.companies);
        const def =
          opts.companies.find((c) => c.isDefault) || opts.companies[0];
        if (def) setCompanyId((prev) => prev || def.id);
      }
      if (opts.instances) {
        setInstances(opts.instances);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchCampaigns();
    fetchData();
  }, []);

  const regeneratePreview = useCallback(() => {
    const sel = templates.find((t) => t.id === templateId) || templates[0];
    if (!sel) {
      setPreviewText('');
      return;
    }
    const allBodies = [sel.body, ...(sel.bodyVariants || [])].filter(Boolean);
    const chosenBody =
      allBodies[Math.floor(Math.random() * allBodies.length)] || sel.body || '';
    const raw = chosenBody
      .replace(/{{nome}}/g, 'João Silva')
      .replace(/{{link}}/g, 'https://wa.me/grupopromo');
    setPreviewText(parseSpintax(raw));
  }, [templates, templateId]);

  useEffect(() => {
    regeneratePreview();
  }, [templateId, templates, regeneratePreview]);

  const { risk, riskColor, riskLabel } = computeCampaignRisk(
    delayMin,
    delayMax,
    batchSize
  );

  const handleOpenModal = () => {
    setName('');
    setTargetType('GROUP');
    if (groups[0]) setGroupId(groups[0].id);
    if (segments[0]) setSegmentId(segments[0].id);
    if (templates[0]) setTemplateId(templates[0].id);
    setFollowUpEnabled(false);
    setFollowUpTemplateId(templates[1]?.id || templates[0]?.id || '');
    setFollowUpDelayHours(24);
    const defComp = companies.find((c) => c.isDefault) || companies[0];
    if (defComp) setCompanyId(defComp.id);
    setDelayMin(20);
    setDelayMax(60);
    setDelayPreset('medium');
    setBatchSize(0);
    setBatchCooldown(600);
    setBatchPresetIdx(0);
    setStartHour(8);
    setEndHour(20);
    setAllowedDays([1, 2, 3, 4, 5, 6]);
    setWeekendHours(EMPTY_WEEKEND_HOURS);
    setHourPreset('expanded');
    setInstanceMode('AUTO_MATURE');
    setSelectedInstances([]);
    setIsScheduled(false);
    setScheduledAt('');
    setErrorMsg('');
    setShowAddCampaign(true);
    fetchData();
  };

  const handlePresetChange = (p: (typeof DELAY_PRESETS)[0]) => {
    setDelayPreset(p.id);
    if (p.id !== 'custom') {
      setDelayMin(p.min);
      setDelayMax(p.max);
    }
  };

  const handleBatchPreset = (i: number) => {
    setBatchPresetIdx(i);
    setBatchSize(BATCH_PRESETS[i].size);
    setBatchCooldown(BATCH_PRESETS[i].cooldown);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const payload = {
      name,
      targetType,
      groupId,
      segmentId,
      companyId,
      templateId,
      delayMin,
      delayMax,
      batchSize,
      batchCooldown,
      startHour,
      endHour,
      allowedDays,
      weekendHours,
      instanceMode,
      selectedInstances,
      isScheduled,
      scheduledAt,
      followUpEnabled,
      followUpTemplateId,
      followUpDelayHours,
    };
    const validationError = validateCreateCampaignInput(payload);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await createCampaignRequest(payload);
      setShowAddCampaign(false);
      fetchCampaigns();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = async (
    id: string,
    action: 'START' | 'PAUSE' | 'CANCEL'
  ) => {
    try {
      await postCampaignActionRequest(id, action);
      fetchCampaigns();
    } catch {
      alert('Erro de conexão.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir esta campanha?')) return;
    try {
      await deleteCampaignRequest(id);
      fetchCampaigns();
    } catch {
      /**/
    }
  };

  const selectedTemplate =
    templates.find((t) => t.id === templateId) || templates[0];
  const contactsCount =
    targetType === 'GROUP'
      ? groups.find((g) => g.id === groupId)?._count?.contacts || 0
      : 0;
  const est = estimateCampaignDuration(
    contactsCount,
    delayMin,
    delayMax,
    batchSize,
    batchCooldown
  );

  return {
    campaigns,
    groups,
    templates,
    segments,
    companies,
    instances,
    loading,
    isSubmitting,
    showAddCampaign,
    setShowAddCampaign,
    name,
    setName,
    targetType,
    setTargetType,
    groupId,
    setGroupId,
    segmentId,
    setSegmentId,
    companyId,
    setCompanyId,
    templateId,
    setTemplateId,
    followUpEnabled,
    setFollowUpEnabled,
    followUpTemplateId,
    setFollowUpTemplateId,
    followUpDelayHours,
    setFollowUpDelayHours,
    delayMin,
    setDelayMin,
    delayMax,
    setDelayMax,
    delayPreset,
    setDelayPreset,
    startHour,
    setStartHour,
    endHour,
    setEndHour,
    allowedDays,
    setAllowedDays,
    weekendHours,
    setWeekendHours,
    hourPreset,
    setHourPreset,
    instanceMode,
    setInstanceMode,
    selectedInstances,
    setSelectedInstances,
    errorMsg,
    isScheduled,
    setIsScheduled,
    scheduledAt,
    setScheduledAt,
    batchSize,
    batchPresetIdx,
    previewText,
    risk,
    riskColor,
    riskLabel,
    selectedTemplate,
    contactsCount,
    est,
    regeneratePreview,
    handleOpenModal,
    handlePresetChange,
    handleBatchPreset,
    handleCreate,
    handleAction,
    handleDelete,
  };
}

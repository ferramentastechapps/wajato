'use client';

import React, { useEffect, useRef, useState } from 'react';
import { logger } from '@/lib/logger';
import {
  createCrmStage,
  deleteCrmStage,
  moveContactBetweenStages,
  persistStageMove,
  postCrmContactAction,
  syncCrmPipelineRequest,
  toLogError,
} from './crm-helpers';
import type { Contact, PipelineMetrics, Stage } from './crm-types';

export interface SaveLeadPayload {
  contactId: string;
  name: string;
  phone: string;
  value: number;
  tags: string[];
  notes: string;
  stageId: string | null;
}

export interface QuickAddLeadPayload {
  name: string | null;
  phone: string;
  value: number;
  tags: string[];
  notes: string | null;
  stageId: string | null;
}

function setIfChanged<T>(
  setter: React.Dispatch<React.SetStateAction<T>>,
  next: T
) {
  setter((prev) =>
    JSON.stringify(prev) !== JSON.stringify(next) ? next : prev
  );
}

export function useCrmData() {
  const [stages, setStages] = useState<Stage[]>([]);
  const [unassigned, setUnassigned] = useState<Contact[]>([]);
  const [metrics, setMetrics] = useState<PipelineMetrics>({
    totalLeads: 0,
    totalPipelineValue: 0,
    totalWonValue: 0,
    wonCount: 0,
    unassignedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [draggedContactId, setDraggedContactId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const isDraggingRef = useRef(false);

  const fetchCrmData = async (options?: { background?: boolean }) => {
    if (options?.background && isDraggingRef.current) return;
    try {
      const response = await fetch('/api/crm/stages');
      if (!response.ok) return;
      const data = await response.json();
      const nextStages: Stage[] = data.stages || [];
      const nextUnassigned: Contact[] = data.unassignedContacts || [];
      if (options?.background) {
        setIfChanged(setStages, nextStages);
        setIfChanged(setUnassigned, nextUnassigned);
        if (data.metrics) setIfChanged(setMetrics, data.metrics);
      } else {
        setStages(nextStages);
        setUnassigned(nextUnassigned);
        if (data.metrics) setMetrics(data.metrics);
      }
    } catch (err) {
      logger.error('Erro ao buscar dados do CRM:', toLogError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCrmData();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden) fetchCrmData({ background: true });
    }, 30000);
    const handleVisibility = () => {
      if (!document.hidden) fetchCrmData({ background: true });
    };
    const handleFocus = () => fetchCrmData({ background: true });
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const handleDragStart = (e: React.DragEvent, contactId: string) => {
    isDraggingRef.current = true;
    setDraggedContactId(contactId);
    e.dataTransfer.setData('text/plain', contactId);
  };

  const handleDragEnd = () => {
    isDraggingRef.current = false;
    setDraggedContactId(null);
    setDragOverStageId(null);
  };

  const handleDragOver = (e: React.DragEvent, stageId: string | null) => {
    e.preventDefault();
    if (dragOverStageId !== stageId) setDragOverStageId(stageId);
  };

  const handleDragLeave = () => {
    setDragOverStageId(null);
  };

  const handleDrop = async (
    e: React.DragEvent,
    targetStageId: string | null
  ) => {
    e.preventDefault();
    isDraggingRef.current = false;
    setDragOverStageId(null);
    const contactId = e.dataTransfer.getData('text/plain') || draggedContactId;
    if (!contactId) return;

    const moved = moveContactBetweenStages({
      stages,
      unassigned,
      contactId,
      targetStageId,
    });
    if (!moved) return;

    setStages(moved.updatedStages);
    setUnassigned(moved.updatedUnassigned);
    setDraggedContactId(null);
    await persistStageMove({
      contactId,
      targetStageId,
      onSettled: fetchCrmData,
    });
  };

  const saveLeadDetails = (payload: SaveLeadPayload) =>
    postCrmContactAction({
      body: { action: 'UPDATE_CONTACT', ...payload },
      fallbackError: 'Erro ao atualizar lead.',
      connectionError: 'Erro de conexão ao salvar lead.',
      onSuccess: fetchCrmData,
    });

  const quickAddLead = (payload: QuickAddLeadPayload) =>
    postCrmContactAction({
      body: { action: 'QUICK_ADD_LEAD', ...payload },
      fallbackError: 'Erro ao criar lead.',
      connectionError: 'Erro de conexão ao criar lead.',
      onSuccess: fetchCrmData,
    });

  const addStage = (name: string, color: string, order: number) =>
    createCrmStage({ name, color, order, onSuccess: fetchCrmData });

  const deleteStage = (id: string) => deleteCrmStage(id, fetchCrmData);

  const moveLeadToStage = async (
    contactId: string,
    targetStageId: string | null
  ) => {
    const moved = moveContactBetweenStages({
      stages,
      unassigned,
      contactId,
      targetStageId,
    });
    if (moved) {
      setStages(moved.updatedStages);
      setUnassigned(moved.updatedUnassigned);
    }
    await persistStageMove({
      contactId,
      targetStageId,
      onSettled: fetchCrmData,
    });
  };

  const syncPipeline = async (options?: {
    mode?: 'unassigned' | 'advance' | 'full';
    forceUpgrade?: boolean;
  }) => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await syncCrmPipelineRequest(options || {});
      if (res.ok) {
        await fetchCrmData();
        const updated = res.stats?.updated ?? 0;
        const checked = res.stats?.checked ?? 0;
        setSyncMessage(
          updated > 0
            ? `${updated} de ${checked} leads organizados nas fases do funil.`
            : `Funil atualizado (${checked} leads verificados).`
        );
      } else {
        setSyncMessage(res.message || 'Falha ao sincronizar.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  return {
    stages,
    unassigned,
    metrics,
    loading,
    isSyncing,
    syncMessage,
    clearSyncMessage: () => setSyncMessage(null),
    dragOverStageId,
    refreshCrm: () => fetchCrmData(),
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    moveLeadToStage,
    saveLeadDetails,
    quickAddLead,
    addStage,
    deleteStage,
    syncPipeline,
  };
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  const [draggedContactId, setDraggedContactId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const isDraggingRef = useRef(false);

  const fetchCrmData = async (options?: { background?: boolean }) => {
    if (options?.background && isDraggingRef.current) return;
    try {
      const response = await fetch('/api/crm/stages');
      if (response.ok) {
        const data = await response.json();
        const nextStages: Stage[] = data.stages || [];
        const nextUnassigned: Contact[] = data.unassignedContacts || [];
        if (options?.background) {
          setStages((prev) =>
            JSON.stringify(prev) !== JSON.stringify(nextStages)
              ? nextStages
              : prev
          );
          setUnassigned((prev) =>
            JSON.stringify(prev) !== JSON.stringify(nextUnassigned)
              ? nextUnassigned
              : prev
          );
          if (data.metrics) {
            setMetrics((prev) =>
              JSON.stringify(prev) !== JSON.stringify(data.metrics)
                ? data.metrics
                : prev
            );
          }
        } else {
          setStages(nextStages);
          setUnassigned(nextUnassigned);
          if (data.metrics) setMetrics(data.metrics);
        }
      }
    } catch (err) {
      console.error('Erro ao buscar dados do CRM:', err);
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

    let movedContact: Contact | undefined;
    const updatedStages = stages.map((stage) => {
      const found = stage.contacts.find((c) => c.id === contactId);
      if (found) {
        movedContact = found;
        return {
          ...stage,
          contacts: stage.contacts.filter((c) => c.id !== contactId),
        };
      }
      return stage;
    });

    let updatedUnassigned = unassigned;
    if (!movedContact) {
      movedContact = unassigned.find((c) => c.id === contactId);
      if (movedContact) {
        updatedUnassigned = unassigned.filter((c) => c.id !== contactId);
      }
    }
    if (!movedContact) return;

    if (targetStageId === null) {
      updatedUnassigned = [movedContact, ...updatedUnassigned];
    } else {
      updatedStages.forEach((stage) => {
        if (stage.id === targetStageId) {
          stage.contacts = [movedContact!, ...stage.contacts];
        }
      });
    }

    setStages(updatedStages);
    setUnassigned(updatedUnassigned);
    setDraggedContactId(null);

    try {
      await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MOVE',
          contactId,
          stageId: targetStageId,
        }),
      });
      fetchCrmData();
    } catch (err) {
      console.error('Erro ao salvar movimentação:', err);
      fetchCrmData();
    }
  };

  const saveLeadDetails = async (payload: SaveLeadPayload) => {
    try {
      const response = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_CONTACT', ...payload }),
      });
      if (response.ok) {
        fetchCrmData();
        return true;
      }
      const data = await response.json();
      alert(data.message || 'Erro ao atualizar lead.');
      return false;
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao salvar lead.');
      return false;
    }
  };

  const quickAddLead = async (payload: QuickAddLeadPayload) => {
    try {
      const response = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'QUICK_ADD_LEAD', ...payload }),
      });
      if (response.ok) {
        fetchCrmData();
        return true;
      }
      const data = await response.json();
      alert(data.message || 'Erro ao criar lead.');
      return false;
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao criar lead.');
      return false;
    }
  };

  const addStage = async (name: string, color: string, order: number) => {
    try {
      const response = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, order }),
      });
      if (response.ok) {
        fetchCrmData();
        return true;
      }
    } catch (err) {
      console.error(err);
    }
    return false;
  };

  const deleteStage = async (id: string) => {
    if (
      !confirm(
        'Excluir este estágio? Os contatos contidos nele voltarão para "Inbox / Sem Estágio".'
      )
    ) {
      return;
    }
    try {
      const response = await fetch(`/api/crm/stages?id=${id}`, {
        method: 'DELETE',
      });
      if (response.ok) fetchCrmData();
    } catch (err) {
      console.error(err);
    }
  };

  return {
    stages,
    unassigned,
    metrics,
    loading,
    dragOverStageId,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    saveLeadDetails,
    quickAddLead,
    addStage,
    deleteStage,
  };
}

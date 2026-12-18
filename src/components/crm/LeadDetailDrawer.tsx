'use client';

import React, { useState } from 'react';
import { MessageSquare, Save, X } from 'lucide-react';
import {
  formatPhone,
  getAvatarBg,
  getInitials,
  type Contact,
  type Stage,
} from './crm-types';
import type { SaveLeadPayload } from './useCrmData';
import { LeadDetailFormFields } from './LeadDetailFormFields';
import { LeadFunnelHistoryCard } from './LeadFunnelHistoryCard';

function LeadDrawerHeader({
  lead,
  onClose,
  onOpenChat,
}: {
  lead: Contact;
  onClose: () => void;
  onOpenChat: (phone: string) => void;
}) {
  return (
    <>
      <div
        style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(255,255,255,0.015)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              backgroundColor: getAvatarBg(lead.name || lead.phone),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              color: 'white',
              fontSize: '1rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
            }}
          >
            {getInitials(lead.name)}
          </div>
          <div>
            <h3
              style={{
                fontSize: '1.05rem',
                fontWeight: 600,
                color: 'white',
                margin: 0,
              }}
            >
              {lead.name || 'Lead Sem Nome'}
            </h3>
            <div
              style={{
                fontSize: '0.8rem',
                color: '#9ca3af',
                fontFamily: 'monospace',
              }}
            >
              {formatPhone(lead.phone)}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#9ca3af',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          <X size={20} />
        </button>
      </div>

      <div
        style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        <button
          type="button"
          onClick={() => onOpenChat(lead.phone)}
          style={{
            width: '100%',
            padding: '0.7rem',
            borderRadius: 10,
            backgroundColor: '#3b82f6',
            color: '#0f172a',
            fontWeight: 700,
            fontSize: '0.9rem',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            boxShadow: '0 4px 12px rgba(59, 130, 246,0.3)',
          }}
        >
          <MessageSquare size={18} />
          Conversar no WhatsApp
        </button>
      </div>
    </>
  );
}

export function LeadDetailDrawer({
  lead,
  initialStageId,
  stages,
  onClose,
  onSave,
  onOpenChat,
}: {
  lead: Contact;
  initialStageId: string | null;
  stages: Stage[];
  onClose: () => void;
  onSave: (payload: SaveLeadPayload) => Promise<boolean>;
  onOpenChat: (phone: string) => void;
}) {
  const [stageId, setStageId] = useState<string | null>(initialStageId);
  const [editName, setEditName] = useState(lead.name || '');
  const [editPhone, setEditPhone] = useState(lead.phone);
  const [editValue, setEditValue] = useState<number | ''>(lead.value ?? '');
  const [editTags, setEditTags] = useState<string[]>(lead.tags || []);
  const [editNotes, setEditNotes] = useState(lead.notes || '');
  const [isSavingLead, setIsSavingLead] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingLead(true);
    try {
      const ok = await onSave({
        contactId: lead.id,
        name: editName,
        phone: editPhone,
        value: editValue === '' ? 0 : Number(editValue),
        tags: editTags,
        notes: editNotes,
        stageId,
      });
      if (ok) onClose();
    } finally {
      setIsSavingLead(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        zIndex: 999,
        display: 'flex',
        justifyContent: 'flex-end',
        backdropFilter: 'blur(3px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '420px',
          maxWidth: '90vw',
          height: '100%',
          backgroundColor: '#1C1E21',
          borderLeft: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <LeadDrawerHeader
          lead={lead}
          onClose={onClose}
          onOpenChat={onOpenChat}
        />
        <LeadFunnelHistoryCard lead={lead} />

        <form
          onSubmit={handleSubmit}
          className="custom-scrollbar"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
          }}
        >
          <LeadDetailFormFields
            stages={stages}
            stageId={stageId}
            onStageChange={setStageId}
            editValue={editValue}
            onValueChange={setEditValue}
            editName={editName}
            onNameChange={setEditName}
            editPhone={editPhone}
            onPhoneChange={setEditPhone}
            editTags={editTags}
            onTagsChange={setEditTags}
            editNotes={editNotes}
            onNotesChange={setEditNotes}
          />

          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              marginTop: '1rem',
              paddingTop: '1rem',
              borderTop: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <button
              type="submit"
              disabled={isSavingLead}
              className="btn btn-primary"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Save size={16} />
              {isSavingLead ? 'Salvando...' : 'Salvar Alterações'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

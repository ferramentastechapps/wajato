'use client';

import { useEffect, useState } from 'react';
import {
  playPing,
  type Chat,
  type CrmStage,
  type GroupMember,
  type Message,
  type QuickTemplate,
  type WhatsAppInstance,
} from './chat-types';

export function useChatData(
  selChat: Chat | null,
  showInfo: boolean,
  openChat: (chat: Chat) => void
) {
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [selInstance, setSelInstance] = useState('');
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingInstances, setLoadingInstances] = useState(true);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [crmStages, setCrmStages] = useState<CrmStage[]>([]);
  const [templates, setTemplates] = useState<QuickTemplate[]>([]);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setLoadingInstances(true);
        const r = await fetch('/api/whatsapp/instances');
        if (r.ok) {
          const d = await r.json();
          const conn = d.filter(
            (i: WhatsAppInstance) => i.status === 'CONNECTED'
          );
          setInstances(conn);
          if (conn.length > 1) setSelInstance('all');
          else if (conn.length === 1) setSelInstance(conn[0].name);
        }
      } catch {
      } finally {
        setLoadingInstances(false);
      }
    })();
  }, []);

  useEffect(() => {
    async function loadCrmAndTemplates() {
      try {
        const [stRes, tplRes] = await Promise.all([
          fetch('/api/crm/stages'),
          fetch('/api/templates'),
        ]);
        if (stRes.ok) {
          const stData = await stRes.json();
          setCrmStages(stData.stages || []);
        }
        if (tplRes.ok) {
          const tplData = await tplRes.json();
          setTemplates(tplData.templates || []);
        }
      } catch (err) {
        console.error('Erro ao buscar estágios/templates:', err);
      }
    }
    loadCrmAndTemplates();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetPhone = params.get('phone');
    if (!targetPhone) return;
    const cleanTarget = targetPhone.replace(/\D/g, '');
    if (!cleanTarget) return;

    const found = chats.find((c) => {
      const p = (c.phoneNumber || c.id || '').replace(/\D/g, '');
      return (
        p === cleanTarget || p.endsWith(cleanTarget) || cleanTarget.endsWith(p)
      );
    });
    if (found) {
      if (!selChat || selChat.id !== found.id) openChat(found);
    } else if (!selChat) {
      openChat({
        id: `${cleanTarget}@s.whatsapp.net`,
        phoneNumber: cleanTarget,
        name: `+${cleanTarget}`,
        unreadCount: 0,
      });
    }
  }, [chats]);

  useEffect(() => {
    if (!selInstance) return;
    async function load(initial = false) {
      try {
        if (initial) setLoadingChats(true);
        const r = await fetch(`/api/chat/chats?instanceName=${selInstance}`);
        if (r.ok) {
          const d = await r.json();
          setChats((prev) =>
            JSON.stringify(prev) !== JSON.stringify(d) ? d : prev
          );
        }
      } catch {
      } finally {
        if (initial) setLoadingChats(false);
      }
    }
    load(true);
    const iv = setInterval(() => load(), 7000);
    return () => clearInterval(iv);
  }, [selInstance]);

  useEffect(() => {
    if (!selChat) return;
    const jid = selChat.id;
    const instName = selChat.instanceName || selInstance || 'all';
    async function load(initial = false) {
      try {
        if (initial) setLoadingMsgs(true);
        const r = await fetch(
          `/api/chat/messages?instanceName=${instName}&remoteJid=${jid}`
        );
        if (r.ok) {
          const d = await r.json();
          const sorted = Array.isArray(d) ? d.reverse() : [];
          setMessages((prev) => {
            const changed =
              prev.length !== sorted.length ||
              (sorted.length > 0 &&
                prev.length > 0 &&
                prev[prev.length - 1].key.id !==
                  sorted[sorted.length - 1].key.id);
            if (changed) {
              if (!initial && sorted.length > prev.length) {
                const newOnes = sorted.slice(prev.length);
                if (newOnes.some((m: Message) => !m.key.fromMe)) playPing();
              }
              return sorted;
            }
            return prev;
          });
        }
      } catch {
      } finally {
        if (initial) setLoadingMsgs(false);
      }
    }
    load(true);
    const iv = setInterval(() => load(), 4000);
    return () => clearInterval(iv);
  }, [selInstance, selChat]);

  useEffect(() => {
    if (!showInfo || !selChat || !selChat.id.endsWith('@g.us')) return;
    const instName = selChat.instanceName || selInstance || 'all';
    (async () => {
      try {
        setLoadingMembers(true);
        setGroupMembers([]);
        const response = await fetch(
          `/api/chat/groups/participants?instanceName=${instName}&groupJid=${selChat.id}`
        );
        if (response.ok) {
          const data = await response.json();
          setGroupMembers(data.participants || []);
        }
      } catch (err) {
        console.error('Erro ao buscar membros do grupo:', err);
      } finally {
        setLoadingMembers(false);
      }
    })();
  }, [showInfo, selChat]);

  useEffect(() => {
    const total = chats.reduce((s, c) => s + (c.unreadCount || 0), 0);
    document.title =
      total > 0 ? `(${total}) WaJato — Conversas` : 'WaJato — Conversas';
    return () => {
      document.title = 'WaJato';
    };
  }, [chats]);

  return {
    instances,
    selInstance,
    setSelInstance,
    chats,
    setChats,
    messages,
    setMessages,
    loadingInstances,
    loadingChats,
    loadingMsgs,
    crmStages,
    templates,
    groupMembers,
    loadingMembers,
  };
}

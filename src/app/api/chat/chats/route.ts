import { NextResponse } from 'next/server';
import { evolutionApi } from '@/lib/evolution';
import { prisma } from '@/lib/prisma';
import { lidResolver } from '@/lib/lid-resolver';
import { getLocalChatSummaries } from '@/lib/chat-store';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName');

    if (!instanceName) {
      return NextResponse.json({ error: 'Parâmetro instanceName é obrigatório' }, { status: 400 });
    }

    let chats: any[] = [];
    let scopeNames: string[] = [];
    if (instanceName === 'all') {
      const dbInsts = await prisma.whatsAppInstance.findMany({
        where: { status: 'CONNECTED' },
        select: { name: true }
      });
      const names = dbInsts.map(i => i.name);
      scopeNames = names;
      if (names.length === 0) {
        return NextResponse.json([]);
      }
      
      const chatsPromises = names.map(async (name) => {
        try {
          const list = await evolutionApi.findChats(name);
          return list.map((c: any) => ({ ...c, instanceName: name }));
        } catch (err) {
          console.error(`[Chats Route] Erro ao buscar chats para ${name}:`, err);
          return [];
        }
      });
      
      const results = await Promise.all(chatsPromises);
      chats = results.flat();
    } else {
      scopeNames = [instanceName];
      const list = await evolutionApi.findChats(instanceName);
      chats = list.map((c: any) => ({ ...c, instanceName }));
    }
    
    // Pré-passo: aprender mapeamentos LID <-> telefone a partir do JID
    // alternativo presente nas últimas mensagens, nos DOIS sentidos.
    // (O chat do telefone pode revelar o LID do contato e vice-versa;
    // sem esse aprendizado, o chat @lid não resolve o telefone e a
    // conversa aparece duplicada na lista.)
    for (const chat of chats) {
      try {
        const altJid = chat.lastMessage?.key?.remoteJidAlt || chat.lastMessage?.key?.participantAlt;
        if (!altJid || !chat.remoteJid) continue;
        if (chat.remoteJid.includes('@lid') && altJid.endsWith('@s.whatsapp.net')) {
          lidResolver.addMapping(chat.remoteJid, altJid);
        } else if (chat.remoteJid.endsWith('@s.whatsapp.net') && altJid.includes('@lid')) {
          lidResolver.addMapping(altJid, chat.remoteJid);
        }
      } catch {}
    }

    const mappedChats = chats.map((chat: any) => {
      let lastMessageText = '';
      if (chat.lastMessage) {
        lastMessageText = 
          chat.lastMessage.message?.conversation ||
          chat.lastMessage.message?.extendedTextMessage?.text ||
          chat.lastMessage.message?.imageMessage?.caption ||
          chat.lastMessage.text || '';
      }

      let timestamp = undefined;
      if (chat.lastMessage?.messageTimestamp) {
        timestamp = Number(chat.lastMessage.messageTimestamp);
      } else if (chat.updatedAt) {
        timestamp = Math.floor(new Date(chat.updatedAt).getTime() / 1000);
      }

      let phoneNumber = '';
      let canonicalJid = chat.remoteJid || chat.id;
      if (chat.remoteJid?.endsWith('@s.whatsapp.net')) {
        phoneNumber = chat.remoteJid.split('@')[0];
      } else {
        const altJid = chat.lastMessage?.key?.remoteJidAlt || chat.lastMessage?.key?.participantAlt;
        if (altJid?.endsWith('@s.whatsapp.net')) {
          phoneNumber = altJid.split('@')[0];
          if (chat.remoteJid?.includes('@lid')) {
            lidResolver.addMapping(chat.remoteJid, altJid);
          }
        } else {
          const savedPhone = chat.remoteJid?.includes('@lid') ? lidResolver.getPhone(chat.remoteJid) : null;
          phoneNumber = savedPhone || chat.remoteJid?.split('@')[0] || '';
        }
        // LID com telefone resolvido: a conversa passa a ser identificada
        // pelo JID do telefone, unificando com o chat @s.whatsapp.net
        if (chat.remoteJid?.includes('@lid') && phoneNumber && phoneNumber !== chat.remoteJid.split('@')[0]) {
          canonicalJid = `${phoneNumber}@s.whatsapp.net`;
        }
      }

      const displayName = chat.pushName && !chat.pushName.includes('@')
        ? chat.pushName
        : phoneNumber
          ? `+${phoneNumber}`
          : chat.remoteJid?.split('@')[0] || 'Desconhecido';

      return {
        id: canonicalJid,
        name: displayName,
        unreadCount: chat.unreadCount || 0,
        conversationTimestamp: timestamp,
        lastMessage: lastMessageText,
        phoneNumber: phoneNumber || undefined,
        pushName: chat.pushName || null,
        profilePicUrl: chat.profilePicUrl || null,
        remoteJid: canonicalJid,
        instanceName: chat.instanceName || undefined,
      };
    });

    // Histórico local de conversas (gravado pelo webhook e pelos envios):
    // entra na mesma deduplicação, para a conversa aparecer na lista mesmo
    // quando a Evolution não devolve os chats da instância
    let localMapped: any[] = [];
    try {
      const summaries = await getLocalChatSummaries(scopeNames);
      localMapped = summaries.map((s) => {
        // Resumo gravado sob @lid: resolve o telefone pelo mapeamento
        // aprendido e unifica a conversa no JID do telefone
        const resolvedPhone = s.phone || (s.remoteJid.endsWith('@lid') ? lidResolver.getPhone(s.remoteJid) : null);
        const canonicalJid = resolvedPhone && s.remoteJid.endsWith('@lid')
          ? `${resolvedPhone}@s.whatsapp.net`
          : s.remoteJid;
        return {
          id: canonicalJid,
          name: s.pushName && !s.pushName.includes('@')
            ? s.pushName
            : resolvedPhone
              ? `+${resolvedPhone}`
              : s.remoteJid.split('@')[0],
          unreadCount: 0,
          conversationTimestamp: s.lastTimestamp,
          lastMessage: s.lastBody,
          phoneNumber: resolvedPhone || undefined,
          pushName: s.pushName || null,
          profilePicUrl: null,
          remoteJid: canonicalJid,
          instanceName: s.instanceName,
        };
      });
    } catch (err) {
      console.error('[Chats Route] Erro ao buscar histórico local de conversas:', err);
    }

    // Deduplicar chats por número de telefone para evitar duplicidade de LID e s.whatsapp.net
    const deduplicatedMap = new Map<string, any>();
    for (const chat of [...mappedChats, ...localMapped]) {
      const key = chat.phoneNumber || chat.id;
      if (!deduplicatedMap.has(key)) {
        deduplicatedMap.set(key, chat);
      } else {
        const existing = deduplicatedMap.get(key);
        // Soma as mensagens não lidas de ambos
        existing.unreadCount = (existing.unreadCount || 0) + (chat.unreadCount || 0);

        // Prefere o JID de telefone (@s.whatsapp.net) ao JID de LID (@lid) para o ID final do chat
        const existingIsLid = existing.id.endsWith('@lid');
        const currentIsLid = chat.id.endsWith('@lid');
        if (existingIsLid && !currentIsLid) {
          existing.id = chat.id;
        }

        // Mantém instanceName válido
        if (!existing.instanceName && chat.instanceName) {
          existing.instanceName = chat.instanceName;
        }

        // Mantém a última mensagem com maior timestamp
        const existingTs = existing.conversationTimestamp || 0;
        const currentTs = chat.conversationTimestamp || 0;
        if (currentTs > existingTs) {
          existing.conversationTimestamp = currentTs;
          existing.lastMessage = chat.lastMessage;
        }
      }
    }
    const uniqueMappedChats = Array.from(deduplicatedMap.values());

    // Buscar nomes dos contatos salvos no banco local (CRM) para substituir na exibição
    const phoneNumbers = uniqueMappedChats
      .map((c: any) => c.phoneNumber)
      .filter(Boolean) as string[];

    const normalizedPhones = [
      ...phoneNumbers,
      ...phoneNumbers.map(p => p.startsWith('55') ? p.slice(2) : `55${p}`)
    ];

    const dbContacts = await prisma.contact.findMany({
      where: {
        phone: { in: normalizedPhones },
      },
      select: {
        phone: true,
        name: true,
        tags: true,
        value: true,
        optOut: true,
        chatbotPausedUntil: true,
        stage: { select: { id: true, name: true, color: true } },
      },
    });

    const contactMap = new Map<string, any>();
    for (const c of dbContacts) {
      contactMap.set(c.phone, c);
    }

    // Salvar contatos não cadastrados ou sem nome usando o pushName do WhatsApp
    const contactsToUpsert = [];
    for (const c of uniqueMappedChats) {
      if (c.phoneNumber && c.pushName && !c.pushName.includes('@') && !c.remoteJid?.endsWith('@g.us')) {
        const dbInfo = contactMap.get(c.phoneNumber) || 
                       contactMap.get(c.phoneNumber.startsWith('55') ? c.phoneNumber.slice(2) : `55${c.phoneNumber}`);
        if (!dbInfo?.name) {
          contactsToUpsert.push({
            phone: c.phoneNumber,
            name: c.pushName,
          });
        }
      }
    }

    if (contactsToUpsert.length > 0) {
      await Promise.all(
        contactsToUpsert.map(item => 
          prisma.contact.upsert({
            where: { phone: item.phone },
            update: { name: item.name },
            create: { phone: item.phone, name: item.name },
          }).catch(err => console.error(`[Chats Route] Erro ao cadastrar/atualizar contato ${item.phone}:`, err.message))
        )
      );

      for (const item of contactsToUpsert) {
        const existing = contactMap.get(item.phone) || {};
        contactMap.set(item.phone, { ...existing, phone: item.phone, name: item.name });
      }
    }

    const finalChats = uniqueMappedChats.map((c: any) => {
      let finalName = c.name;
      let crmData: any = null;

      if (c.phoneNumber) {
        const dbInfo = contactMap.get(c.phoneNumber) || 
                       contactMap.get(c.phoneNumber.startsWith('55') ? c.phoneNumber.slice(2) : `55${c.phoneNumber}`);
        if (dbInfo) {
          if (dbInfo.name) finalName = dbInfo.name;
          crmData = {
            stage: dbInfo.stage || null,
            tags: dbInfo.tags || [],
            value: dbInfo.value || 0,
            optOut: dbInfo.optOut || false,
            chatbotPausedUntil: dbInfo.chatbotPausedUntil || null,
          };
        }
      }

      return {
        id: c.id,
        name: finalName,
        unreadCount: c.unreadCount,
        conversationTimestamp: c.conversationTimestamp,
        lastMessage: c.lastMessage,
        phoneNumber: c.phoneNumber,
        profilePicUrl: c.profilePicUrl,
        instanceName: c.instanceName || (instanceName !== 'all' ? instanceName : undefined),
        crm: crmData,
      };
    });

    // Ordenar por data da última conversa decrescente
    finalChats.sort((a: any, b: any) => {
      const tsA = a.conversationTimestamp || 0;
      const tsB = b.conversationTimestamp || 0;
      return tsB - tsA;
    });

    return NextResponse.json(finalChats);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

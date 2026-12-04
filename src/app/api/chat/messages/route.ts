import { NextResponse } from 'next/server';
import { evolutionApi } from '@/lib/evolution';
import { lidResolver } from '@/lib/lid-resolver';
import { prisma } from '@/lib/prisma';
import { getLocalMessages } from '@/lib/chat-store';
import { dedupeChatMessages } from '@/lib/chat-dedupe';

function messageTextOf(m: any): string {
  return m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.text || '';
}

/**
 * Mescla mensagens da Evolution com as do histórico local (ChatMessage),
 * removendo duplicados: pelo id da mensagem e, para registros sem id
 * confiável, por autor + texto + timestamp próximo (eco do envio via API).
 */
function mergeLocalMessages(evolutionMessages: any[], localMessages: any[], limit: number) {
  const evoIds = new Set(evolutionMessages.map((m: any) => m.key?.id).filter(Boolean));

  const extras = localMessages.filter((local: any) => {
    const id = local.key?.id;
    if (id && evoIds.has(id)) return false;

    const localText = messageTextOf(local);
    const localTs = Number(local.messageTimestamp || 0);
    const isDuplicate = evolutionMessages.some((evo: any) => {
      if (!!evo.key?.fromMe !== !!local.key?.fromMe) return false;
      if (messageTextOf(evo) !== localText) return false;
      return Math.abs(Number(evo.messageTimestamp || 0) - localTs) <= 300;
    });
    return !isDuplicate;
  });

  const merged = [...evolutionMessages, ...extras];
  merged.sort((a, b) => Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0));
  // Trava final: nenhuma cópia exata (mesmo id ou autor+texto+timestamp)
  // chega à tela, venha ela do histórico local ou da Evolution.
  return dedupeChatMessages(merged).slice(0, limit);
}

async function fetchUnifiedMessages(instanceName: string, remoteJid: string, limit = 100) {
  const messages = await evolutionApi.findMessages(instanceName, remoteJid, limit);

  let evolutionMessages = messages;

  // Aprende o mapeamento LID <-> telefone a partir do JID alternativo das
  // mensagens: é o que permite unificar o chat @lid com o do telefone na
  // lista de conversas
  try {
    const sample = Array.isArray(messages) ? messages.slice(0, 50) : [];
    for (const m of sample) {
      const altJid = m?.key?.remoteJidAlt || m?.key?.participantAlt;
      if (!altJid) continue;
      if (remoteJid.endsWith('@s.whatsapp.net') && String(altJid).includes('@lid')) {
        lidResolver.addMapping(String(altJid), remoteJid);
      } else if (remoteJid.includes('@lid') && String(altJid).endsWith('@s.whatsapp.net')) {
        lidResolver.addMapping(remoteJid, String(altJid));
      }
    }
  } catch {}

  let otherJid = null;
  if (remoteJid.endsWith('@s.whatsapp.net')) {
    const phone = remoteJid.split('@')[0];
    const lid = lidResolver.getLid(phone);
    if (lid) otherJid = lid;
  } else if (remoteJid.endsWith('@lid')) {
    const phone = lidResolver.getPhone(remoteJid);
    if (phone) otherJid = `${phone}@s.whatsapp.net`;
  }

  if (otherJid) {
    try {
      const otherMessages = await evolutionApi.findMessages(instanceName, otherJid, limit);
      if (Array.isArray(otherMessages) && otherMessages.length > 0) {
        // Mescla e remove duplicados usando a chave da mensagem
        const merged = [...messages, ...otherMessages];
        const unique = new Map<string, any>();
        for (const msg of merged) {
          const id = msg.key?.id;
          if (id) {
            if (!unique.has(id) || (msg.messageTimestamp && !unique.get(id).messageTimestamp)) {
              unique.set(id, msg);
            }
          }
        }

        // Ordena por timestamp decrescente (mais recente primeiro)
        evolutionMessages = Array.from(unique.values()).sort((a, b) => {
          const tsA = Number(a.messageTimestamp || 0);
          const tsB = Number(b.messageTimestamp || 0);
          return tsB - tsA;
        }).slice(0, limit);
      }
    } catch (err) {
      console.error(`[Fetch Unified Messages] Erro ao buscar JID secundário ${otherJid}:`, err);
    }
  }

  // Histórico local (webhook/envios): garante as mensagens da conversa
  // mesmo quando a Evolution não devolve o histórico da instância.
  // Inclui o histórico gravado sob o JID alternativo (telefone × LID):
  // a mesma conversa pode ter mensagens registradas nos dois endereços.
  try {
    const localMessages = await getLocalMessages(instanceName, remoteJid, limit);
    let allLocalMessages = localMessages;
    if (otherJid) {
      const otherLocalMessages = await getLocalMessages(instanceName, otherJid, limit).catch(() => []);
      if (otherLocalMessages.length > 0) {
        allLocalMessages = [...localMessages, ...otherLocalMessages];
      }
    }
    if (allLocalMessages.length > 0) {
      return mergeLocalMessages(evolutionMessages, allLocalMessages, limit);
    }
  } catch (err) {
    console.error(`[Fetch Unified Messages] Erro ao buscar histórico local:`, err);
  }

  return evolutionMessages;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const instanceName = searchParams.get('instanceName');
    const remoteJid = searchParams.get('remoteJid');

    if (!remoteJid) {
      return NextResponse.json({ error: 'Parâmetro remoteJid é obrigatório' }, { status: 400 });
    }

    if (!instanceName || instanceName === 'all') {
      const connectedInsts = await prisma.whatsAppInstance.findMany({
        where: { status: 'CONNECTED' },
        select: { name: true },
      });

      if (connectedInsts.length === 0) {
        return NextResponse.json([]);
      }

      // Busca mensagens em paralelo nas instâncias conectadas
      const results = await Promise.all(
        connectedInsts.map(inst => fetchUnifiedMessages(inst.name, remoteJid, 50).catch(() => []))
      );

      const allMessages = results.flat();
      const unique = new Map<string, any>();
      for (const msg of allMessages) {
        const id = msg.key?.id;
        if (id && !unique.has(id)) {
          unique.set(id, msg);
        }
      }

      const sorted = Array.from(unique.values()).sort((a, b) => {
        const tsA = Number(a.messageTimestamp || 0);
        const tsB = Number(b.messageTimestamp || 0);
        return tsB - tsA;
      });

      return NextResponse.json(sorted.slice(0, 100));
    }

    const messages = await fetchUnifiedMessages(instanceName, remoteJid, 100);
    return NextResponse.json(messages);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

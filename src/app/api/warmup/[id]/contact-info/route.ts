import { NextResponse } from 'next/server';
import { evolutionApi } from '@/lib/evolution';
import { findWarmupCampaignSourceInstance } from '@/lib/repositories/warmup-repository';

type CachedContactInfo = Awaited<
  ReturnType<typeof evolutionApi.fetchContactInfo>
>;

const contactCache = new Map<
  string,
  { data: CachedContactInfo; expiresAt: number }
>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const phone = new URL(req.url).searchParams.get('phone');
    if (!phone) {
      return NextResponse.json(
        { error: 'phone é obrigatório' },
        { status: 400 }
      );
    }

    const campaign = await findWarmupCampaignSourceInstance(id);
    if (!campaign) {
      return NextResponse.json(
        { error: 'Campanha não encontrada' },
        { status: 404 }
      );
    }

    const cacheKey = `${campaign.sourceInstance}:${phone}`;
    const cached = contactCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const info = await evolutionApi.fetchContactInfo(
      campaign.sourceInstance,
      phone
    );
    contactCache.set(cacheKey, {
      data: info,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return NextResponse.json(info);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

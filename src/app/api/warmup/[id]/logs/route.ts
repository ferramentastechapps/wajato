import { NextResponse } from 'next/server';
import { listWarmupLogsForChat } from '@/lib/repositories/warmup-repository';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const logs = await listWarmupLogsForChat(id);
    return NextResponse.json(logs);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

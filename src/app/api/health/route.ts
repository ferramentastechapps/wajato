import { NextResponse } from 'next/server';
import { redisConnection } from '@/lib/redis';
import { pingPostgres } from '@/lib/repositories/ops-repository';

export const dynamic = 'force-dynamic';

interface ServiceHealthEntry {
  status: 'UP' | 'DOWN';
  responseTimeMs?: number;
  error?: string;
}

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);
  return parts.join(' ');
}

export async function GET() {
  const healthDetails: Record<string, ServiceHealthEntry> = {};
  let isHealthy = true;

  try {
    const start = Date.now();
    await pingPostgres();
    healthDetails.postgres = {
      status: 'UP',
      responseTimeMs: Date.now() - start,
    };
  } catch (error: unknown) {
    isHealthy = false;
    healthDetails.postgres = {
      status: 'DOWN',
      error: error instanceof Error ? error.message : 'Falha de conexão',
    };
  }

  try {
    const start = Date.now();
    const pingResult = await redisConnection.ping();
    if (pingResult !== 'PONG') {
      throw new Error(`Resposta de ping inesperada: ${pingResult}`);
    }
    healthDetails.redis = { status: 'UP', responseTimeMs: Date.now() - start };
  } catch (error: unknown) {
    isHealthy = false;
    healthDetails.redis = {
      status: 'DOWN',
      error: error instanceof Error ? error.message : 'Falha de ping',
    };
  }

  const uptimeSeconds = process.uptime();
  const memoryUsage = process.memoryUsage();

  return NextResponse.json(
    {
      status: isHealthy ? 'UP' : 'DOWN',
      timestamp: new Date().toISOString(),
      uptime: {
        seconds: Math.floor(uptimeSeconds),
        formatted: formatUptime(uptimeSeconds),
      },
      services: healthDetails,
      system: {
        memory: {
          heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(memoryUsage.heapTotal / 1024 / 1024),
          rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
        },
      },
    },
    { status: isHealthy ? 200 : 500 }
  );
}

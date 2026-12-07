import crypto from 'node:crypto';

function parseSignatureHeader(signatureHeader: string): {
  timestamp: string;
  signature: string;
} {
  const fields: Record<string, string> = {};
  for (const pair of signatureHeader.split(',')) {
    const index = pair.indexOf('=');
    if (index > 0) {
      fields[pair.slice(0, index).trim()] = pair.slice(index + 1).trim();
    }
  }
  return {
    timestamp: fields.t ?? '',
    signature: fields.v1 ?? '',
  };
}

/**
 * Verifies Sigma Reseller API webhook HMAC-SHA256 signature.
 * Header format: X-Sigma-Signature: t=<unix_timestamp>,v1=<hex>
 * Signed string: `${timestamp}.${rawBody}`
 */
export function verifySigmaWebhook(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  secret: string,
  toleranceSeconds: number = 300
): boolean {
  if (!signatureHeader || !secret) return false;

  const { timestamp, signature } = parseSignatureHeader(signatureHeader);
  if (!/^\d+$/.test(timestamp) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > toleranceSeconds) {
    return false;
  }

  const payload = `${timestamp}.${typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8')}`;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest();

  try {
    const signatureBuffer = Buffer.from(signature, 'hex');
    if (signatureBuffer.length !== expected.length) return false;
    return crypto.timingSafeEqual(expected, signatureBuffer);
  } catch {
    return false;
  }
}

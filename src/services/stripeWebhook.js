import crypto from 'node:crypto';

export const MAX_WEBHOOK_AGE_SECONDS = 300;

export function parseStripeSignatureHeader(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') return { timestamp: null, signatures: [] };
  let timestamp = null;
  const signatures = [];
  for (const part of headerValue.split(',')) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (k === 't') {
      const n = Number(v);
      if (Number.isFinite(n)) timestamp = n;
    } else if (k === 'v1' && v) {
      signatures.push(v);
    }
  }
  return { timestamp, signatures };
}

export function buildStripeSignatureHeader(rawBody, secret, timestampSec = Math.floor(Date.now() / 1000)) {
  const payload = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const sig = crypto.createHmac('sha256', secret).update(`${timestampSec}.${payload}`).digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

export function verifyStripeWebhookSignature({
  rawBody,
  signatureHeader,
  secrets,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = MAX_WEBHOOK_AGE_SECONDS
}) {
  if (!Buffer.isBuffer(rawBody)) {
    const err = new Error('Webhook route requires a raw Buffer body.');
    err.code = 'STRIPE_RAW_BODY_REQUIRED';
    err.status = 400;
    throw err;
  }
  const activeSecrets = (Array.isArray(secrets) ? secrets : [secrets]).filter(Boolean);
  if (!activeSecrets.length) {
    const err = new Error('Stripe webhook secret is not configured.');
    err.code = 'STRIPE_WEBHOOK_SECRET_MISSING';
    err.status = 500;
    throw err;
  }
  const { timestamp, signatures } = parseStripeSignatureHeader(signatureHeader);
  if (!timestamp || !signatures.length) {
    const err = new Error('Malformed or missing Stripe-Signature header.');
    err.code = 'STRIPE_SIGNATURE_MALFORMED';
    err.status = 400;
    throw err;
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    const err = new Error('Stripe webhook timestamp outside 5-minute replay tolerance window.');
    err.code = 'STRIPE_SIGNATURE_EXPIRED';
    err.status = 400;
    throw err;
  }
  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  let matched = false;
  for (const secret of activeSecrets) {
    const expectedHex = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    for (const candidate of signatures) {
      if (!/^[0-9a-fA-F]+$/.test(candidate) || candidate.length !== expectedHex.length) continue;
      const candBuf = Buffer.from(candidate, 'hex');
      if (candBuf.length === expectedBuf.length && crypto.timingSafeEqual(expectedBuf, candBuf)) {
        matched = true;
        break;
      }
    }
    if (matched) break;
  }
  if (!matched) {
    const err = new Error('Stripe webhook signature verification failed.');
    err.code = 'STRIPE_SIGNATURE_INVALID';
    err.status = 400;
    throw err;
  }
  return JSON.parse(rawBody.toString('utf8'));
}

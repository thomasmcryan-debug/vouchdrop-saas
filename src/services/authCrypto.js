import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

let dummyHashPromise = null;
function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('vouchdrop-timing-guard-placeholder-key-2026');
  }
  return dummyHashPromise;
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(password), salt, KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') {
    const dummy = await getDummyHash();
    await verifyPassword(password, dummy);
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    const dummy = await getDummyHash();
    await verifyPassword(password, dummy);
    return false;
  }
  const [, nStr, rStr, pStr, salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derived = await scryptAsync(String(password), salt, expectedBuf.length, {
    N: Number(nStr),
    r: Number(rStr),
    p: Number(pStr),
    maxmem: 64 * 1024 * 1024
  });
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export async function verifyPasswordWithTimingGuard(password, storedHash) {
  if (!storedHash) {
    const dummy = await getDummyHash();
    await verifyPassword(password || 'dummy', dummy);
    return false;
  }
  return verifyPassword(password, storedHash);
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export function signJwt({ userId, workspaceId, tokenVersion }, secret, ttlSeconds = 604800) {
  const now = Math.floor(Date.now() / 1000);
  const jti = crypto.randomUUID();
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = { sub: userId, wid: workspaceId, tv: Number(tokenVersion), jti, iat: now, exp: now + ttlSeconds };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest();
  return {
    token: `${signingInput}.${base64UrlEncode(sig)}`,
    jti,
    expiresAt: new Date(payload.exp * 1000).toISOString()
  };
}

export function verifyJwt(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  try {
    const header = JSON.parse(base64UrlDecode(h).toString('utf8'));
    if (!header || header.alg !== 'HS256' || header.typ !== 'JWT') return null;
    const expected = crypto.createHmac('sha256', secret).update(`${h}.${p}`).digest();
    const actual = base64UrlDecode(s);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
    const payload = JSON.parse(base64UrlDecode(p).toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.wid || !payload.jti || typeof payload.tv !== 'number') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

// Short-lived HMAC-signed token for 1-click owner email/Slack approval
export function signQuickApproveToken({ workspaceId, submissionId }, secret, ttlSeconds = 172800) {
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(JSON.stringify({ purpose: 'quick_approve', wid: workspaceId, sid: submissionId, exp: now + ttlSeconds }));
  const sig = base64UrlEncode(crypto.createHmac('sha256', secret).update(`qa.${body}`).digest());
  return `${body}.${sig}`;
}

export function verifyQuickApproveToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  try {
    const expected = crypto.createHmac('sha256', secret).update(`qa.${body}`).digest();
    const actual = base64UrlDecode(sig);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
    const payload = JSON.parse(base64UrlDecode(body).toString('utf8'));
    if (payload.purpose !== 'quick_approve' || !payload.wid || !payload.sid) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return { workspaceId: payload.wid, submissionId: payload.sid };
  } catch {
    return null;
  }
}

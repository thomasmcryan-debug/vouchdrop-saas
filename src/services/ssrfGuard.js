import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'instance-data',
  '0.0.0.0'
]);

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3]) >>> 0;
}

export function isPrivateIPv4(ip) {
  const v = ipv4ToInt(ip);
  if (v === null) return true;
  const a = (v >>> 24) & 255;
  const b = (v >>> 16) & 255;
  const c = (v >>> 8) & 255;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  return false;
}

function expandIPv6(rawIp) {
  const ip = rawIp.toLowerCase().split('%')[0];
  let norm = ip;
  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes('.')) {
    const v4Int = ipv4ToInt(ip.slice(lastColon + 1));
    if (v4Int === null) return null;
    norm = `${ip.slice(0, lastColon + 1)}${((v4Int >>> 16) & 0xffff).toString(16)}:${(v4Int & 0xffff).toString(16)}`;
  }
  const sides = norm.split('::');
  if (sides.length > 2) return null;
  const left = sides[0] ? sides[0].split(':').filter(Boolean) : [];
  const right = sides.length === 2 && sides[1] ? sides[1].split(':').filter(Boolean) : [];
  if (sides.length === 1 && left.length !== 8) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;
  const groups = [...left, ...Array(sides.length === 2 ? missing : 0).fill('0'), ...right];
  const nums = groups.map((g) => parseInt(g, 16));
  if (nums.length !== 8 || nums.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return nums;
}

export function isPrivateIPv6(ip) {
  const g = expandIPv6(ip);
  if (!g) return true;
  if (g.every((x) => x === 0)) return true;
  if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true;
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && (g[5] === 0xffff || g[5] === 0)) {
    return isPrivateIPv4(`${(g[6] >>> 8) & 255}.${g[6] & 255}.${(g[7] >>> 8) & 255}.${g[7] & 255}`);
  }
  // NAT64 well-known prefix 64:ff9b::/96 (embedded IPv4)
  if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) {
    return isPrivateIPv4(`${(g[6] >>> 8) & 255}.${g[6] & 255}.${(g[7] >>> 8) & 255}.${g[7] & 255}`);
  }
  if (g[0] === 0x2002) return true; // 6to4
  if ((g[0] & 0xffc0) === 0xfec0) return true; // deprecated site-local fec0::/10
  if ((g[0] & 0xfe00) === 0xfc00) return true;
  if ((g[0] & 0xffc0) === 0xfe80) return true;
  if ((g[0] & 0xff00) === 0xff00) return true;
  return false;
}

export function isBlockedIp(ip) {
  const clean = String(ip || '').trim().replace(/^\[|\]$/g, '');
  const ver = net.isIP(clean);
  if (ver === 4) return isPrivateIPv4(clean);
  if (ver === 6) return isPrivateIPv6(clean);
  return true;
}

export async function assertSafeOutboundUrl(rawUrl, lookupFn = (h) => dns.lookup(h, { all: true, verbatim: true })) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    const err = new Error('Webhook URL must be a valid https:// or http:// URL.');
    err.code = 'SSRF_INVALID_URL';
    err.status = 400;
    throw err;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    const err = new Error('Only http and https webhook destinations are permitted.');
    err.code = 'SSRF_BLOCKED_PROTOCOL';
    err.status = 400;
    throw err;
  }
  if (parsed.username || parsed.password) {
    const err = new Error('Embedded credentials in webhook URLs are not permitted.');
    err.code = 'SSRF_BLOCKED_CREDENTIALS';
    err.status = 400;
    throw err;
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    const err = new Error('Blocked internal webhook hostname.');
    err.code = 'SSRF_BLOCKED_HOST';
    err.status = 400;
    throw err;
  }
  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      const err = new Error('Blocked private, loopback, or mapped IP webhook target.');
      err.code = 'SSRF_BLOCKED_IP';
      err.status = 400;
      throw err;
    }
    return parsed;
  }
  const records = await lookupFn(host).catch(() => []);
  if (!records.length) {
    const err = new Error(`Could not resolve webhook hostname: ${host}`);
    err.code = 'SSRF_DNS_FAILED';
    err.status = 400;
    throw err;
  }
  for (const r of records) {
    if (isBlockedIp(r.address)) {
      const err = new Error('Webhook destination resolves to a blocked private or internal IP.');
      err.code = 'SSRF_BLOCKED_IP';
      err.status = 400;
      throw err;
    }
  }
  return parsed;
}

export function resolvePgSslConfig(databaseUrl = '', env = process.env) {
  const mode = String(env.PGSSLMODE || '').trim().toLowerCase();
  if (mode === 'disable' || mode === 'false' || mode === '0') {
    return false;
  }
  if (mode === 'require' || mode === 'verify-ca' || mode === 'verify-full' || mode === 'true' || mode === '1') {
    return { rejectUnauthorized: false };
  }

  let host = '';
  let urlSslMode = '';
  try {
    const parsed = new URL(String(databaseUrl || ''));
    host = (parsed.hostname || '').toLowerCase();
    urlSslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
  } catch {
    host = '';
  }

  if (urlSslMode === 'disable') return false;
  if (urlSslMode === 'require' || urlSslMode === 'verify-ca' || urlSslMode === 'verify-full') {
    return { rejectUnauthorized: false };
  }

  // Railway private network (*.railway.internal) and local Postgres run without TLS
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.railway.internal') ||
    host.endsWith('.internal')
  ) {
    return false;
  }

  return env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined;
}

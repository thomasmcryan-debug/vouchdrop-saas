import { verifyJwt } from '../services/authCrypto.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function extractAuthToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return { token: header.slice(7).trim(), source: 'bearer' };
  }
  const cookie = req.headers.cookie;
  if (cookie) {
    for (const part of cookie.split(';')) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'ed_token' || k === 'vd_token') {
        try {
          const val = decodeURIComponent(rest.join('='));
          return val ? { token: val, source: 'cookie' } : { token: null, source: null };
        } catch {
          return { token: null, source: null };
        }
      }
    }
  }
  return { token: null, source: null };
}

export function extractBearerToken(req) {
  return extractAuthToken(req).token;
}

function parseHostFromUrl(urlStr) {
  if (!urlStr) return '';
  try {
    return new URL(urlStr).host.toLowerCase();
  } catch {
    return '';
  }
}

function isAllowedCookieOrigin(req, config, workspace) {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const originHeader = String(req.headers.origin || '').trim();
  const refererHeader = String(req.headers.referer || '').trim();
  const sourceHost = parseHostFromUrl(originHeader) || parseHostFromUrl(refererHeader);

  if (!sourceHost) {
    // Allow non-browser local test/CLI calls in non-production when no Origin/Referer is attached; require Origin/Referer in production
    return !config?.isProduction;
  }

  const allowedHosts = new Set();
  const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);

  const appHost = parseHostFromUrl(config?.appUrl);
  if (appHost) allowedHosts.add(appHost);

  if (workspace?.customDomain && workspace?.customDomainVerified) {
    allowedHosts.add(String(workspace.customDomain).trim().toLowerCase());
  }

  return allowedHosts.has(sourceHost);
}

export function createAuthMiddleware(config, store) {
  return async function requireAuth(req, res, next) {
    try {
      const { token, source } = extractAuthToken(req);
      if (!token) return res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
      const payload = verifyJwt(token, config.jwtSecret);
      if (!payload) return res.status(401).json({ error: 'Invalid or expired session token.', code: 'TOKEN_INVALID' });
      if (await store.isTokenRevoked(payload.jti)) {
        return res.status(401).json({ error: 'Session has been logged out.', code: 'TOKEN_REVOKED' });
      }
      const user = await store.findUserById(payload.sub);
      if (!user) return res.status(401).json({ error: 'Account not found.', code: 'USER_NOT_FOUND' });
      if (Number(user.tokenVersion) !== Number(payload.tv)) {
        return res.status(401).json({ error: 'Session revoked across devices.', code: 'TOKEN_VERSION_MISMATCH' });
      }
      const workspace = await store.getWorkspace(user.workspaceId);
      if (!workspace) return res.status(401).json({ error: 'Workspace not found.', code: 'WORKSPACE_NOT_FOUND' });
      if (source === 'cookie' && MUTATING_METHODS.has(String(req.method || '').toUpperCase())) {
        if (!isAllowedCookieOrigin(req, config, workspace)) {
          return res.status(403).json({
            error: 'Cross-site cookie request blocked. Send an Authorization Bearer token or match the workspace origin.',
            code: 'CSRF_ORIGIN_MISMATCH'
          });
        }
      }
      req.auth = { token, source, jti: payload.jti, exp: payload.exp, user, workspace };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return function roleGuard(req, res, next) {
    const role = req.auth?.user?.workspaceRole || '';
    if (!allowed.has(role)) {
      return res.status(403).json({
        error: `This action requires one of the following team roles: ${allowedRoles.join(', ')}.`,
        code: 'FORBIDDEN_ROLE'
      });
    }
    return next();
  };
}

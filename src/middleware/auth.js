import { verifyJwt } from '../services/authCrypto.js';

export function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  const cookie = req.headers.cookie;
  if (cookie) {
    for (const part of cookie.split(';')) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'vd_token') {
        try {
          return decodeURIComponent(rest.join('='));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function createAuthMiddleware(config, store) {
  return async function requireAuth(req, res, next) {
    try {
      const token = extractBearerToken(req);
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
      req.auth = { token, jti: payload.jti, exp: payload.exp, user, workspace };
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

import express from 'express';
import { getPlan, sanitizeWorkspace } from '../data/plans.js';
import { hashPassword, signJwt, verifyPasswordWithTimingGuard } from '../services/authCrypto.js';

function sanitizeUser(u) {
  return { id: u.id, workspaceId: u.workspaceId, email: u.email, name: u.name, roleTitle: u.roleTitle, workspaceRole: u.workspaceRole };
}

function setCookie(res, token, config) {
  const parts = [`ed_token=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${config.jwtTtlSeconds}`];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearCookie(res, config) {
  const parts = ['ed_token=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createAuthRouter({ config, store, emailService, requireAuth, authRateLimiter }) {
  const router = express.Router();

  router.post('/signup', authRateLimiter, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const workspaceName = String(req.body?.workspaceName || '').trim() || `${name || 'My'} Company`;
      const businessType = String(req.body?.businessType || 'saas').trim();

      if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be 2 to 80 characters.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Provide a valid email address.' });
      if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

      const passwordHash = await hashPassword(password);
      const { workspace, user } = await store.createWorkspaceWithOwner({
        workspaceName: workspaceName.slice(0, 80),
        businessType,
        name,
        email,
        roleTitle: String(req.body?.roleTitle || 'Owner').slice(0, 60),
        passwordHash
      });

      const signed = signJwt(
        { userId: user.id, workspaceId: workspace.id, tokenVersion: user.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      if (!email.endsWith('@sharedterm.sandbox')) {
        emailService
          .sendWelcomeEmail({ to: user.email, name: user.name, workspaceName: workspace.name })
          .catch(() => {});
      }

      return res.status(201).json({
        token: signed.token,
        user: sanitizeUser(user),
        workspace: sanitizeWorkspace(workspace),
        plan: getPlan(workspace.plan)
      });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') return res.status(409).json({ error: err.message, code: 'EMAIL_EXISTS' });
      return next(err);
    }
  });

  router.post('/login', authRateLimiter, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

      const user = await store.findUserByEmail(email);
      const ok = await verifyPasswordWithTimingGuard(password, user ? user.passwordHash : null);
      if (!user || !ok) return res.status(401).json({ error: 'Invalid email or password.', code: 'INVALID_CREDENTIALS' });

      const workspace = await store.getWorkspace(user.workspaceId);
      const signed = signJwt(
        { userId: user.id, workspaceId: workspace.id, tokenVersion: user.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({ token: signed.token, user: sanitizeUser(user), workspace: sanitizeWorkspace(workspace), plan: getPlan(workspace.plan) });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', requireAuth, async (req, res, next) => {
    try {
      await store.revokeToken(req.auth.jti, req.auth.user.id, new Date(req.auth.exp * 1000).toISOString());
      clearCookie(res, config);
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout-all', requireAuth, async (req, res, next) => {
    try {
      await store.revokeToken(req.auth.jti, req.auth.user.id, new Date(req.auth.exp * 1000).toISOString());
      const tv = await store.incrementTokenVersion(req.auth.user.id);
      clearCookie(res, config);
      return res.json({ ok: true, tokenVersion: tv });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/change-password', requireAuth, authRateLimiter, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Current password and new password are required.' });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be 8 to 128 characters.' });
      }
      if (newPassword === currentPassword) {
        return res.status(400).json({ error: 'New password must be different from your current password.' });
      }

      const freshUser = await store.findUserById(req.auth.user.id);
      const ok = await verifyPasswordWithTimingGuard(currentPassword, freshUser ? freshUser.passwordHash : null);
      if (!freshUser || !ok) {
        return res.status(401).json({ error: 'Current password is incorrect.', code: 'INVALID_CURRENT_PASSWORD' });
      }

      const nextHash = await hashPassword(newPassword);
      const nextTokenVersion = Number(freshUser.tokenVersion || 1) + 1;
      const updatedUser = await store.updateUser(req.auth.workspace.id, freshUser.id, {
        passwordHash: nextHash,
        tokenVersion: nextTokenVersion
      });
      await store.revokeToken(req.auth.jti, freshUser.id, new Date(req.auth.exp * 1000).toISOString());

      const signed = signJwt(
        { userId: updatedUser.id, workspaceId: req.auth.workspace.id, tokenVersion: updatedUser.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({
        ok: true,
        token: signed.token,
        user: sanitizeUser(updatedUser),
        message: 'Password updated and other active sessions signed out.'
      });
    } catch (err) {
      return next(err);
    }
  });

  // Self-serve password reset request (anti-enumeration: always returns generic 200)
  router.post('/forgot-password', authRateLimiter, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Provide a valid email address.' });
      }
      const user = await store.findUserByEmail(email);
      if (user) {
        const workspace = await store.getWorkspace(user.workspaceId);
        await store.invalidateAuthActionTokens(user.id, 'password_reset');
        const { rawToken } = await store.createAuthActionToken({
          userId: user.id,
          workspaceId: user.workspaceId,
          purpose: 'password_reset',
          ttlSeconds: 3600
        });
        const resetUrl = `${config.appUrl}/#reset-password/${rawToken}`;
        if (emailService) {
          emailService
            .sendPasswordResetEmail({
              to: user.email,
              name: user.name,
              workspaceName: workspace?.name || 'SharedTerm',
              resetUrl
            })
            .catch(() => {});
        }
      }
      return res.json({
        ok: true,
        message: 'If an account matches that email, we sent a single-use password reset link.'
      });
    } catch (err) {
      return next(err);
    }
  });

  // Complete password reset or accept a token-based team invite
  router.post('/reset-password', authRateLimiter, async (req, res, next) => {
    try {
      const token = String(req.body?.token || '').trim();
      const newPassword = String(req.body?.newPassword || '');
      if (!token || token.length < 16) {
        return res.status(400).json({ error: 'Valid reset or invite token is required.', code: 'INVALID_ACTION_TOKEN' });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be 8 to 128 characters.' });
      }

      const consumed = await store.consumeAuthActionToken(token, ['password_reset', 'team_invite']);
      if (!consumed) {
        return res.status(400).json({
          error: 'This link is invalid, expired, or has already been used. Request a fresh link.',
          code: 'INVALID_ACTION_TOKEN'
        });
      }

      const user = await store.findUserById(consumed.userId);
      const workspace = user ? await store.getWorkspace(user.workspaceId) : null;
      if (!user || !workspace) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      const nextHash = await hashPassword(newPassword);
      const nextTokenVersion = Number(user.tokenVersion || 1) + 1;
      const updatedUser = await store.updateUser(workspace.id, user.id, {
        passwordHash: nextHash,
        tokenVersion: nextTokenVersion
      });
      await store.invalidateAuthActionTokens(user.id, consumed.purpose);

      const signed = signJwt(
        { userId: updatedUser.id, workspaceId: workspace.id, tokenVersion: updatedUser.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({
        ok: true,
        purpose: consumed.purpose,
        token: signed.token,
        user: sanitizeUser(updatedUser),
        workspace: sanitizeWorkspace(workspace),
        plan: getPlan(workspace.plan),
        message:
          consumed.purpose === 'team_invite'
            ? 'Password set! You are now signed in to your team workspace.'
            : 'Password reset complete. All older sessions were signed out.'
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const { user, workspace } = req.auth;
      const [bounties, customers, submissions, assets, teamUsers] = await Promise.all([
        store.listBounties(workspace.id),
        store.listCustomers(workspace.id),
        store.listSubmissions(workspace.id),
        store.listCustomerAssets(workspace.id),
        store.listUsersByWorkspace(workspace.id)
      ]);
      const plan = getPlan(workspace.plan);
      return res.json({
        user: sanitizeUser(user),
        workspace: sanitizeWorkspace(workspace),
        plan,
        usage: {
          bountiesUsed: bounties.length,
          bountyLimit: plan.bountyLimit,
          customersUsed: customers.length,
          customerLimit: plan.customerLimit,
          seatsUsed: teamUsers.length,
          seatLimit: plan.seatLimit || 1,
          assetsUsed: assets.length,
          pendingSubmissions: submissions.filter((s) => s.status === 'pending').length
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

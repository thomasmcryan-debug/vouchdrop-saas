import express from 'express';
import { getPlan } from '../data/plans.js';
import { hashPassword } from '../services/authCrypto.js';
import { requireRole } from '../middleware/auth.js';

const ASSIGNABLE_ROLES = new Set(['manager', 'staff', 'finance']);

function sanitizeTeamMember(u) {
  return {
    id: u.id,
    workspaceId: u.workspaceId,
    email: u.email,
    name: u.name,
    roleTitle: u.roleTitle,
    workspaceRole: u.workspaceRole,
    createdAt: u.createdAt
  };
}

export function createTeamRouter({ config, store, emailService, requireAuth }) {
  const router = express.Router();

  router.get('/', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const members = await store.listUsersByWorkspace(req.auth.workspace.id);
      const plan = getPlan(req.auth.workspace.plan);
      return res.json({
        members: members.map(sanitizeTeamMember),
        seatLimit: plan.seatLimit || 1,
        seatsUsed: members.length
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const workspace = req.auth.workspace;
      const plan = getPlan(workspace.plan);
      const existing = await store.listUsersByWorkspace(workspace.id);
      if (existing.length >= (plan.seatLimit || 1)) {
        return res.status(403).json({
          error: `Your ${plan.name} plan includes ${plan.seatLimit || 1} team seat(s). Upgrade to invite more staff.`,
          code: 'SEAT_LIMIT_REACHED'
        });
      }

      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const workspaceRole = String(req.body?.workspaceRole || 'staff').trim().toLowerCase();
      const roleTitle = String(req.body?.roleTitle || workspaceRole).trim().slice(0, 60);
      const password = String(req.body?.password || '');

      if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Team member name must be 2 to 80 characters.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Provide a valid team member email.' });
      if (!ASSIGNABLE_ROLES.has(workspaceRole)) {
        return res.status(400).json({ error: 'Team role must be manager, staff, or finance.' });
      }
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: 'Temporary password must be 8 to 128 characters.' });
      }

      const passwordHash = await hashPassword(password);
      const created = await store.createTeamUser({
        workspaceId: workspace.id,
        email,
        name,
        roleTitle,
        workspaceRole,
        passwordHash
      });

      if (emailService) {
        emailService
          .sendTeamInviteEmail({
            to: created.email,
            name: created.name,
            workspaceName: workspace.name,
            workspaceRole: created.workspaceRole,
            inviterName: req.auth.user.name,
            loginUrl: `${config.appUrl}/#login`
          })
          .catch(() => {});
      }

      return res.status(201).json({ member: sanitizeTeamMember(created) });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') return res.status(409).json({ error: err.message, code: 'EMAIL_EXISTS' });
      return next(err);
    }
  });

  router.patch('/:userId', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const workspaceId = req.auth.workspace.id;
      const target = await store.findUserById(req.params.userId);
      if (!target || target.workspaceId !== workspaceId) {
        return res.status(404).json({ error: 'Team member not found.' });
      }
      if (target.id === req.auth.user.id && req.body?.workspaceRole && req.body.workspaceRole !== 'owner') {
        return res.status(400).json({ error: 'Workspace owners cannot demote themselves.' });
      }
      const patch = {};
      if (req.body?.workspaceRole !== undefined) {
        const role = String(req.body.workspaceRole).trim().toLowerCase();
        if (!ASSIGNABLE_ROLES.has(role) && role !== 'owner') {
          return res.status(400).json({ error: 'Role must be owner, manager, staff, or finance.' });
        }
        if (target.workspaceRole === 'owner' && role !== 'owner') {
          const all = await store.listUsersByWorkspace(workspaceId);
          const ownerCount = all.filter((u) => u.workspaceRole === 'owner').length;
          if (ownerCount <= 1) return res.status(400).json({ error: 'Workspace must keep at least one owner.' });
        }
        patch.workspaceRole = role;
      }
      if (req.body?.roleTitle !== undefined) {
        patch.roleTitle = String(req.body.roleTitle).trim().slice(0, 60);
      }
      if (req.body?.name !== undefined) {
        const cleanName = String(req.body.name).trim();
        if (cleanName.length >= 2) patch.name = cleanName.slice(0, 80);
      }
      const updated = await store.updateUser(workspaceId, target.id, patch);
      return res.json({ member: sanitizeTeamMember(updated) });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:userId', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const workspaceId = req.auth.workspace.id;
      const target = await store.findUserById(req.params.userId);
      if (!target || target.workspaceId !== workspaceId) {
        return res.status(404).json({ error: 'Team member not found.' });
      }
      if (target.id === req.auth.user.id) {
        return res.status(400).json({ error: 'You cannot remove your own active owner seat.' });
      }
      if (target.workspaceRole === 'owner') {
        const all = await store.listUsersByWorkspace(workspaceId);
        const ownerCount = all.filter((u) => u.workspaceRole === 'owner').length;
        if (ownerCount <= 1) return res.status(400).json({ error: 'Workspace must keep at least one owner.' });
      }
      await store.incrementTokenVersion(target.id);
      await store.deleteUser(workspaceId, target.id);
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

import express from 'express';
import { requireRole } from '../middleware/auth.js';
import {
  fireLifecycleHook,
  getWorkspaceLifecycleTriggers,
  normalizeLifecycleTriggers,
  runRenewalWindowSweep
} from '../services/lifecycleEngine.js';

export function createLifecycleRouter({ config, store, emailService, requireAuth }) {
  const router = express.Router();

  // GET /api/lifecycle -> list triggers, recent automated hook runs, and accounts entering renewal window
  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const workspaceId = req.auth.workspace.id;
      const workspace = await store.getWorkspace(workspaceId);
      const triggers = getWorkspaceLifecycleTriggers(workspace);
      const logs = await store.listRoutingDeliveries(workspaceId, 100);
      const recentRuns = logs
        .filter((l) => String(l.channel || '').startsWith('lifecycle:'))
        .slice(0, 20);
      const customers = await store.listCustomers(workspaceId);
      const renewalTrigger = triggers.find((t) => t.eventType === 'renewal_window');
      const windowDays = Number(renewalTrigger?.daysBeforeRenewal || 90);
      const nowMs = Date.now();
      const upcomingRenewals = customers
        .map((c) => {
          if (!c.renewalDate) return null;
          const daysLeft = Math.ceil((new Date(c.renewalDate).getTime() - nowMs) / (86400 * 1000));
          if (!Number.isFinite(daysLeft) || daysLeft < 0 || daysLeft > windowDays) return null;
          return {
            id: c.id,
            companyName: c.companyName || c.contactName,
            contactEmail: c.contactEmail,
            acvCents: Number(c.acvCents || 0),
            renewalDate: c.renewalDate,
            daysUntilRenewal: daysLeft
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal);

      return res.json({ triggers, recentRuns, upcomingRenewals });
    } catch (err) {
      return next(err);
    }
  });

  // PATCH /api/lifecycle -> customize enabled flags, hook subjects/copy, cooldowns, and renewal window days
  router.patch('/', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const incoming = req.body?.triggers;
      if (!Array.isArray(incoming)) {
        return res.status(400).json({ error: 'triggers array is required.', code: 'INVALID_TRIGGERS' });
      }
      const normalized = normalizeLifecycleTriggers(incoming);
      const updated = await store.updateWorkspace(req.auth.workspace.id, { lifecycleTriggers: normalized });
      return res.json({ ok: true, triggers: getWorkspaceLifecycleTriggers(updated) });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/lifecycle/fire -> trigger a lifecycle task hook for a specific account (manual CSM trigger or CRM webhook)
  router.post('/fire', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { customerId, eventType, customNote = '', force = true } = req.body || {};
      if (!customerId || !eventType) {
        return res.status(400).json({ error: 'customerId and eventType are required.', code: 'MISSING_FIELDS' });
      }
      const workspaceId = req.auth.workspace.id;
      const workspace = await store.getWorkspace(workspaceId);
      const customer = await store.getCustomer(workspaceId, customerId);
      if (!customer) {
        return res.status(404).json({ error: 'Customer account not found.', code: 'CUSTOMER_NOT_FOUND' });
      }
      const result = await fireLifecycleHook({
        config,
        store,
        emailService,
        workspace,
        customer,
        eventType: String(eventType),
        context: { customNote: String(customNote || '').trim(), triggeredBy: req.auth.user?.email || 'manager' },
        force: Boolean(force)
      });
      if (!result.fired && result.reason === 'unknown_event_type') {
        return res.status(400).json({ error: 'Unsupported lifecycle eventType.', code: 'UNKNOWN_EVENT_TYPE' });
      }
      return res.json({ ok: true, result });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/lifecycle/sweep -> run 90-day Pre-Renewal Lifecycle Sweep across the workspace now
  router.post('/sweep', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.auth.workspace.id);
      const withinDays = req.body?.withinDays !== undefined ? Number(req.body.withinDays) : null;
      const summary = await runRenewalWindowSweep({ config, store, emailService, workspace, withinDays });
      return res.json(summary);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

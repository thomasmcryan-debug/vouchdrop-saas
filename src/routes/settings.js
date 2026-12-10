import express from 'express';
import { assertSafeOutboundUrl } from '../services/ssrfGuard.js';

const VALID_BIZ_TYPES = new Set(['brick_and_mortar', 'smb_services', 'saas']);

export function createSettingsRouter({ store, requireAuth, lookupFn }) {
  const router = express.Router();

  router.patch('/', requireAuth, async (req, res, next) => {
    try {
      const patch = {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Business name must be 2 to 80 characters.' });
        patch.name = name;
      }
      if (req.body?.businessType !== undefined && VALID_BIZ_TYPES.has(req.body.businessType)) {
        patch.businessType = req.body.businessType;
      }
      if (req.body?.brandColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(req.body.brandColor)) {
        patch.brandColor = req.body.brandColor;
      }
      if (req.body?.defaultAnnualCapPct !== undefined) {
        patch.defaultAnnualCapPct = Math.max(1, Math.min(50, Number(req.body.defaultAnnualCapPct) || 15));
      }

      for (const field of ['slackSalesWebhook', 'slackProductWebhook', 'usageCreditWebhook']) {
        if (req.body?.[field] !== undefined) {
          const val = String(req.body[field] || '').trim();
          if (val) {
            await assertSafeOutboundUrl(val, lookupFn);
          }
          patch[field] = val;
        }
      }

      const workspace = await store.updateWorkspace(req.auth.workspace.id, patch);
      return res.json({ workspace });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  return router;
}

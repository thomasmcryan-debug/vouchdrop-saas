import express from 'express';
import { requireRole } from '../middleware/auth.js';

export function createBillingRouter({ stripeService, requireAuth }) {
  const router = express.Router();

  router.post('/checkout', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const result = await stripeService.createCheckoutSession({
        workspace: req.auth.workspace,
        user: req.auth.user,
        targetPlan: String(req.body?.plan || '').trim().toLowerCase(),
        billingCycle: String(req.body?.billingCycle || 'monthly').trim().toLowerCase()
      });
      return res.json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      return next(err);
    }
  });

  router.post('/portal', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const result = await stripeService.createBillingPortalSession({ workspace: req.auth.workspace });
      return res.json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      return next(err);
    }
  });

  return router;
}

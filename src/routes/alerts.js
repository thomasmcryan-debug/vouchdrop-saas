import express from 'express';

export function createAlertsRouter({ store, requireAuth, shopifyService, fulfillmentService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const unreadOnly = req.query.unread === '1' || req.query.unread === 'true';
      const [alerts, exposure, submissions, assets] = await Promise.all([
        store.listAlerts(workspace.id, { unreadOnly }),
        shopifyService.computeExposureSummary(workspace),
        store.listSubmissions(workspace.id),
        store.listCustomerAssets(workspace.id)
      ]);
      const pendingApprovals = submissions.filter((s) => s.status === 'pending').length;
      return res.json({
        alerts,
        unreadCount: alerts.filter((a) => !a.acknowledged).length,
        metrics: {
          ...exposure,
          pendingApprovals,
          uploadedAssetsCount: assets.length,
          alertEmail: workspace.alertEmail || ''
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/ack-all', requireAuth, async (req, res, next) => {
    try {
      const count = await store.acknowledgeAllAlerts(req.auth.workspace.id);
      return res.json({ ok: true, acknowledgedCount: count });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/ack', requireAuth, async (req, res, next) => {
    try {
      const updated = await store.acknowledgeAlert(req.auth.workspace.id, req.params.id);
      if (!updated) return res.status(404).json({ error: 'Alert not found.' });
      return res.json({ alert: updated });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/evaluate', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const triggered = await fulfillmentService.evaluateExposureAlert(workspace, user, { force: true });
      const exposure = await shopifyService.computeExposureSummary(workspace);
      return res.json({ ok: true, exposure, triggeredAlert: triggered || null });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/snooze-exposure', requireAuth, async (req, res, next) => {
    try {
      const hours = Number(req.body?.hours ?? 24);
      const mutedUntil = hours > 0 ? new Date(Date.now() + Math.min(720, hours) * 3600 * 1000).toISOString() : null;
      await store.updateWorkspace(req.auth.workspace.id, { exposureAlertsMutedUntil: mutedUntil });
      return res.json({ ok: true, exposureAlertsMutedUntil: mutedUntil });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

import express from 'express';
import { isPaidPlan } from '../data/plans.js';
import { VOC_THEMES } from '../data/templates.js';
import { requireRole } from '../middleware/auth.js';
import { fireLifecycleHook } from '../services/lifecycleEngine.js';
import { buildPortalUrl } from '../services/urlHelper.js';

const VALID_THEMES = new Set(VOC_THEMES.map((t) => t.id));
const VALID_STATUSES = new Set(['new', 'under_review', 'planned', 'shipped', 'closed']);
const VALID_SENTIMENTS = new Set(['promoter', 'passive', 'detractor']);
const VALID_URGENCIES = new Set(['low', 'medium', 'high', 'renewal_risk']);

function computeVocSummary(items = []) {
  const scored = items.filter((i) => i.npsScore !== null && i.npsScore !== undefined);
  const promoters = items.filter((i) => i.sentiment === 'promoter').length;
  const passives = items.filter((i) => i.sentiment === 'passive').length;
  const detractors = items.filter((i) => i.sentiment === 'detractor').length;

  let npsScore = null;
  if (scored.length > 0) {
    const pCount = scored.filter((i) => i.npsScore >= 9).length;
    const dCount = scored.filter((i) => i.npsScore <= 6).length;
    npsScore = Math.round(((pCount - dCount) / scored.length) * 100);
  }

  const riskItems = items.filter(
    (i) => (i.urgency === 'renewal_risk' || i.sentiment === 'detractor') && i.status !== 'shipped' && i.status !== 'closed'
  );
  const riskCustomerIds = new Set(riskItems.map((i) => i.customerId));
  const atRiskArrCents = riskItems.reduce((sum, i) => {
    if (!riskCustomerIds.has(i.customerId)) return sum;
    riskCustomerIds.delete(i.customerId);
    return sum + Number(i.customerAcvCents || i.arrImpactCents || 0);
  }, 0);

  const themeMap = new Map();
  for (const t of VOC_THEMES) {
    themeMap.set(t.id, { theme: t.id, label: t.label, count: 0, openCount: 0, totalArrCents: 0, customerIds: new Set() });
  }
  for (const item of items) {
    const bucket = themeMap.get(item.theme) || {
      theme: item.theme,
      label: item.theme,
      count: 0,
      openCount: 0,
      totalArrCents: 0,
      customerIds: new Set()
    };
    bucket.count += 1;
    if (item.status !== 'shipped' && item.status !== 'closed') bucket.openCount += 1;
    if (!bucket.customerIds.has(item.customerId)) {
      bucket.customerIds.add(item.customerId);
      bucket.totalArrCents += Number(item.customerAcvCents || item.arrImpactCents || 0);
    }
    themeMap.set(item.theme, bucket);
  }

  const byTheme = Array.from(themeMap.values())
    .map((b) => ({
      theme: b.theme,
      label: b.label,
      count: b.count,
      openCount: b.openCount,
      accountCount: b.customerIds.size,
      totalArrCents: b.totalArrCents
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.totalArrCents - a.totalArrCents || b.count - a.count);

  return {
    totalCount: items.length,
    scoredCount: scored.length,
    npsScore,
    promoters,
    passives,
    detractors,
    renewalRiskCount: riskItems.length,
    atRiskArrCents,
    shippedCount: items.filter((i) => i.status === 'shipped').length,
    byTheme
  };
}

export function createVocRouter({ config, store, requireAuth, emailService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customerId = req.query.customerId ? String(req.query.customerId) : null;
      const theme = req.query.theme ? String(req.query.theme) : null;
      const status = req.query.status ? String(req.query.status) : null;
      const sentiment = req.query.sentiment ? String(req.query.sentiment) : null;

      const [allItems, filteredItems] = await Promise.all([
        store.listVocFeedback(workspace.id),
        customerId || theme || status || sentiment
          ? store.listVocFeedback(workspace.id, { customerId, theme, status, sentiment })
          : Promise.resolve(null)
      ]);

      return res.json({
        items: filteredItems || allItems,
        summary: computeVocSummary(allItems),
        themes: VOC_THEMES
      });
    } catch (err) {
      return next(err);
    }
  });

  // Log a Voice of Customer insight directly from a QBR, renewal call, or CS conversation
  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const customerId = String(req.body?.customerId || '').trim();
      const customer = await store.getCustomer(workspace.id, customerId);
      if (!customer) return res.status(404).json({ error: 'Company account not found.' });

      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();
      if (title.length < 3 || body.length < 5) {
        return res.status(400).json({ error: 'Provide a concise feedback headline and details.' });
      }

      const rawNps = req.body?.npsScore;
      const npsScore =
        rawNps === null || rawNps === undefined || rawNps === ''
          ? null
          : Math.max(0, Math.min(10, Math.round(Number(rawNps))));
      const theme = VALID_THEMES.has(req.body?.theme) ? req.body.theme : 'product_gap';
      const sentiment = VALID_SENTIMENTS.has(req.body?.sentiment)
        ? req.body.sentiment
        : npsScore === null
          ? 'passive'
          : npsScore >= 9
            ? 'promoter'
            : npsScore >= 7
              ? 'passive'
              : 'detractor';
      const urgency = VALID_URGENCIES.has(req.body?.urgency)
        ? req.body.urgency
        : sentiment === 'detractor'
          ? 'renewal_risk'
          : 'medium';

      const created = await store.createVocFeedback({
        workspaceId: workspace.id,
        customerId: customer.id,
        contactName: String(req.body?.contactName || customer.contactName || user.name).trim(),
        contactEmail: String(req.body?.contactEmail || customer.contactEmail || '').trim().toLowerCase(),
        npsScore,
        sentiment,
        theme,
        urgency,
        title,
        body,
        arrImpactCents: Number(customer.acvCents || 0),
        internalOwnerNote: String(req.body?.internalOwnerNote || '').trim()
      });

      if (urgency === 'renewal_risk' || sentiment === 'detractor') {
        await store.createAlert({
          workspaceId: workspace.id,
          alertType: 'voc_renewal_risk',
          severity: 'critical',
          title: `Renewal Risk VoC: ${customer.companyName} (${npsScore !== null ? `NPS ${npsScore}/10` : 'Detractor'})`,
          message: `"${title}" - $${Math.round((customer.acvCents || 0) / 100).toLocaleString()} ARR account flagged for CS follow-up.`,
          metadata: { vocId: created.id, customerId: customer.id, npsScore }
        });
      }

      let lifecycleHook = null;
      if (sentiment === 'promoter' && npsScore !== null && npsScore >= 9) {
        lifecycleHook = await fireLifecycleHook({
          config,
          store,
          emailService,
          workspace,
          customer,
          eventType: 'nps_promoter',
          context: { vocId: created.id, npsScore }
        }).catch(() => null);
      }

      return res.status(201).json({
        item: { ...created, customerCompany: customer.companyName, customerAcvCents: customer.acvCents },
        lifecycleHook
      });
    } catch (err) {
      return next(err);
    }
  });

  // Update VoC roadmap status & optionally send a closed-loop "We shipped it!" email to the customer
  router.patch('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const existing = await store.getVocFeedback(workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Feedback item not found.' });

      const patch = {};
      const incomingStatus = req.body?.status ?? req.body?.roadmapStatus;
      if (VALID_STATUSES.has(incomingStatus)) patch.status = incomingStatus;
      if (VALID_THEMES.has(req.body?.theme)) patch.theme = req.body.theme;
      if (VALID_URGENCIES.has(req.body?.urgency)) patch.urgency = req.body.urgency;
      if (VALID_SENTIMENTS.has(req.body?.sentiment)) patch.sentiment = req.body.sentiment;
      if (req.body?.internalOwnerNote !== undefined) patch.internalOwnerNote = String(req.body.internalOwnerNote || '').slice(0, 600);

      const updated = await store.updateVocFeedback(workspace.id, existing.id, patch);

      let notifiedCustomer = false;
      let lifecycleHook = null;
      if (updated.status === 'shipped') {
        const cust = await store.getCustomer(workspace.id, updated.customerId);
        if (req.body?.notifyCustomerShipped && emailService) {
          const targetEmail = updated.contactEmail || cust?.contactEmail || '';
          if (targetEmail && cust) {
            const paid = isPaidPlan(workspace.plan);
            await emailService
              .sendVocShippedEmail({
                to: targetEmail,
                contactName: updated.contactName || cust.contactName,
                workspaceName: workspace.name,
                feedbackTitle: updated.title,
                releaseNote: updated.internalOwnerNote || 'This improvement is now live in your account.',
                portalUrl: buildPortalUrl(config, workspace, cust.magicToken),
                brand: {
                  whiteLabel: Boolean(paid && workspace.whiteLabelEnabled),
                  logoUrl: paid ? workspace.logoUrl : '',
                  brandColor: workspace.brandColor
                }
              })
              .then(() => {
                notifiedCustomer = true;
              })
              .catch(() => {});
          }
        }
        if (cust && existing.status !== 'shipped') {
          lifecycleHook = await fireLifecycleHook({
            config,
            store,
            emailService,
            workspace,
            customer: cust,
            eventType: 'voc_shipped',
            context: { vocId: updated.id, feedbackTitle: updated.title }
          }).catch(() => null);
        }
      }

      return res.json({ ok: true, item: updated, notifiedCustomer, lifecycleHook });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const ok = await store.deleteVocFeedback(req.auth.workspace.id, req.params.id);
      if (!ok) return res.status(404).json({ error: 'Feedback item not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

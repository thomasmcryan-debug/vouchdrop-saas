import express from 'express';
import { getPlan } from '../data/plans.js';
import { getReferenceCooldownStatus } from '../services/compliance.js';

export function createCustomersRouter({ config, store, requireAuth, emailService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const [customers, referenceCalls] = await Promise.all([
        store.listCustomers(workspace.id),
        store.listReferenceCalls(workspace.id)
      ]);
      const enriched = customers.map((c) => {
        const renewalProgressPct =
          c.renewalTargetCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.renewalTargetCents) * 100)) : 0;
        const capUsedPct =
          c.annualCapCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.annualCapCents) * 100)) : 0;
        return {
          ...c,
          renewalProgressPct,
          capUsedPct,
          portalUrl: `${config.appUrl}/#portal/${c.magicToken}`,
          referenceStatus: getReferenceCooldownStatus(c)
        };
      });
      const totalInfluencedArrCents = referenceCalls.reduce((sum, r) => sum + r.influencedArrCents, 0);
      return res.json({ customers: enriched, referenceCalls, totalInfluencedArrCents });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const plan = getPlan(workspace.plan);
      const existing = await store.listCustomers(workspace.id);
      if (existing.length >= plan.customerLimit) {
        return res.status(403).json({
          error: `Your ${plan.name} plan includes up to ${plan.customerLimit} customer accounts. Upgrade to add more.`,
          code: 'CUSTOMER_LIMIT_REACHED'
        });
      }

      const companyName = String(req.body?.companyName || '').trim();
      const contactName = String(req.body?.contactName || '').trim();
      const contactEmail = String(req.body?.contactEmail || '').trim().toLowerCase();
      const acvDollars = Math.max(0, Number(req.body?.acvDollars ?? 24000));
      const renewalTargetDollars = Math.max(0, Number(req.body?.renewalTargetDollars ?? 1500));
      const annualCapPct = Math.max(1, Math.min(50, Number(req.body?.annualCapPct ?? workspace.defaultAnnualCapPct ?? 15)));
      const acvCents = Math.round(acvDollars * 100);
      const annualCapCents = Math.round(acvCents * (annualCapPct / 100));

      if (companyName.length < 2) return res.status(400).json({ error: 'Company name is required.' });
      if (contactName.length < 2) return res.status(400).json({ error: 'Contact name is required.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return res.status(400).json({ error: 'Valid contact email is required.' });

      const customer = await store.createCustomer({
        workspaceId: workspace.id,
        companyName: companyName.slice(0, 100),
        contactName: contactName.slice(0, 80),
        contactEmail,
        stripeCustomerId: String(req.body?.stripeCustomerId || '').trim().slice(0, 80),
        acvCents,
        renewalDate: String(req.body?.renewalDate || '').slice(0, 20),
        renewalTargetCents: Math.round(renewalTargetDollars * 100),
        annualCapCents,
        referenceEligible: req.body?.referenceEligible !== false,
        referenceCooldownDays: Math.max(14, Math.min(365, Number(req.body?.referenceCooldownDays ?? 90) || 90))
      });

      return res.status(201).json({
        customer: {
          ...customer,
          portalUrl: `${config.appUrl}/#portal/${customer.magicToken}`,
          referenceStatus: getReferenceCooldownStatus(customer)
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/send-link', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer not found.' });

      const portalUrl = `${config.appUrl}/#portal/${customer.magicToken}`;
      const renewalTargetDollars = Math.round(customer.renewalTargetCents / 100).toLocaleString();

      const emailResult = await emailService.sendCustomerMagicLink({
        to: customer.contactEmail,
        contactName: customer.contactName,
        workspaceName: workspace.name,
        portalUrl,
        renewalTargetDollars
      });

      await store.logRoutingDelivery({
        workspaceId: workspace.id,
        channel: 'customer_magic_link',
        targetLabel: `${customer.contactName} <${customer.contactEmail}>`,
        status: emailResult.mode === 'resend' ? 'sent_resend' : 'sent_local',
        payloadPreview: `Renewal Bounty Portal link sent (target $${renewalTargetDollars})`
      });

      return res.json({ ok: true, portalUrl, emailDelivery: emailResult });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/reference-calls', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer not found.' });

      const status = getReferenceCooldownStatus(customer);
      if (!status.eligible && req.body?.forceOverride !== true) {
        return res.status(409).json({
          error: `Reference burnout protection active: ${status.reason}.`,
          code: 'REFERENCE_COOLDOWN_ACTIVE',
          referenceStatus: status
        });
      }

      const prospectCompany = String(req.body?.prospectCompany || '').trim();
      const influencedArrDollars = Math.max(0, Number(req.body?.influencedArrDollars || 0));
      if (prospectCompany.length < 2) return res.status(400).json({ error: 'Prospect company name is required.' });

      const call = await store.createReferenceCall({
        workspaceId: workspace.id,
        customerId: customer.id,
        prospectCompany: prospectCompany.slice(0, 100),
        influencedArrCents: Math.round(influencedArrDollars * 100),
        notes: String(req.body?.notes || '').trim().slice(0, 400)
      });

      return res.status(201).json({ referenceCall: call });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

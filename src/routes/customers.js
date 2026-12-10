import express from 'express';
import { getPlan, isPaidPlan } from '../data/plans.js';
import { getReferenceCooldownStatus } from '../services/compliance.js';

const VALID_NOTE_CATEGORIES = new Set(['crm', 'ap_ar', 'renewal', 'marketing', 'general']);

export function createCustomersRouter({ config, store, requireAuth, emailService, fulfillmentService }) {
  const router = express.Router();

  function buildPortalUrl(workspace, magicToken) {
    if (workspace.customDomain && isPaidPlan(workspace.plan)) {
      return `https://${workspace.customDomain}/#portal/${magicToken}`;
    }
    return `${config.appUrl}/#portal/${magicToken}`;
  }

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const [customers, referenceCalls, instruments, notes, assets] = await Promise.all([
        store.listCustomers(workspace.id),
        store.listReferenceCalls(workspace.id),
        store.listInstruments(workspace.id),
        store.listCustomerNotes(workspace.id),
        store.listCustomerAssets(workspace.id)
      ]);
      const enriched = customers.map((c) => {
        const renewalProgressPct =
          c.renewalTargetCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.renewalTargetCents) * 100)) : 0;
        const capUsedPct =
          c.annualCapCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.annualCapCents) * 100)) : 0;
        const custInstruments = instruments.filter((i) => i.customerId === c.id);
        const custNotes = notes.filter((n) => n.customerId === c.id);
        const custAssets = assets.filter((a) => a.customerId === c.id);
        const nowMs = Date.now();
        const activeCustInstruments = custInstruments.filter(
          (i) =>
            (i.status === 'issued' || i.status === 'partially_redeemed') &&
            !(i.expiresAt && new Date(i.expiresAt).getTime() <= nowMs)
        );
        return {
          ...c,
          renewalProgressPct,
          capUsedPct,
          activeInstrumentCount: activeCustInstruments.length,
          openCreditBalanceCents: activeCustInstruments.reduce((s, i) => s + Number(i.remainingCents || 0), 0),
          noteCount: custNotes.length,
          assetCount: custAssets.length,
          portalUrl: buildPortalUrl(workspace, c.magicToken),
          referenceStatus: getReferenceCooldownStatus(c)
        };
      });
      const totalInfluencedArrCents = referenceCalls.reduce((sum, r) => sum + r.influencedArrCents, 0);
      return res.json({ customers: enriched, referenceCalls, totalInfluencedArrCents });
    } catch (err) {
      return next(err);
    }
  });

  // Full Customer Profile detail (timeline, notes, tracked instruments, uploaded assets)
  router.get('/:id', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer profile not found.' });

      const [submissions, instruments, notes, assets] = await Promise.all([
        store.listSubmissions(workspace.id, { customerId: customer.id }),
        store.listInstruments(workspace.id, { customerId: customer.id }),
        store.listCustomerNotes(workspace.id, { customerId: customer.id }),
        store.listCustomerAssets(workspace.id, { customerId: customer.id })
      ]);

      return res.json({
        customer: {
          ...customer,
          portalUrl: buildPortalUrl(workspace, customer.magicToken),
          referenceStatus: getReferenceCooldownStatus(customer)
        },
        submissions,
        instruments,
        notes,
        assets
      });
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
          error: `Your ${plan.name} plan includes up to ${plan.customerLimit} customer profiles. Upgrade to add more.`,
          code: 'CUSTOMER_LIMIT_REACHED'
        });
      }

      const companyName = String(req.body?.companyName || '').trim();
      const contactName = String(req.body?.contactName || '').trim();
      const contactEmail = String(req.body?.contactEmail || '').trim().toLowerCase();
      const rawAcv = Number(req.body?.acvDollars ?? 1800);
      const rawTarget = Number(req.body?.renewalTargetDollars ?? 150);
      const rawCap = Number(req.body?.annualCapPct ?? workspace.defaultAnnualCapPct ?? 15);
      if (!Number.isFinite(rawAcv) || rawAcv < 0 || !Number.isFinite(rawTarget) || rawTarget < 0 || !Number.isFinite(rawCap)) {
        return res.status(400).json({ error: 'Spend, reward goal, and annual cap must be valid numbers.' });
      }
      const acvDollars = Math.max(0, rawAcv);
      const renewalTargetDollars = Math.max(0, rawTarget);
      const annualCapPct = Math.max(1, Math.min(50, rawCap));
      const acvCents = Math.round(acvDollars * 100);
      const annualCapCents = Math.round(acvCents * (annualCapPct / 100));

      if (companyName.length < 2) return res.status(400).json({ error: 'Company or group name is required.' });
      if (contactName.length < 2) return res.status(400).json({ error: 'Contact name is required.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return res.status(400).json({ error: 'Valid contact email is required.' });

      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags.map((t) => String(t).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
        : String(req.body?.tags || '')
            .split(',')
            .map((t) => t.trim().slice(0, 32))
            .filter(Boolean)
            .slice(0, 8);

      const customer = await store.createCustomer({
        workspaceId: workspace.id,
        companyName: companyName.slice(0, 100),
        contactName: contactName.slice(0, 80),
        contactEmail,
        phone: String(req.body?.phone || '').trim().slice(0, 32),
        tier: String(req.body?.tier || 'Regular').trim().slice(0, 32),
        tags,
        crmExternalId: String(req.body?.crmExternalId || '').trim().slice(0, 80),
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
          portalUrl: buildPortalUrl(workspace, customer.magicToken),
          referenceStatus: getReferenceCooldownStatus(customer)
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Update customer profile, tags, tier, or points balance
  router.patch('/:id', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const existing = await store.getCustomer(workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Customer profile not found.' });

      const patch = {};
      if (req.body?.companyName !== undefined) patch.companyName = String(req.body.companyName).trim().slice(0, 100);
      if (req.body?.contactName !== undefined) patch.contactName = String(req.body.contactName).trim().slice(0, 80);
      if (req.body?.phone !== undefined) patch.phone = String(req.body.phone).trim().slice(0, 32);
      if (req.body?.tier !== undefined) patch.tier = String(req.body.tier).trim().slice(0, 32);
      if (req.body?.crmExternalId !== undefined) patch.crmExternalId = String(req.body.crmExternalId).trim().slice(0, 80);
      if (req.body?.renewalDate !== undefined) patch.renewalDate = String(req.body.renewalDate).trim().slice(0, 20);
      if (req.body?.pointsAdjustment !== undefined) {
        const delta = Math.round(Number(req.body.pointsAdjustment) || 0);
        patch.pointsBalance = Math.max(0, Number(existing.pointsBalance || 0) + delta);
        if (delta > 0) patch.lifetimePoints = Number(existing.lifetimePoints || 0) + delta;
      }
      if (req.body?.tags !== undefined) {
        patch.tags = Array.isArray(req.body.tags)
          ? req.body.tags.map((t) => String(t).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
          : String(req.body.tags)
              .split(',')
              .map((t) => t.trim().slice(0, 32))
              .filter(Boolean)
              .slice(0, 8);
      }

      const updated = await store.updateCustomer(workspace.id, existing.id, patch);
      return res.json({ customer: updated });
    } catch (err) {
      return next(err);
    }
  });

  // Add CRM / AP-AR / Renewal Note with optional webhook dispatch to Finance or CRM
  router.post('/:id/notes', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer profile not found.' });

      const category = VALID_NOTE_CATEGORIES.has(req.body?.category) ? req.body.category : 'crm';
      const body = String(req.body?.body || '').trim();
      if (body.length < 3 || body.length > 1000) {
        return res.status(400).json({ error: 'Note must be 3 to 1,000 characters.' });
      }

      const invoiceRef = String(req.body?.invoiceRef || '').trim().slice(0, 80);
      const creditNoteCode = String(req.body?.creditNoteCode || '').trim().toUpperCase().slice(0, 40);
      const dispatchTarget = String(req.body?.dispatchTo || '').trim().toLowerCase(); // 'crm' | 'ap_ar' | ''

      let routedTo = '';
      let routedStatus = 'internal';

      if (dispatchTarget === 'crm' || dispatchTarget === 'ap_ar') {
        routedTo = dispatchTarget === 'ap_ar' ? 'AP/AR Finance' : 'CRM';
        const webhookUrl = dispatchTarget === 'ap_ar' ? workspace.aparWebhookUrl : workspace.crmWebhookUrl;
        if (fulfillmentService) {
          const delivery = await fulfillmentService.dispatchSafeWebhook({
            workspace,
            submissionId: null,
            url: webhookUrl,
            channel: dispatchTarget === 'ap_ar' ? 'ap_ar_note' : 'crm_note',
            targetLabel: `${routedTo} (${customer.companyName})`,
            signWithSecret: workspace.usageWebhookSecret,
            payloadObj: {
              event: dispatchTarget === 'ap_ar' ? 'vouchdrop.apar_renewal_note' : 'vouchdrop.crm_customer_note',
              workspace: workspace.name,
              customer: {
                id: customer.id,
                memberCode: customer.memberCode,
                companyName: customer.companyName,
                contactName: customer.contactName,
                contactEmail: customer.contactEmail,
                crmExternalId: customer.crmExternalId,
                renewalDate: customer.renewalDate
              },
              note: { category, body, invoiceRef, creditNoteCode, createdBy: user.name }
            }
          });
          routedStatus = delivery.status;
        }
      }

      const note = await store.createCustomerNote({
        workspaceId: workspace.id,
        customerId: customer.id,
        category,
        body,
        invoiceRef,
        creditNoteCode,
        routedTo,
        routedStatus,
        createdBy: user.name
      });

      return res.status(201).json({ note });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/send-link', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer not found.' });

      const portalUrl = buildPortalUrl(workspace, customer.magicToken);
      const renewalTargetDollars = Math.round(customer.renewalTargetCents / 100).toLocaleString();
      const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));

      const emailResult = await emailService.sendCustomerMagicLink({
        to: customer.contactEmail,
        contactName: customer.contactName,
        workspaceName: workspace.name,
        portalUrl,
        renewalTargetDollars,
        brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
      });

      await store.logRoutingDelivery({
        workspaceId: workspace.id,
        channel: 'customer_magic_link',
        targetLabel: `${customer.contactName} <${customer.contactEmail}>`,
        status: emailResult.mode === 'resend' ? 'sent_resend' : 'sent_local',
        payloadPreview: `Member Pass link sent (target $${renewalTargetDollars})`
      });

      return res.json({ ok: true, portalUrl, emailDelivery: emailResult });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/bulk-invite', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customerIds = Array.isArray(req.body?.customerIds) ? req.body.customerIds : [];
      const allCustomers = await store.listCustomers(workspace.id);
      const targets = (
        customerIds.length ? allCustomers.filter((c) => customerIds.includes(c.id)) : allCustomers
      ).slice(0, 50);

      const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
      let sentCount = 0;
      let failedCount = 0;
      for (const customer of targets) {
        const portalUrl = buildPortalUrl(workspace, customer.magicToken);
        const renewalTargetDollars = Math.round(customer.renewalTargetCents / 100).toLocaleString();
        try {
          await emailService.sendCustomerMagicLink({
            to: customer.contactEmail,
            contactName: customer.contactName,
            workspaceName: workspace.name,
            portalUrl,
            renewalTargetDollars,
            brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
          });
          sentCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      return res.json({ ok: true, sentCount, failedCount });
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
      const rawArr = Number(req.body?.influencedArrDollars || 0);
      const influencedArrDollars = Number.isFinite(rawArr) ? Math.max(0, rawArr) : 0;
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

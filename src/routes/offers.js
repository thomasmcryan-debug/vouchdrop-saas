import express from 'express';
import { isPaidPlan } from '../data/plans.js';
import { getDefaultMultiYearTerms } from '../data/templates.js';
import { requireRole } from '../middleware/auth.js';
import { buildOfferUrl, buildPortalUrl } from '../services/urlHelper.js';

function sanitizeMultiYearTerms(raw) {
  if (!Array.isArray(raw) || !raw.length) return getDefaultMultiYearTerms();
  return raw
    .slice(0, 4)
    .map((t) => ({
      years: Math.max(1, Math.min(5, Math.round(Number(t.years) || 1))),
      label: String(t.label || `${t.years || 1}-Year Renewal`).trim().slice(0, 64),
      termDiscountPct: Math.max(0, Math.min(40, Number(t.termDiscountPct || 0))),
      creditMultiplier: Math.max(1, Math.min(3, Number(t.creditMultiplier || 1))),
      bonusPerk: String(t.bonusPerk || '').trim().slice(0, 160)
    }))
    .sort((a, b) => a.years - b.years);
}

export function createOffersRouter({ config, store, requireAuth, emailService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customerId = req.query.customerId ? String(req.query.customerId) : null;
      const [offers, upgradeClaims] = await Promise.all([
        store.listRenewalOffers(workspace.id, { customerId }),
        store.listUpgradeClaims(workspace.id, { customerId })
      ]);
      const enrichedOffers = offers.map((o) => ({
        ...o,
        offerUrl: buildOfferUrl(config, workspace, o.offerToken)
      }));
      return res.json({
        offers: enrichedOffers,
        upgradeClaims,
        upgradeCatalog: workspace.upgradeCatalog || []
      });
    } catch (err) {
      return next(err);
    }
  });

  // Create a personalized 1-click Earned-Discount & Multi-Year Renewal Offer link
  router.post('/', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const customerId = String(req.body?.customerId || '').trim();
      const customer = await store.getCustomer(workspace.id, customerId);
      if (!customer) return res.status(404).json({ error: 'Company account not found.' });

      const contractValueCents =
        req.body?.contractValueDollars !== undefined && req.body?.contractValueDollars !== ''
          ? Math.max(0, Math.round(Number(req.body.contractValueDollars) * 100))
          : Number(customer.acvCents || 2400000);
      const maxDiscountCents =
        req.body?.maxDiscountDollars !== undefined && req.body?.maxDiscountDollars !== ''
          ? Math.max(0, Math.round(Number(req.body.maxDiscountDollars) * 100))
          : Number(customer.renewalTargetCents || Math.round(contractValueCents * 0.1));
      const requiredActivities = Math.max(1, Math.min(10, Math.round(Number(req.body?.requiredActivities || 2))));
      const renewalDate = String(req.body?.renewalDate || customer.renewalDate || '').trim().slice(0, 20);
      const title =
        String(req.body?.title || '').trim().slice(0, 120) ||
        `${customer.companyName} Earned Renewal Credit Offer`;
      const personalNote = String(req.body?.personalNote || '').trim().slice(0, 800);
      const selectedBountyIds = Array.isArray(req.body?.selectedBountyIds)
        ? req.body.selectedBountyIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 12)
        : [];
      const multiYearTerms = sanitizeMultiYearTerms(req.body?.multiYearTerms);
      const expiresDays = Math.max(
        7,
        Math.min(365, Math.round(Number(req.body?.expiresDays ?? req.body?.expiresInDays ?? 60)))
      );
      const expiresAt = new Date(Date.now() + expiresDays * 86400 * 1000).toISOString();

      const offer = await store.createRenewalOffer({
        workspaceId: workspace.id,
        customerId: customer.id,
        title,
        renewalDate,
        contractValueCents,
        maxDiscountCents,
        requiredActivities,
        selectedBountyIds,
        multiYearTerms,
        personalNote,
        expiresAt,
        createdBy: user.name
      });

      const offerUrl = buildOfferUrl(config, workspace, offer.offerToken);
      const paid = isPaidPlan(workspace.plan);
      let emailed = false;
      let emailDeliveryMode = 'skipped';

      if (req.body?.sendEmail && emailService && customer.contactEmail) {
        await emailService
          .sendRenewalOfferEmail({
            to: customer.contactEmail,
            contactName: customer.contactName,
            companyName: customer.companyName,
            workspaceName: workspace.name,
            title: offer.title,
            renewalDate: offer.renewalDate,
            contractDollars: Math.round(offer.contractValueCents / 100).toLocaleString(),
            maxDiscountDollars: Math.round(offer.maxDiscountCents / 100).toLocaleString(),
            requiredActivities: offer.requiredActivities,
            personalNote: offer.personalNote,
            offerUrl,
            brand: {
              whiteLabel: Boolean(paid && workspace.whiteLabelEnabled),
              logoUrl: paid ? workspace.logoUrl : '',
              brandColor: workspace.brandColor
            }
          })
          .then((resMail) => {
            emailed = Boolean(resMail?.ok);
            emailDeliveryMode = resMail?.mode || 'local';
          })
          .catch(() => {
            emailDeliveryMode = 'error';
          });
      }

      return res.status(201).json({
        offer: {
          ...offer,
          customerCompany: customer.companyName,
          customerContact: customer.contactName,
          customerEmail: customer.contactEmail,
          offerUrl
        },
        offerUrl,
        emailed,
        emailDeliveryMode
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const patch = {};
      if (['active', 'accepted', 'expired'].includes(req.body?.status)) patch.status = req.body.status;
      if (req.body?.selectedTermYears !== undefined) {
        patch.selectedTermYears = Math.max(1, Math.min(5, Math.round(Number(req.body.selectedTermYears) || 1)));
      }
      if (req.body?.personalNote !== undefined) patch.personalNote = String(req.body.personalNote || '').slice(0, 800);
      if (Array.isArray(req.body?.multiYearTerms)) patch.multiYearTerms = sanitizeMultiYearTerms(req.body.multiYearTerms);

      const updated = await store.updateRenewalOffer(workspace.id, req.params.id, patch);
      if (!updated) return res.status(404).json({ error: 'Renewal offer not found.' });
      return res.json({ offer: { ...updated, offerUrl: buildOfferUrl(config, workspace, updated.offerToken) } });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const ok = await store.deleteRenewalOffer(req.auth.workspace.id, req.params.id);
      if (!ok) return res.status(404).json({ error: 'Renewal offer not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  // Fulfill or decline a customer's non-tangible upgrade claim (seats, usage, add-ons, SLA)
  router.patch('/upgrades/:claimId', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const status = ['requested', 'provisioned', 'declined'].includes(req.body?.status) ? req.body.status : null;
      if (!status) return res.status(400).json({ error: 'Status must be requested, provisioned, or declined.' });
      const fulfillmentNote = String(req.body?.fulfillmentNote || '').trim().slice(0, 400);

      const updated = await store.updateUpgradeClaim(workspace.id, req.params.claimId, {
        status,
        fulfillmentNote: fulfillmentNote || (status === 'provisioned' ? `Provisioned by ${user.name}` : ''),
        fulfilledAt: status === 'provisioned' ? new Date().toISOString() : null
      });
      if (!updated) return res.status(404).json({ error: 'Upgrade claim not found.' });

      if (status === 'provisioned' && emailService) {
        const cust = await store.getCustomer(workspace.id, updated.customerId);
        if (cust?.contactEmail) {
          const paid = isPaidPlan(workspace.plan);
          await emailService
            .sendUpgradeFulfilledEmail({
              to: cust.contactEmail,
              contactName: cust.contactName,
              workspaceName: workspace.name,
              upgradeTitle: updated.title,
              fulfillmentNote: updated.fulfillmentNote,
              portalUrl: buildPortalUrl(config, workspace, cust.magicToken),
              brand: {
                whiteLabel: Boolean(paid && workspace.whiteLabelEnabled),
                logoUrl: paid ? workspace.logoUrl : '',
                brandColor: workspace.brandColor
              }
            })
            .catch(() => {});
        }
      }

      return res.json({ ok: true, claim: updated });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

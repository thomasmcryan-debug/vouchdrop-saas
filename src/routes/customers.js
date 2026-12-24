import express from 'express';
import { getPlan, isPaidPlan } from '../data/plans.js';
import { getReferenceCooldownStatus } from '../services/compliance.js';
import { computeMemberTier } from '../services/fulfillment.js';
import { buildPortalUrl } from '../services/urlHelper.js';
import { requireRole } from '../middleware/auth.js';
import { createMagicToken } from '../../db/store.js';

const VALID_NOTE_CATEGORIES = new Set(['crm', 'ap_ar', 'renewal', 'marketing', 'general']);

function parseCsvLines(csvText) {
  const lines = String(csvText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];

  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"' && inQuotes) {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const firstCells = splitRow(lines[0]).map((c) => c.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const hasHeader = firstCells.some((c) => ['email', 'contactemail', 'name', 'contactname', 'company', 'companyname'].includes(c));
  const headers = hasHeader ? firstCells : ['name', 'email', 'company', 'annual_spend', 'reward_goal', 'tier'];
  const startIdx = hasHeader ? 1 : 0;

  const rows = [];
  for (let i = startIdx; i < lines.length; i += 1) {
    const cells = splitRow(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] || '';
    });
    rows.push({
      contactName: obj.name || obj.contactname || obj.contact_name || '',
      contactEmail: obj.email || obj.contactemail || obj.contact_email || '',
      companyName: obj.company || obj.companyname || obj.company_name || '',
      phone: obj.phone || '',
      acvDollars: Number(obj.annual_spend || obj.annualspend || obj.acv || obj.acvdollars || 1200) || 1200,
      renewalTargetDollars: Number(obj.reward_goal || obj.rewardgoal || obj.renewaltarget || 100) || 100,
      tier: obj.tier || 'Regular',
      tags: obj.tags || ''
    });
  }
  return rows;
}

export function createCustomersRouter({ config, store, requireAuth, emailService, fulfillmentService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const hasPaginationParams =
        req.query.page !== undefined ||
        req.query.limit !== undefined ||
        (req.query.search && String(req.query.search).trim() !== '') ||
        (req.query.tier && String(req.query.tier).trim() !== '' && String(req.query.tier).trim().toLowerCase() !== 'all');

      const [customerResult, referenceCalls, instruments, notes, assets] = await Promise.all([
        hasPaginationParams && typeof store.listCustomersPaginated === 'function'
          ? store.listCustomersPaginated(workspace.id, {
              page: Number(req.query.page || 1),
              limit: Number(req.query.limit || 50),
              search: String(req.query.search || ''),
              tier: String(req.query.tier || '')
            })
          : store.listCustomers(workspace.id).then((items) => ({
              items,
              total: items.length,
              page: 1,
              limit: Math.max(items.length, 1),
              totalPages: 1
            })),
        store.listReferenceCalls(workspace.id),
        store.listInstruments(workspace.id),
        store.listCustomerNotes(workspace.id),
        store.listCustomerAssets(workspace.id)
      ]);

      const nowMs = Date.now();
      const instByCustomer = new Map();
      for (const i of instruments) {
        if (!instByCustomer.has(i.customerId)) instByCustomer.set(i.customerId, []);
        instByCustomer.get(i.customerId).push(i);
      }
      const noteCountByCustomer = new Map();
      for (const n of notes) {
        noteCountByCustomer.set(n.customerId, (noteCountByCustomer.get(n.customerId) || 0) + 1);
      }
      const assetCountByCustomer = new Map();
      for (const a of assets) {
        assetCountByCustomer.set(a.customerId, (assetCountByCustomer.get(a.customerId) || 0) + 1);
      }

      const enriched = customerResult.items.map((c) => {
        const renewalProgressPct =
          c.renewalTargetCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.renewalTargetCents) * 100)) : 0;
        const capUsedPct =
          c.annualCapCents > 0 ? Math.min(100, Math.round((c.creditsEarnedCents / c.annualCapCents) * 100)) : 0;
        const custInstruments = instByCustomer.get(c.id) || [];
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
          noteCount: noteCountByCustomer.get(c.id) || 0,
          assetCount: assetCountByCustomer.get(c.id) || 0,
          portalUrl: buildPortalUrl(config, workspace, c.magicToken),
          referenceStatus: getReferenceCooldownStatus(c)
        };
      });
      const totalInfluencedArrCents = referenceCalls.reduce((sum, r) => sum + r.influencedArrCents, 0);
      return res.json({
        customers: enriched,
        pagination: {
          page: customerResult.page,
          limit: customerResult.limit,
          total: customerResult.total,
          totalPages: customerResult.totalPages,
          hasMore: customerResult.page < customerResult.totalPages
        },
        referenceCalls,
        totalInfluencedArrCents
      });
    } catch (err) {
      return next(err);
    }
  });

  // Bulk CSV / JSON Member Import (up to 500 rows per batch, respects plan customerLimit)
  router.post('/import', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const plan = getPlan(workspace.plan);
      const existing = await store.listCustomers(workspace.id);
      const existingByEmail = new Map(existing.map((c) => [c.contactEmail.toLowerCase(), c]));
      const updateExisting = Boolean(req.body?.updateExisting);

      const rawRows = Array.isArray(req.body?.rows)
        ? req.body.rows
        : typeof req.body?.csvText === 'string'
          ? parseCsvLines(req.body.csvText)
          : [];
      if (!rawRows.length) {
        return res.status(400).json({ error: 'Provide CSV text or a non-empty rows array to import.' });
      }

      const batch = rawRows.slice(0, 500);
      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      const errors = [];
      let currentTotal = existing.length;

      for (let i = 0; i < batch.length; i += 1) {
        const r = batch[i] || {};
        const contactEmail = String(r.contactEmail || r.email || '').trim().toLowerCase();
        const contactName = String(r.contactName || r.name || '').trim();
        const companyName = String(r.companyName || r.company || contactName || 'Club Member').trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
          skippedCount += 1;
          errors.push(`Row ${i + 1}: invalid email "${contactEmail || '(blank)'}"`);
          continue;
        }
        if (contactName.length < 2) {
          skippedCount += 1;
          errors.push(`Row ${i + 1}: name required for ${contactEmail}`);
          continue;
        }

        const existingCust = existingByEmail.get(contactEmail);
        const acvCents = Math.max(0, Math.round((Number(r.acvDollars ?? 1200) || 1200) * 100));
        const renewalTargetCents = Math.max(0, Math.round((Number(r.renewalTargetDollars ?? 100) || 100) * 100));
        const annualCapPct = Math.max(1, Math.min(50, Number(workspace.defaultAnnualCapPct || 15)));
        const annualCapCents = Math.max(1000, Math.round(acvCents * (annualCapPct / 100)));
        const tags = Array.isArray(r.tags)
          ? r.tags.map((t) => String(t).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
          : String(r.tags || '')
              .split(/[;|,]/)
              .map((t) => t.trim().slice(0, 32))
              .filter(Boolean)
              .slice(0, 8);

        if (existingCust) {
          if (updateExisting) {
            await store.updateCustomer(workspace.id, existingCust.id, {
              contactName: contactName.slice(0, 80),
              companyName: companyName.slice(0, 100),
              phone: String(r.phone || existingCust.phone || '').slice(0, 32),
              tier: String(r.tier || existingCust.tier || 'Regular').slice(0, 32),
              acvCents,
              renewalTargetCents,
              ...(tags.length ? { tags } : {})
            });
            updatedCount += 1;
          } else {
            skippedCount += 1;
          }
          continue;
        }

        if (currentTotal >= plan.customerLimit) {
          skippedCount += 1;
          errors.push(`Row ${i + 1}: reached ${plan.name} plan limit (${plan.customerLimit} members).`);
          continue;
        }

        const created = await store.createCustomer({
          workspaceId: workspace.id,
          companyName: companyName.slice(0, 100),
          contactName: contactName.slice(0, 80),
          contactEmail,
          phone: String(r.phone || '').slice(0, 32),
          tier: String(r.tier || 'Regular').slice(0, 32),
          tags,
          acvCents,
          renewalTargetCents,
          annualCapCents
        });
        existingByEmail.set(contactEmail, created);
        currentTotal += 1;
        importedCount += 1;
      }

      return res.status(201).json({
        ok: true,
        importedCount,
        updatedCount,
        skippedCount,
        errors: errors.slice(0, 25)
      });
    } catch (err) {
      return next(err);
    }
  });

  // Paginated & targeted bulk invites (removes 50 hard cap, supports neverInvitedOnly & selection)
  router.post('/bulk-invite', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customerIds = Array.isArray(req.body?.customerIds) ? req.body.customerIds : [];
      const neverInvitedOnly = Boolean(req.body?.neverInvitedOnly);
      const offset = Math.max(0, Math.round(Number(req.body?.offset || 0)));
      const batchSize = Math.max(1, Math.min(200, Math.round(Number(req.body?.batchSize || 100))));

      const allCustomers = await store.listCustomers(workspace.id);
      let pool = customerIds.length ? allCustomers.filter((c) => customerIds.includes(c.id)) : allCustomers;
      if (neverInvitedOnly) {
        pool = pool.filter((c) => !c.lastInvitedAt);
      }

      const targets = pool.slice(offset, offset + batchSize);
      const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
      let sentCount = 0;
      let failedCount = 0;

      // Process in parallel chunks of 5 for throughput without overwhelming Resend
      for (let i = 0; i < targets.length; i += 5) {
        const chunk = targets.slice(i, i + 5);
        await Promise.all(
          chunk.map(async (customer) => {
            const portalUrl = buildPortalUrl(config, workspace, customer.magicToken);
            const renewalTargetDollars = Math.round(customer.renewalTargetCents / 100).toLocaleString();
            try {
              await emailService.sendCustomerMagicLink({
                to: customer.contactEmail,
                contactName: customer.contactName,
                workspaceName: workspace.name,
                portalUrl,
                renewalTargetDollars,
                businessType: workspace.businessType,
                brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
              });
              await store.updateCustomer(workspace.id, customer.id, { lastInvitedAt: new Date().toISOString() }).catch(() => {});
              sentCount += 1;
            } catch {
              failedCount += 1;
            }
          })
        );
      }

      const nextOffset = offset + targets.length;
      return res.json({
        ok: true,
        sentCount,
        failedCount,
        totalTargets: pool.length,
        nextOffset,
        hasMore: nextOffset < pool.length
      });
    } catch (err) {
      return next(err);
    }
  });

  // Full Company Account Profile detail (timeline, stakeholders, offers, upgrades, VoC, notes, tracked credit notes, assets)
  router.get('/:id', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer profile not found.' });

      const [submissions, instruments, notes, assets, contacts, offers, upgradeClaims, vocItems] = await Promise.all([
        store.listSubmissions(workspace.id, { customerId: customer.id }),
        store.listInstruments(workspace.id, { customerId: customer.id }),
        store.listCustomerNotes(workspace.id, { customerId: customer.id }),
        store.listCustomerAssets(workspace.id, { customerId: customer.id }),
        typeof store.listAccountContacts === 'function'
          ? store.listAccountContacts(workspace.id, { customerId: customer.id })
          : Promise.resolve([]),
        typeof store.listRenewalOffers === 'function'
          ? store.listRenewalOffers(workspace.id, { customerId: customer.id })
          : Promise.resolve([]),
        typeof store.listUpgradeClaims === 'function'
          ? store.listUpgradeClaims(workspace.id, { customerId: customer.id })
          : Promise.resolve([]),
        typeof store.listVocFeedback === 'function'
          ? store.listVocFeedback(workspace.id, { customerId: customer.id })
          : Promise.resolve([])
      ]);

      return res.json({
        customer: {
          ...customer,
          portalUrl: buildPortalUrl(config, workspace, customer.magicToken),
          referenceStatus: getReferenceCooldownStatus(customer)
        },
        contacts: contacts.map((ct) => ({
          ...ct,
          portalUrl: buildPortalUrl(config, workspace, ct.magicToken)
        })),
        offers,
        upgradeClaims,
        vocItems,
        submissions,
        instruments,
        notes,
        assets: assets.map((a) => ({
          ...a,
          dataUrl: undefined,
          hasImage: Boolean(a.dataUrl),
          imageUrl: a.dataUrl ? `/api/assets/${a.id}/image` : a.externalUrl || ''
        }))
      });
    } catch (err) {
      return next(err);
    }
  });

  // Multi-Contact Company Stakeholders (Champion, Executive Sponsor, AP/Finance, Technical)
  router.get('/:id/contacts', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Company account not found.' });
      const contacts = await store.listAccountContacts(workspace.id, { customerId: customer.id });
      return res.json({
        contacts: contacts.map((ct) => ({
          ...ct,
          portalUrl: buildPortalUrl(config, workspace, ct.magicToken)
        }))
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/contacts', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Company account not found.' });

      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const title = String(req.body?.title || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const contactRole = ['champion', 'executive', 'finance_ap', 'technical'].includes(req.body?.contactRole)
        ? req.body.contactRole
        : 'champion';

      if (name.length < 2) return res.status(400).json({ error: 'Stakeholder name must be at least 2 characters.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Provide a valid stakeholder email.' });

      const created = await store.createAccountContact({
        workspaceId: workspace.id,
        customerId: customer.id,
        name,
        email,
        title,
        contactRole,
        phone
      });
      return res.status(201).json({
        contact: {
          ...created,
          portalUrl: buildPortalUrl(config, workspace, created.magicToken)
        }
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  router.delete('/:id/contacts/:contactId', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const ok = await store.deleteAccountContact(req.auth.workspace.id, req.params.id, req.params.contactId);
      if (!ok) return res.status(404).json({ error: 'Stakeholder not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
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
          portalUrl: buildPortalUrl(config, workspace, customer.magicToken),
          referenceStatus: getReferenceCooldownStatus(customer)
        }
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Full customer profile update (including ACV, caps, email, reference settings, and pass token rotation)
  router.patch('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const existing = await store.getCustomer(workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Customer profile not found.' });

      const patch = {};
      if (req.body?.companyName !== undefined) patch.companyName = String(req.body.companyName).trim().slice(0, 100);
      if (req.body?.contactName !== undefined) patch.contactName = String(req.body.contactName).trim().slice(0, 80);
      if (req.body?.contactEmail !== undefined) {
        const email = String(req.body.contactEmail || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Provide a valid contact email address.' });
        }
        patch.contactEmail = email;
      }
      if (req.body?.phone !== undefined) patch.phone = String(req.body.phone).trim().slice(0, 32);
      if (req.body?.tier !== undefined) patch.tier = String(req.body.tier).trim().slice(0, 32);
      if (req.body?.crmExternalId !== undefined) patch.crmExternalId = String(req.body.crmExternalId).trim().slice(0, 80);
      if (req.body?.stripeCustomerId !== undefined) patch.stripeCustomerId = String(req.body.stripeCustomerId).trim().slice(0, 80);
      if (req.body?.renewalDate !== undefined) patch.renewalDate = String(req.body.renewalDate).trim().slice(0, 20);
      if (req.body?.acvDollars !== undefined) {
        const v = Number(req.body.acvDollars);
        if (Number.isFinite(v) && v >= 0) patch.acvCents = Math.round(v * 100);
      } else if (req.body?.acvCents !== undefined) {
        const v = Number(req.body.acvCents);
        if (Number.isFinite(v) && v >= 0) patch.acvCents = Math.round(v);
      }
      if (req.body?.annualCapDollars !== undefined) {
        const v = Number(req.body.annualCapDollars);
        if (Number.isFinite(v) && v >= 0) patch.annualCapCents = Math.round(v * 100);
      } else if (req.body?.annualCapCents !== undefined) {
        const v = Number(req.body.annualCapCents);
        if (Number.isFinite(v) && v >= 0) patch.annualCapCents = Math.round(v);
      }
      if (req.body?.renewalTargetDollars !== undefined) {
        const v = Number(req.body.renewalTargetDollars);
        if (Number.isFinite(v) && v >= 0) patch.renewalTargetCents = Math.round(v * 100);
      } else if (req.body?.renewalTargetCents !== undefined) {
        const v = Number(req.body.renewalTargetCents);
        if (Number.isFinite(v) && v >= 0) patch.renewalTargetCents = Math.round(v);
      }
      if (req.body?.referenceEligible !== undefined) {
        patch.referenceEligible = Boolean(req.body.referenceEligible);
      }
      if (req.body?.referenceCooldownDays !== undefined) {
        patch.referenceCooldownDays = Math.max(14, Math.min(365, Math.round(Number(req.body.referenceCooldownDays) || 90)));
      }
      if (req.body?.rotateMagicToken === true) {
        patch.magicToken = createMagicToken();
      }
      if (req.body?.pointsAdjustment !== undefined) {
        const delta = Math.round(Number(req.body.pointsAdjustment) || 0);
        patch.pointsBalance = Math.max(0, Number(existing.pointsBalance || 0) + delta);
        if (delta > 0) {
          patch.lifetimePoints = Number(existing.lifetimePoints || 0) + delta;
          if (patch.tier === undefined) {
            patch.tier = computeMemberTier(patch.lifetimePoints, existing.tier, workspace.tierThresholds);
          }
        }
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
      return res.json({
        customer: {
          ...updated,
          portalUrl: buildPortalUrl(config, workspace, updated.magicToken),
          referenceStatus: getReferenceCooldownStatus(updated)
        }
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Delete customer profile (e.g., removing demo accounts or GDPR deletion)
  router.delete('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const ok = await store.deleteCustomer(req.auth.workspace.id, req.params.id);
      if (!ok) return res.status(404).json({ error: 'Customer profile not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  // Add CRM / AP-AR / Renewal Note with optional webhook dispatch to Finance or CRM
  router.post('/:id/notes', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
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

  router.post('/:id/send-link', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const customer = await store.getCustomer(workspace.id, req.params.id);
      if (!customer) return res.status(404).json({ error: 'Customer not found.' });

      const portalUrl = buildPortalUrl(config, workspace, customer.magicToken);
      const renewalTargetDollars = Math.round(customer.renewalTargetCents / 100).toLocaleString();
      const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));

      const emailResult = await emailService.sendCustomerMagicLink({
        to: customer.contactEmail,
        contactName: customer.contactName,
        workspaceName: workspace.name,
        portalUrl,
        renewalTargetDollars,
        businessType: workspace.businessType,
        brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
      });

      await store.updateCustomer(workspace.id, customer.id, { lastInvitedAt: new Date().toISOString() }).catch(() => {});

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

  router.post('/:id/reference-calls', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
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

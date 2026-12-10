import express from 'express';
import { isPaidPlan } from '../data/plans.js';
import { requireRole } from '../middleware/auth.js';
import { buildPortalUrl } from '../services/urlHelper.js';

const VALID_INSTRUMENTS = new Set(['shopify_discount', 'credit_note', 'store_voucher']);

function csvEscape(v) {
  let str = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function createInstrumentsRouter({ config, store, requireAuth, shopifyService, fulfillmentService, emailService }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const type = VALID_INSTRUMENTS.has(req.query.type) ? req.query.type : null;
      const customerId = req.query.customerId ? String(req.query.customerId) : null;
      const [instruments, exposure] = await Promise.all([
        store.listInstruments(workspace.id, { type, customerId }),
        shopifyService.computeExposureSummary(workspace)
      ]);
      return res.json({ instruments, exposure });
    } catch (err) {
      return next(err);
    }
  });

  // Export ledger for bookkeepers / CFOs (CSV or JSON) with optional status & date filtering
  router.get('/export', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const format = String(req.query.format || 'csv').toLowerCase();
      const statusFilter = String(req.query.status || '').trim().toLowerCase();
      const typeFilter = VALID_INSTRUMENTS.has(req.query.type) ? req.query.type : null;
      const fromTs = req.query.from ? new Date(String(req.query.from)).getTime() : 0;
      const toTs = req.query.to ? new Date(String(req.query.to)).getTime() + 86400 * 1000 : Number.MAX_SAFE_INTEGER;

      let instruments = await store.listInstruments(workspace.id, { type: typeFilter });
      instruments = instruments.filter((i) => {
        if (statusFilter && statusFilter !== 'all' && i.status !== statusFilter) return false;
        const issuedMs = new Date(i.issuedAt).getTime();
        if (Number.isFinite(fromTs) && fromTs > 0 && issuedMs < fromTs) return false;
        if (Number.isFinite(toTs) && issuedMs > toTs) return false;
        return true;
      });

      const rows = instruments.map((i) => {
        const amountCents = Number(i.amountCents || 0);
        const remainingCents = Number(i.remainingCents || 0);
        const redeemedCents = Math.max(0, amountCents - remainingCents);
        return {
          code: i.code,
          instrumentType: i.instrumentType,
          status: i.status,
          customerName: i.customerName || '',
          companyName: i.customerCompany || '',
          memberCode: i.customerMemberCode || '',
          amountDollars: (amountCents / 100).toFixed(2),
          remainingDollars: (remainingCents / 100).toFixed(2),
          redeemedDollars: (redeemedCents / 100).toFixed(2),
          discountPct: Number(i.discountPct || 0),
          invoiceRef: i.invoiceRef || '',
          orderRef: i.orderRef || '',
          provider: i.externalProvider || 'vouchdrop',
          issuedAt: i.issuedAt || '',
          redeemedAt: i.redeemedAt || '',
          expiresAt: i.expiresAt || '',
          memo: i.memo || ''
        };
      });

      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${workspace.slug}-ledger-export.json"`);
        return res.json({ workspace: workspace.name, exportedAt: new Date().toISOString(), count: rows.length, rows });
      }

      const headers = [
        'code',
        'instrumentType',
        'status',
        'customerName',
        'companyName',
        'memberCode',
        'amountDollars',
        'remainingDollars',
        'redeemedDollars',
        'discountPct',
        'invoiceRef',
        'orderRef',
        'provider',
        'issuedAt',
        'redeemedAt',
        'expiresAt',
        'memo'
      ];
      const csvLines = [headers.join(',')].concat(rows.map((r) => headers.map((h) => csvEscape(r[h])).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${workspace.slug}-ledger-export.csv"`);
      return res.send(csvLines.join('\n'));
    } catch (err) {
      return next(err);
    }
  });

  // Trigger pre-expiry reminder emails for active codes expiring within N days
  router.post('/expiry-reminders', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const withinDays = Math.max(1, Math.min(90, Number(req.body?.withinDays) || 14));
      const nowMs = Date.now();
      const cutoffMs = nowMs + withinDays * 86400 * 1000;
      const instruments = await store.listInstruments(workspace.id);
      const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));

      let sentCount = 0;
      let skippedCount = 0;
      const notifiedCodes = [];

      for (const inst of instruments) {
        if (inst.status !== 'issued' && inst.status !== 'partially_redeemed') continue;
        if (!inst.expiresAt || inst.expiryReminderSentAt) {
          skippedCount += 1;
          continue;
        }
        const expMs = new Date(inst.expiresAt).getTime();
        if (expMs <= nowMs || expMs > cutoffMs) continue;

        const cust = await store.getCustomer(workspace.id, inst.customerId);
        if (!cust || !cust.contactEmail) {
          skippedCount += 1;
          continue;
        }

        const portalUrl = buildPortalUrl(config, workspace, cust.magicToken);
        const remainingDollars = (Number(inst.remainingCents || inst.amountCents || 0) / 100).toFixed(2);
        const expiresDate = inst.expiresAt.slice(0, 10);
        if (emailService) {
          await emailService
            .sendExpiryReminderEmail({
              to: cust.contactEmail,
              contactName: cust.contactName,
              workspaceName: workspace.name,
              code: inst.code,
              remainingDollars,
              expiresDate,
              portalUrl,
              brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
            })
            .catch(() => {});
        }
        await store.updateInstrument(workspace.id, inst.id, { expiryReminderSentAt: new Date().toISOString() });
        sentCount += 1;
        notifiedCodes.push(inst.code);
      }

      return res.json({ ok: true, withinDays, sentCount, skippedCount, notifiedCodes });
    } catch (err) {
      return next(err);
    }
  });

  // Safe pre-redeem lookup for counter staff (shows customer name, balance, expiry, and history before burning)
  router.get('/:code', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const clean = String(req.params.code || '').trim().toUpperCase();
      const inst = await store.findInstrumentByCode(workspace.id, clean);
      if (!inst) return res.status(404).json({ error: `Code ${clean} not found.`, code: 'INSTRUMENT_NOT_FOUND' });

      const cust = await store.getCustomer(workspace.id, inst.customerId);
      const nowMs = Date.now();
      const expiresMs = inst.expiresAt ? new Date(inst.expiresAt).getTime() : null;
      const isExpired = Boolean(expiresMs && expiresMs <= nowMs) || inst.status === 'expired';
      const daysUntilExpiry = expiresMs ? Math.ceil((expiresMs - nowMs) / (86400 * 1000)) : null;

      return res.json({
        instrument: inst,
        customer: cust
          ? {
              id: cust.id,
              contactName: cust.contactName,
              companyName: cust.companyName,
              tier: cust.tier,
              memberCode: cust.memberCode,
              contactEmail: cust.contactEmail
            }
          : null,
        isExpired,
        daysUntilExpiry
      });
    } catch (err) {
      return next(err);
    }
  });

  // Directly issue a tracked Shopify discount code, Credit Note, or Store Voucher
  router.post('/', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const customerId = String(req.body?.customerId || '').trim();
      const customer = await store.getCustomer(workspace.id, customerId);
      if (!customer) return res.status(404).json({ error: 'Customer profile not found.' });

      const instrumentType = VALID_INSTRUMENTS.has(req.body?.instrumentType) ? req.body.instrumentType : 'credit_note';
      const amountDollars =
        req.body?.amountDollars === undefined || req.body?.amountDollars === '' ? 25 : Number(req.body.amountDollars);
      const discountPct =
        req.body?.discountPct === undefined || req.body?.discountPct === '' ? 0 : Number(req.body.discountPct);

      if (!Number.isFinite(amountDollars) || amountDollars < 0 || !Number.isFinite(discountPct) || discountPct < 0 || discountPct > 80) {
        return res.status(400).json({ error: 'Amount and discount percentage must be valid non-negative numbers.' });
      }
      if (amountDollars <= 0 && discountPct <= 0) {
        return res.status(400).json({ error: 'Provide a dollar amount or discount percentage greater than zero.' });
      }

      const invoiceRef = String(req.body?.invoiceRef || '').trim();
      const memo = String(req.body?.memo || '').trim();
      const expiresDays =
        req.body?.expiresDays !== undefined && req.body?.expiresDays !== '' ? Number(req.body.expiresDays) : null;

      const instrument = await shopifyService.issueInstrument({
        workspace,
        customer,
        instrumentType,
        amountCents: Math.round(amountDollars * 100),
        discountPct: instrumentType === 'credit_note' ? 0 : Math.round(discountPct),
        invoiceRef,
        memo: memo || `Issued by ${user.name}`,
        expiresDays
      });

      if (fulfillmentService) {
        await fulfillmentService.evaluateExposureAlert(workspace, user).catch(() => {});
      }

      return res.status(201).json({ instrument });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Redeem full or partial balance with strict validation and atomic tracking (all staff roles allowed)
  router.post('/:code/redeem', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      let amountCents = null;
      if (req.body?.amountDollars !== undefined && req.body?.amountDollars !== null && req.body?.amountDollars !== '') {
        const parsed = Number(req.body.amountDollars);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          return res.status(400).json({
            error: 'Partial redemption amount must be a positive number.',
            code: 'INVALID_REDEEM_AMOUNT'
          });
        }
        amountCents = Math.round(parsed * 100);
      }

      const updated = await shopifyService.redeemInstrument({
        workspace,
        code: req.params.code,
        amountCents,
        orderRef: String(req.body?.orderRef || ''),
        invoiceRef: String(req.body?.invoiceRef || ''),
        staffName: user.name
      });
      return res.json({ ok: true, instrument: updated });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Undo mistaken counter redemption within 7 days
  router.post('/:code/undo', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const updated = await shopifyService.undoRedemption({
        workspace,
        code: req.params.code,
        staffName: user.name
      });
      return res.json({ ok: true, instrument: updated });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Revoke unredeemed instrument with automatic customer credit rollback + Shopify deactivation
  router.post('/:code/revoke', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const result = await shopifyService.revokeInstrument({
        workspace,
        code: req.params.code,
        reason: String(req.body?.reason || 'Merchant override').slice(0, 120),
        staffName: user.name
      });
      return res.json({ ok: true, instrument: result.instrument, rolledBackCents: result.rolledBackCents });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  return router;
}

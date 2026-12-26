import express from 'express';
import { requireRole } from '../middleware/auth.js';
import { runExpirySweepForWorkspace } from '../services/expirySweep.js';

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
        const attributedRevenueCents = Number(i.attributedRevenueCents || 0);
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
          attributedRevenueDollars: (attributedRevenueCents / 100).toFixed(2),
          discountPct: Number(i.discountPct || 0),
          invoiceRef: i.invoiceRef || '',
          orderRef: i.orderRef || '',
          provider: i.externalProvider || 'sharedterm',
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
        'attributedRevenueDollars',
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

  // Trigger expiry status sweep & pre-expiry reminder emails for active codes expiring within N days
  router.post('/expiry-reminders', requireAuth, requireRole('owner', 'manager', 'finance'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const withinDays = Math.max(1, Math.min(90, Number(req.body?.withinDays) || 14));
      const result = await runExpirySweepForWorkspace({
        config,
        store,
        workspace,
        emailService,
        withinDays,
        sendReminders: true
      });
      return res.json({ ok: true, ...result });
    } catch (err) {
      return next(err);
    }
  });

  // Accounting-grade AP/AR Credit Memo payload for printable PDF / QuickBooks / Xero / NetSuite attachment
  router.get('/:code/memo', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const clean = String(req.params.code || '').trim().toUpperCase();
      const inst = await store.findInstrumentByCode(workspace.id, clean);
      if (!inst) return res.status(404).json({ error: `Credit code ${clean} not found.`, code: 'INSTRUMENT_NOT_FOUND' });

      const [cust, contacts, linkedSubmission] = await Promise.all([
        store.getCustomer(workspace.id, inst.customerId),
        typeof store.listAccountContacts === 'function'
          ? store.listAccountContacts(workspace.id, { customerId: inst.customerId })
          : Promise.resolve([]),
        inst.submissionId ? store.getSubmission(workspace.id, inst.submissionId) : Promise.resolve(null)
      ]);
      const linkedBounty =
        linkedSubmission?.bountyId ? await store.getBounty(workspace.id, linkedSubmission.bountyId) : null;
      const financeContacts = contacts.filter((c) => c.contactRole === 'finance_ap');

      const amountCents = Number(inst.amountCents || 0);
      const remainingCents = Number(inst.remainingCents || 0);
      const redeemedCents = Math.max(0, amountCents - remainingCents);

      return res.json({
        memo: {
          memoNumber: inst.code,
          instrumentType: inst.instrumentType,
          status: inst.status,
          issuedAt: inst.issuedAt,
          expiresAt: inst.expiresAt,
          redeemedAt: inst.redeemedAt,
          currency: inst.currency || 'USD',
          amountCents,
          redeemedCents,
          remainingCents,
          discountPct: Number(inst.discountPct || 0),
          invoiceRef: inst.invoiceRef || '',
          orderRef: inst.orderRef || '',
          notes: inst.memo || '',
          redemptionHistory: Array.isArray(inst.redemptionHistory) ? inst.redemptionHistory : [],
          issuer: {
            workspaceName: workspace.name,
            logoUrl: workspace.logoUrl || '',
            brandColor: workspace.brandColor || '#0D7A52',
            whiteLabelEnabled: Boolean(workspace.whiteLabelEnabled)
          },
          account: cust
            ? {
                id: cust.id,
                companyName: cust.companyName,
                memberCode: cust.memberCode,
                contactName: cust.contactName,
                contactEmail: cust.contactEmail,
                crmExternalId: cust.crmExternalId || '',
                renewalDate: cust.renewalDate || '',
                acvCents: Number(cust.acvCents || 0),
                financeContacts
              }
            : null,
          activity: linkedSubmission
            ? {
                id: linkedSubmission.id,
                title: linkedBounty?.title || linkedSubmission.bountyType,
                bountyType: linkedSubmission.bountyType,
                approvedAt: linkedSubmission.reviewedAt || linkedSubmission.createdAt,
                reviewerNote: linkedSubmission.reviewerNote || ''
              }
            : null
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Safe pre-redeem lookup for finance/CS staff (shows company account, balance, expiry, and history before applying)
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

  // Undo mistaken counter redemption (owner/manager/finance up to 7 days; staff within 10-minute grace window)
  router.post('/:code/undo', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const updated = await shopifyService.undoRedemption({
        workspace,
        code: req.params.code,
        staffName: user.name,
        actorRole: user.workspaceRole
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

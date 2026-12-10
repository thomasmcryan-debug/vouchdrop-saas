import express from 'express';

const VALID_INSTRUMENTS = new Set(['shopify_discount', 'credit_note', 'store_voucher']);

export function createInstrumentsRouter({ store, requireAuth, shopifyService, fulfillmentService }) {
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

  // Directly issue a tracked Shopify discount code, Credit Note, or Store Voucher
  router.post('/', requireAuth, async (req, res, next) => {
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

      const instrument = await shopifyService.issueInstrument({
        workspace,
        customer,
        instrumentType,
        amountCents: Math.round(amountDollars * 100),
        discountPct: instrumentType === 'credit_note' ? 0 : Math.round(discountPct),
        invoiceRef,
        memo: memo || `Issued by ${user.name}`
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

  // Redeem full or partial balance with strict validation and atomic tracking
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

  router.post('/:code/revoke', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const inst = await store.findInstrumentByCode(workspace.id, req.params.code);
      if (!inst) return res.status(404).json({ error: 'Tracking code not found.' });
      if (inst.status !== 'issued' && inst.status !== 'partially_redeemed') {
        return res.status(409).json({ error: `Code is already ${inst.status} and cannot be revoked.` });
      }

      const updated = await store.updateInstrument(workspace.id, inst.id, {
        status: 'revoked',
        remainingCents: 0,
        memo: `${inst.memo ? `${inst.memo} | ` : ''}Revoked: ${String(req.body?.reason || 'Merchant override').slice(0, 120)}`
      });
      return res.json({ ok: true, instrument: updated });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

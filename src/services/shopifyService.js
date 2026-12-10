import crypto from 'node:crypto';
import { isPaidPlan } from '../data/plans.js';

function randomToken(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function generateInstrumentCode(instrumentType = 'store_voucher') {
  if (instrumentType === 'shopify_discount') {
    return `VD-SHOP-${randomToken(6)}`;
  }
  if (instrumentType === 'credit_note') {
    const year = new Date().getUTCFullYear();
    return `CN-${year}-${randomToken(6)}`;
  }
  return `VD-${randomToken(4)}-${randomToken(4)}`;
}

function isValidShopifyDomain(domain) {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(String(domain || '').trim());
}

export function createShopifyAndInstrumentService({ store, fetchImpl = globalThis.fetch }) {
  async function syncShopifyDiscountCode({ workspace, code, amountCents, discountPct, title }) {
    const domain = String(workspace.shopifyStoreDomain || '').trim().toLowerCase();
    const token = String(workspace.shopifyAdminToken || '').trim();

    if (!isPaidPlan(workspace.plan) || !domain || !token || !isValidShopifyDomain(domain)) {
      return {
        provider: 'shopify_sandbox',
        externalProviderId: `gid://shopify/DiscountCodeNode/sbx_${crypto.randomBytes(4).toString('hex')}`,
        syncedLive: false
      };
    }

    const endpoint = `https://${domain}/admin/api/2025-01/graphql.json`;
    const customerGets =
      Number(discountPct) > 0
        ? { value: { percentage: Math.min(0.8, Math.max(0.01, Number(discountPct) / 100)) }, items: { all: true } }
        : {
            value: {
              discountAmount: {
                amount: (Math.max(100, Number(amountCents || 0)) / 100).toFixed(2),
                appliesOnEachItem: false
              }
            },
            items: { all: true }
          };

    const mutation = `
      mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode { id }
          userErrors { field message }
        }
      }
    `;

    const variables = {
      basicCodeDiscount: {
        title: title || `VouchDrop Member Drop ${code}`,
        code,
        startsAt: new Date().toISOString(),
        usageLimit: 1,
        appliesOncePerCustomer: true,
        customerSelection: { all: true },
        customerGets
      }
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token
        },
        body: JSON.stringify({ query: mutation, variables }),
        signal: controller.signal
      });
      const json = await res.json().catch(() => ({}));
      const nodeId = json?.data?.discountCodeBasicCreate?.codeDiscountNode?.id;
      if (res.ok && nodeId) {
        return { provider: 'shopify_live', externalProviderId: nodeId, syncedLive: true };
      }
      return {
        provider: 'shopify_sandbox',
        externalProviderId: `gid://shopify/DiscountCodeNode/fallback_${crypto.randomBytes(4).toString('hex')}`,
        syncedLive: false,
        warning: json?.data?.discountCodeBasicCreate?.userErrors?.[0]?.message || `Shopify HTTP ${res.status}`
      };
    } catch (err) {
      return {
        provider: 'shopify_sandbox',
        externalProviderId: `gid://shopify/DiscountCodeNode/fallback_${crypto.randomBytes(4).toString('hex')}`,
        syncedLive: false,
        warning: err.message
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function issueInstrument({
    workspace,
    customer,
    submissionId = null,
    instrumentType = 'store_voucher',
    amountCents = 0,
    discountPct = 0,
    invoiceRef = '',
    memo = '',
    expiresDays = 180
  }) {
    const expiresAt = new Date(Date.now() + Math.max(7, expiresDays) * 86400 * 1000).toISOString();
    const safeAmount = Number.isFinite(Number(amountCents)) ? Math.max(0, Math.round(Number(amountCents))) : 0;
    const safePct = Number.isFinite(Number(discountPct)) ? Math.max(0, Math.min(80, Math.round(Number(discountPct)))) : 0;
    let externalProvider = 'vouchdrop';
    let externalProviderId = `vd_inst_${crypto.randomBytes(4).toString('hex')}`;

    let instrument = null;
    let activeCode = generateInstrumentCode(instrumentType);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        instrument = await store.createInstrument({
          workspaceId: workspace.id,
          customerId: customer.id,
          submissionId,
          instrumentType,
          code: activeCode,
          amountCents: safeAmount,
          remainingCents: safeAmount,
          discountPct: safePct,
          status: 'issued',
          externalProvider,
          externalProviderId,
          invoiceRef: String(invoiceRef || '').slice(0, 80),
          memo: String(memo || '').slice(0, 260),
          expiresAt
        });
        break;
      } catch (err) {
        if (err.code === 'DUPLICATE_CODE' && attempt < 2) {
          activeCode = generateInstrumentCode(instrumentType);
          continue;
        }
        throw err;
      }
    }

    if (instrumentType === 'shopify_discount') {
      const sync = await syncShopifyDiscountCode({
        workspace,
        code: instrument.code,
        amountCents: safeAmount,
        discountPct: safePct,
        title: `${workspace.name} Member Reward (${customer.contactName})`
      });
      externalProvider = sync.provider;
      externalProviderId = sync.externalProviderId;
      instrument =
        (await store.updateInstrument(workspace.id, instrument.id, {
          externalProvider,
          externalProviderId
        })) || instrument;
    }

    await store.logRoutingDelivery({
      workspaceId: workspace.id,
      submissionId,
      channel: instrumentType,
      targetLabel: `${customer.contactName} (${instrument.code})`,
      status: instrumentType === 'shopify_discount' ? externalProvider : 'issued',
      payloadPreview:
        instrumentType === 'credit_note'
          ? `Issued Credit Note ${instrument.code} for $${(instrument.amountCents / 100).toFixed(2)}`
          : instrumentType === 'shopify_discount'
            ? `Issued Shopify Code ${instrument.code} (${safePct > 0 ? `${safePct}% off` : `$${(instrument.amountCents / 100).toFixed(2)} off`})`
            : `Issued Store Voucher ${instrument.code}`
    });

    return instrument;
  }

  async function redeemInstrument({ workspace, code, amountCents = null, orderRef = '', invoiceRef = '', staffName = 'Merchant' }) {
    const clean = String(code || '').trim().toUpperCase();
    const inst = await store.findInstrumentByCode(workspace.id, clean);
    if (!inst) {
      const err = new Error(`Tracking code ${clean} not found.`);
      err.status = 404;
      err.code = 'INSTRUMENT_NOT_FOUND';
      throw err;
    }
    if (inst.status === 'redeemed') {
      const err = new Error(`Code ${clean} was already fully redeemed on ${(inst.redeemedAt || '').slice(0, 10)}.`);
      err.status = 409;
      err.code = 'INSTRUMENT_ALREADY_REDEEMED';
      throw err;
    }
    if (inst.status === 'revoked' || inst.status === 'expired') {
      const err = new Error(`Code ${clean} is ${inst.status} and cannot be redeemed.`);
      err.status = 409;
      err.code = 'INSTRUMENT_INACTIVE';
      throw err;
    }
    if (inst.expiresAt && new Date(inst.expiresAt).getTime() <= Date.now()) {
      await store.updateInstrument(workspace.id, inst.id, { status: 'expired' });
      const err = new Error(`Code ${clean} expired on ${inst.expiresAt.slice(0, 10)}.`);
      err.status = 409;
      err.code = 'INSTRUMENT_EXPIRED';
      throw err;
    }

    if (amountCents !== null) {
      if (!Number.isFinite(Number(amountCents)) || Number(amountCents) <= 0) {
        const err = new Error('Partial redemption amount must be a positive number.');
        err.status = 400;
        err.code = 'INVALID_REDEEM_AMOUNT';
        throw err;
      }
      if (inst.instrumentType !== 'credit_note') {
        const err = new Error('Partial redemption is only supported for tracked credit notes.');
        err.status = 400;
        err.code = 'PARTIAL_NOT_SUPPORTED';
        throw err;
      }
      if (Math.round(Number(amountCents)) > inst.remainingCents) {
        const err = new Error(
          `Requested amount ($${(Number(amountCents) / 100).toFixed(2)}) exceeds remaining balance ($${(inst.remainingCents / 100).toFixed(2)}).`
        );
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }
    }

    const requestedCents = amountCents !== null ? Math.round(Number(amountCents)) : inst.remainingCents;
    const newRemaining = Math.max(0, inst.remainingCents - requestedCents);
    const newStatus = newRemaining === 0 ? 'redeemed' : 'partially_redeemed';
    const ts = new Date().toISOString();

    const historyEntry = {
      at: ts,
      appliedCents: requestedCents,
      remainingAfterCents: newRemaining,
      orderRef: String(orderRef || '').slice(0, 80),
      invoiceRef: String(invoiceRef || '').slice(0, 80),
      staffName: String(staffName || 'Merchant').slice(0, 60)
    };

    const updated = await store.redeemInstrumentAtomic(workspace.id, inst.id, inst.remainingCents, {
      remainingCents: newRemaining,
      status: newStatus,
      orderRef: orderRef ? String(orderRef).slice(0, 80) : inst.orderRef,
      invoiceRef: invoiceRef ? String(invoiceRef).slice(0, 80) : inst.invoiceRef,
      redeemedAt: newStatus === 'redeemed' ? ts : inst.redeemedAt,
      redemptionHistory: [...(inst.redemptionHistory || []), historyEntry]
    });

    if (!updated) {
      const err = new Error(`Code ${clean} was modified or redeemed concurrently. Refresh and retry.`);
      err.status = 409;
      err.code = 'INSTRUMENT_CONFLICT';
      throw err;
    }

    if (inst.submissionId && newStatus === 'redeemed') {
      await store.updateSubmission(workspace.id, inst.submissionId, { voucherRedeemedAt: ts }).catch(() => {});
    }

    await store.logRoutingDelivery({
      workspaceId: workspace.id,
      submissionId: inst.submissionId,
      channel: 'instrument_redeemed',
      targetLabel: `${inst.instrumentType} (${inst.code})`,
      status: newStatus,
      payloadPreview: `Applied $${(requestedCents / 100).toFixed(2)} (${orderRef || invoiceRef || 'Counter'}) - Remaining: $${(newRemaining / 100).toFixed(2)}`
    });

    await store.createAlert({
      workspaceId: workspace.id,
      alertType: 'redemption',
      severity: 'info',
      title: `${inst.instrumentType === 'shopify_discount' ? 'Shopify Code' : inst.instrumentType === 'credit_note' ? 'Credit Note' : 'Voucher'} Redeemed: ${inst.code}`,
      message: `Applied $${(requestedCents / 100).toFixed(2)} on ${orderRef || invoiceRef || 'checkout'}. Remaining balance: $${(newRemaining / 100).toFixed(2)}.`,
      metadata: { code: inst.code, appliedCents: requestedCents, remainingCents: newRemaining }
    });

    return updated;
  }

  async function computeExposureSummary(workspace) {
    const instruments = await store.listInstruments(workspace.id);
    const nowMs = Date.now();
    const isExpired = (i) => i.status === 'expired' || (i.expiresAt && new Date(i.expiresAt).getTime() <= nowMs);
    const active = instruments.filter((i) => (i.status === 'issued' || i.status === 'partially_redeemed') && !isExpired(i));
    const redeemed = instruments.filter((i) => i.status === 'redeemed');
    const totalExposureCents = active.reduce((s, i) => s + Number(i.remainingCents || 0), 0);
    const totalRedeemedCents = instruments.reduce((sum, i) => {
      if (Array.isArray(i.redemptionHistory) && i.redemptionHistory.length > 0) {
        return sum + i.redemptionHistory.reduce((hSum, h) => hSum + Number(h.appliedCents || 0), 0);
      }
      if (i.status === 'redeemed' || i.status === 'partially_redeemed') {
        return sum + Math.max(0, Number(i.amountCents || 0) - Number(i.remainingCents || 0));
      }
      return sum;
    }, 0);
    const thresholdCents = Number(workspace.alertExposureThresholdCents || 100000);
    return {
      activeInstrumentCount: active.length,
      redeemedInstrumentCount: redeemed.length,
      totalExposureCents,
      totalRedeemedCents,
      thresholdCents,
      thresholdExceeded: totalExposureCents >= thresholdCents,
      byType: {
        shopifyDiscounts: instruments.filter((i) => i.instrumentType === 'shopify_discount').length,
        creditNotes: instruments.filter((i) => i.instrumentType === 'credit_note').length,
        storeVouchers: instruments.filter((i) => i.instrumentType === 'store_voucher').length
      }
    };
  }

  return {
    issueInstrument,
    redeemInstrument,
    computeExposureSummary
  };
}

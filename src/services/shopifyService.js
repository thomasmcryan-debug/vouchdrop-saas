import crypto from 'node:crypto';
import { isPaidPlan } from '../data/plans.js';
import { getDefaultExpiryDays } from '../data/templates.js';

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

export function isValidShopifyDomain(domain) {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(String(domain || '').trim());
}

export function createShopifyAndInstrumentService({ store, fetchImpl = globalThis.fetch }) {
  let aparDispatcher = null;

  function setAparDispatcher(fn) {
    aparDispatcher = typeof fn === 'function' ? fn : null;
  }

  async function notifyAparIfCreditNote(workspace, eventName, instrument, extra = {}) {
    if (!aparDispatcher || instrument.instrumentType !== 'credit_note') return;
    try {
      await aparDispatcher({
        workspace,
        submissionId: instrument.submissionId || null,
        url: workspace.aparWebhookUrl,
        channel: 'apar_credit_note',
        targetLabel: `Finance / AP-AR (${instrument.code})`,
        signWithSecret: workspace.usageWebhookSecret,
        payloadObj: {
          event: eventName,
          code: instrument.code,
          instrumentId: instrument.id,
          customerId: instrument.customerId,
          amountCents: instrument.amountCents,
          remainingCents: instrument.remainingCents,
          status: instrument.status,
          invoiceRef: instrument.invoiceRef || '',
          orderRef: instrument.orderRef || '',
          expiresAt: instrument.expiresAt || null,
          ...extra
        }
      });
    } catch {
      // Non-fatal webhook failure is logged inside dispatcher
    }
  }

  async function syncShopifyDiscountCode({ workspace, code, amountCents, discountPct, title, expiresAt }) {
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
                amount: (Number(amountCents) / 100).toFixed(2),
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

    const minOrderCents = Math.max(0, Number(workspace.shopifyMinOrderCents || 0));
    const allowStacking = Boolean(workspace.shopifyAllowStacking);
    const variables = {
      basicCodeDiscount: {
        title: title || `VouchDrop Member Drop ${code}`,
        code,
        startsAt: new Date().toISOString(),
        ...(expiresAt ? { endsAt: expiresAt } : {}),
        usageLimit: 1,
        appliesOncePerCustomer: true,
        customerSelection: { all: true },
        customerGets,
        combinesWith: {
          orderDiscounts: allowStacking,
          productDiscounts: allowStacking,
          shippingDiscounts: allowStacking
        },
        ...(minOrderCents > 0
          ? {
              minimumRequirement: {
                subtotal: {
                  greaterThanOrEqualToSubtotal: (minOrderCents / 100).toFixed(2)
                }
              }
            }
          : {})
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

  async function deactivateShopifyDiscountCode({ workspace, externalProviderId }) {
    const domain = String(workspace.shopifyStoreDomain || '').trim().toLowerCase();
    const token = String(workspace.shopifyAdminToken || '').trim();
    if (!isPaidPlan(workspace.plan) || !domain || !token || !isValidShopifyDomain(domain) || !externalProviderId) {
      return { ok: false, skipped: true };
    }
    const endpoint = `https://${domain}/admin/api/2025-01/graphql.json`;
    const mutation = `
      mutation discountCodeDeactivate($id: ID!) {
        discountCodeDeactivate(id: $id) {
          codeDiscountNode { id }
          userErrors { field message }
        }
      }
    `;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token
        },
        body: JSON.stringify({ query: mutation, variables: { id: externalProviderId } }),
        signal: controller.signal
      });
      return { ok: res.ok, status: res.status };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      clearTimeout(timer);
    }
  }

  async function testShopifyConnection(workspace) {
    const domain = String(workspace.shopifyStoreDomain || '').trim().toLowerCase();
    const token = String(workspace.shopifyAdminToken || '').trim();
    if (!domain || !isValidShopifyDomain(domain)) {
      return { ok: false, domain, error: 'Enter a valid *.myshopify.com store domain first.' };
    }
    if (!token) {
      return { ok: false, domain, error: 'Add your Shopify Admin API access token first.' };
    }
    const endpoint = `https://${domain}/admin/api/2025-01/graphql.json`;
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
        body: JSON.stringify({ query: '{ shop { name myshopifyDomain } }' }),
        signal: controller.signal
      });
      const json = await res.json().catch(() => ({}));
      const shop = json?.data?.shop;
      if (res.ok && shop?.name) {
        return { ok: true, shopName: shop.name, domain: shop.myshopifyDomain || domain };
      }
      return {
        ok: false,
        domain,
        error: json?.errors?.[0]?.message || `Shopify returned HTTP ${res.status}`
      };
    } catch (err) {
      return { ok: false, domain, error: err.message || 'Shopify connection failed.' };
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
    expiresDays = null
  }) {
    const safeAmount = Number.isFinite(Number(amountCents)) ? Math.max(0, Math.round(Number(amountCents))) : 0;
    const safePct = Number.isFinite(Number(discountPct)) ? Math.max(0, Math.min(80, Math.round(Number(discountPct)))) : 0;
    if (safeAmount <= 0 && safePct <= 0) {
      const err = new Error('Cannot issue a reward code with $0 value and 0% discount.');
      err.status = 400;
      err.code = 'INVALID_INSTRUMENT_VALUE';
      throw err;
    }

    const effectiveExpiryDays =
      expiresDays !== null && Number.isFinite(Number(expiresDays))
        ? Math.max(7, Math.min(730, Math.round(Number(expiresDays))))
        : Math.max(7, Math.min(730, Number(workspace.voucherExpiryDays || getDefaultExpiryDays(workspace.businessType))));
    const expiresAt = new Date(Date.now() + effectiveExpiryDays * 86400 * 1000).toISOString();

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
        title: `${workspace.name} Member Reward (${customer.contactName})`,
        expiresAt
      });
      externalProvider = sync.provider;
      externalProviderId = sync.externalProviderId;
      instrument =
        (await store.updateInstrument(workspace.id, instrument.id, {
          externalProvider,
          externalProviderId
        })) || instrument;
      if (sync.warning && workspace.shopifyAdminToken) {
        await store.createAlert({
          workspaceId: workspace.id,
          alertType: 'shopify_sync',
          severity: 'warning',
          title: `Shopify Sync Fallback: ${instrument.code}`,
          message: `Shopify API returned "${sync.warning}". Code ${instrument.code} was saved in sandbox ledger mode; check Settings > Webhooks & Shopify.`,
          metadata: { code: instrument.code, warning: sync.warning }
        });
      }
    }

    await store.logRoutingDelivery({
      workspaceId: workspace.id,
      submissionId,
      channel: instrumentType,
      targetLabel: `${customer.contactName} (${instrument.code})`,
      status: instrumentType === 'shopify_discount' ? externalProvider : 'issued',
      payloadPreview:
        instrumentType === 'credit_note'
          ? `Issued Credit Note ${instrument.code} for $${(instrument.amountCents / 100).toFixed(2)} (exp ${expiresAt.slice(0, 10)})`
          : instrumentType === 'shopify_discount'
            ? `Issued Shopify Code ${instrument.code} (${safePct > 0 ? `${safePct}% off` : `$${(instrument.amountCents / 100).toFixed(2)} off`})`
            : `Issued Store Voucher ${instrument.code} for $${(instrument.amountCents / 100).toFixed(2)}`
    });

    await notifyAparIfCreditNote(workspace, 'vouchdrop.credit_note.issued', instrument, {
      customerName: customer.contactName,
      customerCompany: customer.companyName
    });

    return instrument;
  }

  async function redeemInstrument({
    workspace,
    code,
    amountCents = null,
    orderRef = '',
    invoiceRef = '',
    staffName = 'Merchant',
    orderTotalCents = 0
  }) {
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
    const safeOrderTotalCents = Number.isFinite(Number(orderTotalCents)) ? Math.max(0, Math.round(Number(orderTotalCents))) : 0;
    const nextAttributedRevenueCents = Number(inst.attributedRevenueCents || 0) + safeOrderTotalCents;

    const historyEntry = {
      type: 'redeem',
      at: ts,
      appliedCents: requestedCents,
      remainingAfterCents: newRemaining,
      orderTotalCents: safeOrderTotalCents,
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
      redemptionHistory: [...(inst.redemptionHistory || []), historyEntry],
      attributedRevenueCents: nextAttributedRevenueCents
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
      payloadPreview: `Applied $${(requestedCents / 100).toFixed(2)} (${orderRef || invoiceRef || 'Counter'}${safeOrderTotalCents > 0 ? ` | Order $${(safeOrderTotalCents / 100).toFixed(2)}` : ''}) - Remaining: $${(newRemaining / 100).toFixed(2)}`
    });

    await store.createAlert({
      workspaceId: workspace.id,
      alertType: 'redemption',
      severity: 'info',
      title: `${inst.instrumentType === 'shopify_discount' ? 'Shopify Code' : inst.instrumentType === 'credit_note' ? 'Credit Note' : 'Voucher'} Redeemed: ${inst.code}`,
      message: `Applied $${(requestedCents / 100).toFixed(2)} on ${orderRef || invoiceRef || 'checkout'}${safeOrderTotalCents > 0 ? ` (attributed order $${(safeOrderTotalCents / 100).toFixed(2)})` : ''}. Remaining balance: $${(newRemaining / 100).toFixed(2)}.`,
      metadata: { code: inst.code, appliedCents: requestedCents, remainingCents: newRemaining, orderTotalCents: safeOrderTotalCents }
    });

    await notifyAparIfCreditNote(workspace, 'vouchdrop.credit_note.redeemed', updated, {
      appliedCents: requestedCents,
      staffName
    });

    return updated;
  }

  async function undoRedemption({ workspace, code, staffName = 'Merchant', actorRole = 'owner' }) {
    const clean = String(code || '').trim().toUpperCase();
    const inst = await store.findInstrumentByCode(workspace.id, clean);
    if (!inst) {
      const err = new Error(`Tracking code ${clean} not found.`);
      err.status = 404;
      err.code = 'INSTRUMENT_NOT_FOUND';
      throw err;
    }
    if (inst.status !== 'redeemed' && inst.status !== 'partially_redeemed') {
      const err = new Error(`Code ${clean} has no active redemption to undo.`);
      err.status = 409;
      err.code = 'NOTHING_TO_UNDO';
      throw err;
    }
    const history = Array.isArray(inst.redemptionHistory) ? [...inst.redemptionHistory] : [];
    let lastIdx = -1;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if ((history[i].type || 'redeem') === 'redeem' && !history[i].undone) {
        lastIdx = i;
        break;
      }
    }
    if (lastIdx === -1) {
      const err = new Error(`No undoable redemption found on ${clean}.`);
      err.status = 409;
      err.code = 'NOTHING_TO_UNDO';
      throw err;
    }
    const lastEntry = history[lastIdx];
    const ageMs = Date.now() - new Date(lastEntry.at).getTime();
    if (actorRole === 'staff' && ageMs > 10 * 60 * 1000) {
      const err = new Error(
        'Staff seats can only undo a counter redemption within 10 minutes. Ask an owner, manager, or finance seat to reverse older redemptions.'
      );
      err.status = 403;
      err.code = 'UNDO_REQUIRES_MANAGER';
      throw err;
    }
    if (ageMs > 7 * 86400 * 1000) {
      const err = new Error('Redemptions older than 7 days cannot be undone automatically. Issue a replacement code instead.');
      err.status = 409;
      err.code = 'UNDO_WINDOW_EXPIRED';
      throw err;
    }

    const restoredCents = Math.min(inst.amountCents, Number(inst.remainingCents || 0) + Number(lastEntry.appliedCents || 0));
    const newStatus = restoredCents >= inst.amountCents ? 'issued' : 'partially_redeemed';
    const ts = new Date().toISOString();
    history[lastIdx] = { ...lastEntry, undone: true, undoneAt: ts };
    history.push({
      type: 'undo',
      at: ts,
      restoredCents: Number(lastEntry.appliedCents || 0),
      remainingAfterCents: restoredCents,
      staffName: String(staffName || 'Merchant').slice(0, 60)
    });

    const updated = await store.undoInstrumentRedemptionAtomic(workspace.id, inst.id, inst.remainingCents, {
      remainingCents: restoredCents,
      status: newStatus,
      redeemedAt: null,
      redemptionHistory: history
    });

    if (!updated) {
      const err = new Error(`Code ${clean} changed concurrently. Refresh and retry.`);
      err.status = 409;
      err.code = 'INSTRUMENT_CONFLICT';
      throw err;
    }

    if (inst.submissionId) {
      await store.updateSubmission(workspace.id, inst.submissionId, { voucherRedeemedAt: null }).catch(() => {});
    }

    await store.logRoutingDelivery({
      workspaceId: workspace.id,
      submissionId: inst.submissionId,
      channel: 'instrument_undo',
      targetLabel: `${inst.instrumentType} (${inst.code})`,
      status: newStatus,
      payloadPreview: `Undid $${(Number(lastEntry.appliedCents || 0) / 100).toFixed(2)} redemption by ${staffName}. Restored balance: $${(restoredCents / 100).toFixed(2)}`
    });

    await notifyAparIfCreditNote(workspace, 'vouchdrop.credit_note.undone', updated, {
      restoredCents: Number(lastEntry.appliedCents || 0),
      staffName
    });

    return updated;
  }

  async function revokeInstrument({ workspace, code, reason = '', staffName = 'Merchant' }) {
    const clean = String(code || '').trim().toUpperCase();
    const inst = await store.findInstrumentByCode(workspace.id, clean);
    if (!inst) {
      const err = new Error(`Tracking code ${clean} not found.`);
      err.status = 404;
      err.code = 'INSTRUMENT_NOT_FOUND';
      throw err;
    }
    if (inst.status === 'redeemed' || inst.status === 'revoked') {
      const err = new Error(`Cannot revoke code ${clean} with status "${inst.status}".`);
      err.status = 409;
      err.code = 'INSTRUMENT_NOT_REVOCABLE';
      throw err;
    }

    const rolledBackCents = Number(inst.remainingCents || 0);
    const nextMemo = reason ? `${inst.memo ? `${inst.memo} | ` : ''}Revoked: ${String(reason).slice(0, 120)}` : inst.memo;
    const updated = await store.revokeInstrumentAtomic(workspace.id, inst.id, rolledBackCents, {
      status: 'revoked',
      remainingCents: 0,
      memo: nextMemo
    });

    if (!updated) {
      const err = new Error(`Code ${clean} was redeemed or modified concurrently and could not be revoked. Refresh and retry.`);
      err.status = 409;
      err.code = 'INSTRUMENT_CONFLICT';
      throw err;
    }

    if (rolledBackCents > 0) {
      const cust = await store.getCustomer(workspace.id, inst.customerId);
      if (cust) {
        await store.updateCustomer(workspace.id, cust.id, {
          creditsEarnedCents: Math.max(0, Number(cust.creditsEarnedCents || 0) - rolledBackCents)
        });
      }
    }

    if (inst.externalProvider === 'shopify_live' && inst.externalProviderId) {
      await deactivateShopifyDiscountCode({ workspace, externalProviderId: inst.externalProviderId }).catch(() => {});
    }

    await store.logRoutingDelivery({
      workspaceId: workspace.id,
      submissionId: inst.submissionId,
      channel: 'instrument_revoked',
      targetLabel: `${inst.instrumentType} (${inst.code})`,
      status: 'revoked',
      payloadPreview: `Revoked by ${staffName}. Rolled back $${(rolledBackCents / 100).toFixed(2)} unredeemed credit.${reason ? ` Reason: ${reason}` : ''}`
    });

    await notifyAparIfCreditNote(workspace, 'vouchdrop.credit_note.revoked', updated, {
      rolledBackCents,
      reason,
      staffName
    });

    return { instrument: updated, rolledBackCents };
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
        return (
          sum +
          i.redemptionHistory.reduce((hSum, h) => {
            if ((h.type || 'redeem') === 'redeem' && !h.undone) {
              return hSum + Number(h.appliedCents || 0);
            }
            return hSum;
          }, 0)
        );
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
    setAparDispatcher,
    issueInstrument,
    redeemInstrument,
    undoRedemption,
    revokeInstrument,
    testShopifyConnection,
    deactivateShopifyDiscountCode,
    computeExposureSummary
  };
}

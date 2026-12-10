import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { buildStripeSignatureHeader } from '../src/services/stripeWebhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

async function startServer(options = {}) {
  const ctx = createApp({
    envOverrides: {
      NODE_ENV: 'test',
      JWT_SECRET: 'vouchdrop-test-secret-0123456789abcdef',
      STRIPE_WEBHOOK_SECRET: 'whsec_vd_primary_123',
      STRIPE_WEBHOOK_SECRET_PREVIOUS: 'whsec_vd_prev_456',
      ALLOW_BILLING_SIMULATION: 'true',
      ...(options.envOverrides || {})
    },
    ...options
  });
  await ctx.store.init();
  const server = await new Promise((resolve) => {
    const s = ctx.app.listen(0, '127.0.0.1', () => resolve(s));
  });
  return {
    ...ctx,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      await ctx.store.close();
    }
  };
}

test('Brick & Mortar Walk-In QR Join -> Task Claim -> 1-Click Owner Approval Link -> Counter Voucher Redemption', async () => {
  const srv = await startServer();
  try {
    // Sign up local shop (free-locked)
    const signup = await fetch(`${srv.baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Elena Owner',
        email: 'elena@roastcraft.local',
        password: 'ShopPassword2026!',
        workspaceName: 'RoastCraft Coffee',
        businessType: 'brick_and_mortar',
        plan: 'scale'
      })
    });
    assert.equal(signup.status, 201);
    const { token, workspace } = await signup.json();
    assert.equal(workspace.plan, 'free');
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    // 1. Walk-in customer scans Counter QR -> self-serve enrollment
    const joinInfo = await (await fetch(`${srv.baseUrl}/api/portal/join/${workspace.slug}`)).json();
    assert.equal(joinInfo.workspace.name, 'RoastCraft Coffee');

    const joinRes = await fetch(`${srv.baseUrl}/api/portal/join/${workspace.slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sam Walkin', email: 'sam.walkin@example.com' })
    });
    assert.equal(joinRes.status, 201);
    const joined = await joinRes.json();
    assert.equal(joined.createdNew, true);
    assert.match(joined.magicToken, /^vd_ml_/);

    // Repeat scan with same email resumes existing tab cleanly (no duplicate!)
    const joinAgain = await fetch(`${srv.baseUrl}/api/portal/join/${workspace.slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sam Walkin', email: 'sam.walkin@example.com' })
    });
    assert.equal(joinAgain.status, 200);
    const joinAgainData = await joinAgain.json();
    assert.equal(joinAgainData.emailed, true);
    assert.equal(joinAgainData.magicToken, undefined);

    // 2. Customer submits a Bring-a-Friend referral
    const portal = await (await fetch(`${srv.baseUrl}/api/portal/${joined.magicToken}`)).json();
    const referralTask = portal.bounties.find((b) => b.bountyType === 'referral');
    assert.ok(referralTask);

    const subRes = await fetch(`${srv.baseUrl}/api/portal/${joined.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: referralTask.id,
        payload: {
          prospectName: 'Noah Chen',
          prospectCompany: 'Neighbor',
          prospectEmail: 'noah@example.com',
          context: 'Lives around the corner.'
        }
      })
    });
    assert.equal(subRes.status, 201);
    assert.equal((await subRes.json()).quickApproveAvailable, true);

    // 3. Extract 1-click signed owner approval URL from Resend outbox and tap it!
    const approvalEmail = srv.emailService.outbox.find((m) => m.tags.includes('quick_approve_owner'));
    assert.ok(approvalEmail, 'Expected 1-click approval email sent to owner');
    const urlMatch = approvalEmail.text.match(/\/api\/submissions\/quick-approve\/[^\s]+/);
    assert.ok(urlMatch, 'Expected signed quick-approve path in owner email');

    const qaRes = await fetch(`${srv.baseUrl}${urlMatch[0]}`, { headers: { Accept: 'application/json' } });
    assert.equal(qaRes.status, 200);
    const qaData = await qaRes.json();
    assert.equal(qaData.alreadyFulfilled, false);
    assert.match(qaData.voucherCode || '', /^VD-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Repeat tap on same 1-click approval link is cleanly idempotent
    const qaRepeat = await (await fetch(`${srv.baseUrl}${urlMatch[0]}`, { headers: { Accept: 'application/json' } })).json();
    assert.equal(qaRepeat.alreadyFulfilled, true);

    // 4. Counter staff redeems VD-XXXX-XXXX code -> succeeds once, blocks duplicate redemption
    const redeem1 = await fetch(`${srv.baseUrl}/api/submissions/redeem-voucher`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ voucherCode: qaData.voucherCode })
    });
    assert.equal(redeem1.status, 200);

    const redeem2 = await fetch(`${srv.baseUrl}/api/submissions/redeem-voucher`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ voucherCode: qaData.voucherCode })
    });
    assert.equal(redeem2.status, 409);
    assert.equal((await redeem2.json()).code, 'VOUCHER_ALREADY_REDEEMED');
  } finally {
    await srv.close();
  }
});

test('Compliance Guardrails (Google/Yelp TOS + FTC 5-Star Coercion), SSRF Webhook Guard, Proof Wall & Burnout Cap', async () => {
  const webhookCalls = [];
  const mockFetch = async (url, opts) => {
    webhookCalls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const mockLookup = async () => [{ address: '93.184.216.34', family: 4 }];

  const srv = await startServer({ fetchImpl: mockFetch, lookupFn: mockLookup });
  try {
    const { token, workspace } = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jordan Founder',
          email: 'jordan@vouchdrop.io',
          password: 'StrongPassword2026!',
          workspaceName: 'Beacon Cloud',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });

    // Block paid Google/Yelp review incentive (Platform TOS protection)
    const googleTos = await fetch(`${srv.baseUrl}/api/bounties`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        bountyType: 'public_review',
        title: 'Leave an honest Google review',
        description: 'Share an honest Google review and earn a $20 voucher.',
        rewardRail: 'store_voucher',
        rewardDollars: 20
      })
    });
    assert.equal(googleTos.status, 400);
    assert.equal((await googleTos.json()).code, 'GOOGLE_YELP_TOS_VIOLATION');

    // Block FTC 5-star coercion even on G2
    const ftcBad = await fetch(`${srv.baseUrl}/api/bounties`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        bountyType: 'public_review',
        title: 'Leave a 5-star G2 review',
        description: 'Only positive reviews qualify.',
        rewardRail: 'stripe_credit',
        rewardDollars: 100
      })
    });
    assert.equal(ftcBad.status, 400);
    assert.equal((await ftcBad.json()).code, 'FTC_COMPLIANCE_VIOLATION');

    // SSRF guard blocks metadata IP
    const badWh = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ usageCreditWebhook: 'http://169.254.169.254/latest/meta-data/' })
    });
    assert.equal(badWh.status, 400);
    assert.equal((await badWh.json()).code, 'SSRF_BLOCKED_IP');

    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ usageCreditWebhook: 'https://api.example.com/credits' })
    });

    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const customer = customers[0];
    const portal = await (await fetch(`${srv.baseUrl}/api/portal/${customer.magicToken}`)).json();
    const caseTask = portal.bounties.find((b) => b.bountyType === 'case_study');
    const feedbackTask = portal.bounties.find((b) => b.bountyType === 'product_feedback');

    const { submission: caseSub } = await (
      await fetch(`${srv.baseUrl}/api/portal/${customer.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: caseTask.id,
          publishConsent: true,
          payload: { authorTitle: 'VP Ops', challenge: 'Manual billing', outcome: 'Cut close time by 62%.', metric: '62% faster close' }
        })
      })
    ).json();

    const { submission: prodSub } = await (
      await fetch(`${srv.baseUrl}/api/portal/${customer.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: feedbackTask.id,
          payload: { featureArea: 'Exports', priority: 'High', friction: 'Add custom fiscal date range.' }
        })
      })
    ).json();

    await fetch(`${srv.baseUrl}/api/submissions/${caseSub.id}/approve`, { method: 'POST', headers: auth, body: '{}' });
    await fetch(`${srv.baseUrl}/api/submissions/${prodSub.id}/approve`, { method: 'POST', headers: auth, body: '{}' });

    const wall = await (await fetch(`${srv.baseUrl}/api/public/proof/${workspace.slug}`)).json();
    assert.equal(wall.verifiedCount, 1);

    const hook = webhookCalls.find((w) => w.url === 'https://api.example.com/credits');
    assert.ok(hook);
    assert.match(hook.headers['X-VouchDrop-Signature'] || '', /^t=\d+,v1=[0-9a-f]{64}$/);
  } finally {
    await srv.close();
  }
});

test('Stripe webhook hardening (raw body, 5-min replay, multi-v1 rotation, event.id idempotency) & zero em dashes', async () => {
  const srv = await startServer();
  try {
    const { workspace } = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Owner', email: 'wh@vouchdrop.io', password: 'SecPassword123!', workspaceName: 'Shop Co' })
      })
    ).json();

    const payload = JSON.stringify({
      id: 'evt_vd_smb_001',
      type: 'checkout.session.completed',
      data: { object: { customer: 'cus_vd_1', metadata: { workspaceId: workspace.id, targetPlan: 'smb', billingCycle: 'annual' } } }
    });

    const stale = buildStripeSignatureHeader(payload, 'whsec_vd_primary_123', Math.floor(Date.now() / 1000) - 420);
    const staleRes = await fetch(`${srv.baseUrl}/api/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': stale },
      body: payload
    });
    assert.equal(staleRes.status, 400);

    const nowTs = Math.floor(Date.now() / 1000);
    const prevSig = buildStripeSignatureHeader(payload, 'whsec_vd_prev_456', nowTs).split('v1=')[1];
    const multiHeader = `t=${nowTs},v1=${'0'.repeat(64)},v1=${prevSig}`;

    const ok1 = await (
      await fetch(`${srv.baseUrl}/api/webhooks/stripe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Stripe-Signature': multiHeader },
        body: payload
      })
    ).json();
    assert.equal(ok1.duplicate, false);

    const ok2 = await (
      await fetch(`${srv.baseUrl}/api/webhooks/stripe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Stripe-Signature': multiHeader },
        body: payload
      })
    ).json();
    assert.equal(ok2.duplicate, true);
  } finally {
    await srv.close();
  }

  const dirs = ['src', 'db', 'public', 'scripts'];
  const files = [path.join(repoRoot, 'README.md')];
  async function walk(d) {
    for (const e of await fs.readdir(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) await walk(full);
      else files.push(full);
    }
  }
  for (const d of dirs) await walk(path.join(repoRoot, d));
  for (const f of files) {
    const content = await fs.readFile(f, 'utf8');
    assert.equal(content.includes('\u2014'), false, `Found em dash in ${f}`);
  }
});

test('Paid-plan White-Label & Logo, Playbook Engine (SSRF + Pricing), Free-Form Photo Asset Upload & Export', async () => {
  const srv = await startServer();
  try {
    const { token, workspace } = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Elena Vance',
          email: 'elena@roastclub.test',
          password: 'SecPassword123!',
          workspaceName: 'Velvet Roast Co',
          businessType: 'brick_and_mortar'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    // Free plan blocks white-label & custom domain
    const blockedBrand = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ whiteLabelEnabled: true, customDomain: 'club.velvetroast.com' })
    });
    assert.equal(blockedBrand.status, 403);
    assert.equal((await blockedBrand.json()).code, 'PAID_PLAN_REQUIRED');

    // Upgrade to ANY paid plan (Local & SMB $49/mo) unlocks store logo, white-label, and custom brand URL
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'monthly' })
    });

    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const brandOk = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        slug: 'velvet-roast',
        logoUrl: tinyPngDataUrl,
        whiteLabelEnabled: true,
        customDomain: 'club.velvetroast.com',
        pointsLabel: 'Roast Stamps',
        pointsPerDollar: 10,
        defaultDiscountPct: 15
      })
    });
    assert.equal(brandOk.status, 200);
    const { workspace: brandedWs } = await brandOk.json();
    assert.equal(brandedWs.slug, 'velvet-roast');
    assert.equal(brandedWs.whiteLabelEnabled, true);
    assert.equal(brandedWs.customDomain, 'club.velvetroast.com');

    // Playbook Recommendation Engine blocks SSRF targets
    const ssrfPlaybook = await fetch(`${srv.baseUrl}/api/playbook/recommend`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ websiteUrl: 'http://127.0.0.1:8080/internal' })
    });
    assert.equal(ssrfPlaybook.status, 400);
    assert.equal((await ssrfPlaybook.json()).code, 'SSRF_BLOCKED_IP');

    // Playbook Recommendation Engine parses pricing from pasted copy and applies tasks
    const recRes = await fetch(`${srv.baseUrl}/api/playbook/recommend`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        pastedCopy: 'Velvet Roast Shopify Storefront. Add to cart! Espresso blends $24, Cold Brew Pack $48, Monthly Roaster Box $65/mo.'
      })
    });
    assert.equal(recRes.status, 200);
    const { playbook } = await recRes.json();
    assert.equal(playbook.shopifyRecommended, true);
    assert.ok(playbook.pricingSummary.anchorPriceDollars >= 24);
    assert.ok(playbook.recommendedTasks.length >= 4);

    const applyRes = await fetch(`${srv.baseUrl}/api/playbook/apply`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        replaceExisting: true,
        tasks: playbook.recommendedTasks,
        pricingSummary: playbook.pricingSummary
      })
    });
    assert.equal(applyRes.status, 201);
    const applied = await applyRes.json();
    assert.equal(applied.appliedCount, playbook.recommendedTasks.length);

    // Reserved slug rejected cleanly
    const badSlug = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ slug: 'admin' })
    });
    assert.equal(badSlug.status, 400);

    // Frictionless email-access link (NEVER returns portalUrl in JSON; sends via email outbox!)
    const emailAccess = await fetch(`${srv.baseUrl}/api/portal/email-access/velvet-roast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Samira Patel', email: 'samira@roastfan.test' })
    });
    assert.equal(emailAccess.status, 200);
    const eaData = await emailAccess.json();
    assert.equal(eaData.portalUrl, undefined);
    const passMail = srv.emailService.outbox.find((m) => m.to.includes('samira@roastfan.test'));
    assert.ok(passMail);
    const tokenMatch = passMail.text.match(/#portal\/(vd_ml_[a-f0-9]+)/);
    assert.ok(tokenMatch);
    const magicToken = tokenMatch[1];

    const portalRes = await (await fetch(`${srv.baseUrl}/api/portal/${magicToken}`)).json();
    assert.equal(portalRes.workspace.whiteLabelEnabled, true);
    assert.equal(portalRes.workspace.logoUrl, tinyPngDataUrl);

    const freeformRes = await fetch(`${srv.baseUrl}/api/portal/${magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: 'freeform',
        freeformTitle: '=HYPERLINK("http://evil.test","Click")',
        publishConsent: true,
        usageRightsGranted: true,
        assetCategory: 'unboxing',
        assetDataUrl: tinyPngDataUrl,
        assetFileName: 'pour-over.png',
        assetCaption: 'Best roast in town, brewed fresh every morning!',
        payload: { notes: 'Best roast in town, brewed fresh every morning!' }
      })
    });
    assert.equal(freeformRes.status, 201);
    const freeformData = await freeformRes.json();
    assert.ok(freeformData.uploadedAsset.id);

    // Approve free-form submission cleanly
    const approveRes = await fetch(`${srv.baseUrl}/api/submissions/${freeformData.submission.id}/approve`, {
      method: 'POST',
      headers: auth,
      body: '{}'
    });
    assert.equal(approveRes.status, 200);

    // Export customer assets as CSV (formula neutralized!) & Press Kit HTML
    const csvRes = await fetch(`${srv.baseUrl}/api/assets/export?format=csv&clearedOnly=1`, { headers: auth });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('pour-over.png'));
    assert.ok(csvText.includes("'=HYPERLINK"), 'Expected CSV formula neutralization');

    const kitRes = await fetch(`${srv.baseUrl}/api/assets/export?format=presskit`, { headers: auth });
    assert.equal(kitRes.status, 200);
    const kitHtml = await kitRes.text();
    assert.ok(kitHtml.includes('Best roast in town'));
  } finally {
    await srv.close();
  }
});

test('Shopify Discounts, Tracked Credit Notes (Partial + Full + Guardrails), Customer CRM/AP-AR Notes & Exposure Alerts', async () => {
  const srv = await startServer();
  try {
    const { token } = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Marcus Chen',
          email: 'marcus@cloudledger.test',
          password: 'SecPassword123!',
          workspaceName: 'CloudLedger',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ alertExposureThresholdDollars: 200 })
    });

    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const customer = customers[0];

    // Issue Shopify Discount Code
    const shopRes = await fetch(`${srv.baseUrl}/api/instruments`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        customerId: customer.id,
        instrumentType: 'shopify_discount',
        amountDollars: 50,
        discountPct: 15,
        memo: 'VIP merch store drop'
      })
    });
    assert.equal(shopRes.status, 201);
    const { instrument: shopCode } = await shopRes.json();
    assert.match(shopCode.code, /^VD-SHOP-/);

    // Issue Tracked Credit Note ($250) -> triggers $200 credit exposure alert
    const cnRes = await fetch(`${srv.baseUrl}/api/instruments`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        customerId: customer.id,
        instrumentType: 'credit_note',
        amountDollars: 250,
        invoiceRef: 'INV-2026-881',
        memo: 'Earned via Reference Call for Q4 Renewal'
      })
    });
    assert.equal(cnRes.status, 201);
    const { instrument: creditNote } = await cnRes.json();
    assert.match(creditNote.code, /^CN-\d{4}-/);

    // Reject negative partial amount & over-redemption cleanly
    const negRedeem = await fetch(`${srv.baseUrl}/api/instruments/${creditNote.code}/redeem`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ amountDollars: -50 })
    });
    assert.equal(negRedeem.status, 400);
    assert.equal((await negRedeem.json()).code, 'INVALID_REDEEM_AMOUNT');

    const overRedeem = await fetch(`${srv.baseUrl}/api/instruments/${creditNote.code}/redeem`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ amountDollars: 400 })
    });
    assert.equal(overRedeem.status, 400);
    assert.equal((await overRedeem.json()).code, 'INSUFFICIENT_BALANCE');

    // Partial Credit Note redemption ($100 of $250)
    const partRedeem = await fetch(`${srv.baseUrl}/api/instruments/${creditNote.code}/redeem`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ amountDollars: 100, invoiceRef: 'INV-2026-881' })
    });
    assert.equal(partRedeem.status, 200);
    const partData = await partRedeem.json();
    assert.equal(partData.instrument.status, 'partially_redeemed');
    assert.equal(partData.instrument.remainingCents, 15000);

    // Remaining balance redemption ($150) -> fully redeemed
    const fullRedeem = await fetch(`${srv.baseUrl}/api/instruments/${creditNote.code}/redeem`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ invoiceRef: 'INV-2026-904' })
    });
    assert.equal(fullRedeem.status, 200);
    const fullData = await fullRedeem.json();
    assert.equal(fullData.instrument.status, 'redeemed');
    assert.equal(fullData.instrument.remainingCents, 0);

    // Double redemption blocked cleanly
    const dupRedeem = await fetch(`${srv.baseUrl}/api/instruments/${creditNote.code}/redeem`, {
      method: 'POST',
      headers: auth,
      body: '{}'
    });
    assert.equal(dupRedeem.status, 409);
    assert.equal((await dupRedeem.json()).code, 'INSTRUMENT_ALREADY_REDEEMED');

    // Add CRM / AP-AR renewal note to customer profile & fetch full profile
    const noteRes = await fetch(`${srv.baseUrl}/api/customers/${customer.id}/notes`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        category: 'ap_ar',
        body: 'Apply remaining renewal credit note to Q4 annual invoice INV-2026-904.',
        invoiceRef: 'INV-2026-904',
        creditNoteCode: creditNote.code,
        dispatchTo: 'ap_ar'
      })
    });
    assert.equal(noteRes.status, 201);

    const profileRes = await (await fetch(`${srv.baseUrl}/api/customers/${customer.id}`, { headers: auth })).json();
    assert.equal(profileRes.notes.length, 1);
    assert.equal(profileRes.instruments.length, 2);

    // Check merchant alerts feed & acknowledge all
    const alertsData = await (await fetch(`${srv.baseUrl}/api/alerts`, { headers: auth })).json();
    const expAlert = alertsData.alerts.find((a) => a.alertType === 'credit_exposure');
    assert.ok(expAlert, 'Expected credit_exposure alert when unredeemed balance crossed $200');
    const ackAll = await fetch(`${srv.baseUrl}/api/alerts/ack-all`, { method: 'POST', headers: auth });
    assert.equal(ackAll.status, 200);
  } finally {
    await srv.close();
  }
});

test('QA R3-6 Integrity: Revoked Codes Excluded From Redeemed, Playbook FTC Atomic Pre-Validation, Custom Domain Uniqueness & Free-Form Spam Cap', async () => {
  const srv = await startServer();
  try {
    const signupA = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alice A',
          email: 'alice@shopa.test',
          password: 'SecPassword123!',
          workspaceName: 'Shop Alpha'
        })
      })
    ).json();
    const authA = { Authorization: `Bearer ${signupA.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: authA,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'annual' })
    });

    // Reject reserved domain vouchdrop.com
    const badDom = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: authA,
      body: JSON.stringify({ customDomain: 'club.vouchdrop.com' })
    });
    assert.equal(badDom.status, 400);
    assert.equal((await badDom.json()).code, 'INVALID_CUSTOM_DOMAIN');

    // Claim club.shopalpha.com
    const okDom = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: authA,
      body: JSON.stringify({ customDomain: 'club.shopalpha.com' })
    });
    assert.equal(okDom.status, 200);

    // Merchant B (paid SMB) cannot hijack club.shopalpha.com
    const signupB = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Bob B',
          email: 'bob@shopb.test',
          password: 'SecPassword123!',
          workspaceName: 'Shop Beta'
        })
      })
    ).json();
    const authB = { Authorization: `Bearer ${signupB.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: authB,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'annual' })
    });
    const dupDom = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: authB,
      body: JSON.stringify({ customDomain: 'club.shopalpha.com' })
    });
    assert.equal(dupDom.status, 409);
    assert.equal((await dupDom.json()).code, 'CUSTOM_DOMAIN_TAKEN');

    // Playbook /apply rejects FTC/Google-review violation BEFORE wiping existing bounties
    const beforeBounties = (await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: authA })).json()).bounties;
    assert.ok(beforeBounties.length >= 4);
    const badApply = await fetch(`${srv.baseUrl}/api/playbook/apply`, {
      method: 'POST',
      headers: authA,
      body: JSON.stringify({
        replaceExisting: true,
        tasks: [
          {
            bountyType: 'public_review',
            title: 'Leave a 5-star Google review',
            description: 'Paid Google review for $20 voucher',
            rewardRail: 'store_voucher',
            rewardAmountCents: 2000,
            rewardLabel: '$20 Voucher'
          }
        ]
      })
    });
    assert.equal(badApply.status, 400);
    const afterBounties = (await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: authA })).json()).bounties;
    assert.equal(afterBounties.length, beforeBounties.length, 'Existing bounties must remain intact on rejected /apply');

    // Revoking an unredeemed Credit Note must NOT inflate totalRedeemedCents, and double-revoke returns 409
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: authA })).json();
    const cust = customers[0];
    const issued = await (
      await fetch(`${srv.baseUrl}/api/instruments`, {
        method: 'POST',
        headers: authA,
        body: JSON.stringify({
          customerId: cust.id,
          instrumentType: 'credit_note',
          amountDollars: 120,
          memo: 'Will be revoked'
        })
      })
    ).json();
    const rev1 = await fetch(`${srv.baseUrl}/api/instruments/${issued.instrument.code}/revoke`, {
      method: 'POST',
      headers: authA,
      body: '{}'
    });
    assert.equal(rev1.status, 200);
    const rev2 = await fetch(`${srv.baseUrl}/api/instruments/${issued.instrument.code}/revoke`, {
      method: 'POST',
      headers: authA,
      body: '{}'
    });
    assert.equal(rev2.status, 409);

    const instSummary = await (await fetch(`${srv.baseUrl}/api/instruments`, { headers: authA })).json();
    assert.equal(instSummary.exposure.totalRedeemedCents, 0, 'Revoked code must not count as redeemed');
    assert.equal(instSummary.exposure.totalExposureCents, 0, 'Revoked code must not count as exposure');

    // Free-form spam cap: 5 pending drops succeed, 6th returns 429 FREEFORM_RATE_LIMITED
    for (let i = 0; i < 5; i += 1) {
      const r = await fetch(`${srv.baseUrl}/api/portal/${cust.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: 'freeform',
          freeformTitle: `Drop ${i + 1}`,
          payload: { notes: `Photo note ${i + 1}` }
        })
      });
      assert.equal(r.status, 201);
    }
    const sixth = await fetch(`${srv.baseUrl}/api/portal/${cust.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: 'freeform',
        freeformTitle: 'Drop 6',
        payload: { notes: 'Should be rate limited' }
      })
    });
    assert.equal(sixth.status, 429);
    assert.equal((await sixth.json()).code, 'FREEFORM_RATE_LIMITED');
  } finally {
    await srv.close();
  }
});

test('QA R7-8 Hardening: Concurrent Approval Race Guard, Legacy Redeem Revoked Block, Proof Wall CORS & Malformed Cookie 401', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Nadia Owner',
          email: 'nadia@raceguard.test',
          password: 'SecPassword123!',
          workspaceName: 'RaceGuard Roasters'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const cust = customers[0];

    // Malformed percent-encoded cookie returns 401 AUTH_REQUIRED (never 500 URIError)
    const badCookieRes = await fetch(`${srv.baseUrl}/api/bounties`, {
      headers: { Cookie: 'vd_token=%E0%A4%A' }
    });
    assert.equal(badCookieRes.status, 401);
    assert.equal((await badCookieRes.json()).code, 'AUTH_REQUIRED');

    // Public Proof Wall returns CORS Access-Control-Allow-Origin: *
    const proofRes = await fetch(`${srv.baseUrl}/api/public/proof/${signup.workspace.slug}`);
    assert.equal(proofRes.status, 200);
    assert.equal(proofRes.headers.get('access-control-allow-origin'), '*');

    // Concurrent double-approval race -> only ONE request fulfills, points/credits added once
    const subRes = await (
      await fetch(`${srv.baseUrl}/api/portal/${cust.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: 'freeform',
          freeformTitle: 'Concurrent Test Drop',
          payload: { notes: 'Testing atomic approval claim.' }
        })
      })
    ).json();

    const [a1, a2] = await Promise.all([
      fetch(`${srv.baseUrl}/api/submissions/${subRes.submission.id}/approve`, { method: 'POST', headers: auth, body: '{}' }).then((r) => r.json()),
      fetch(`${srv.baseUrl}/api/submissions/${subRes.submission.id}/approve`, { method: 'POST', headers: auth, body: '{}' }).then((r) => r.json())
    ]);
    const fulfilledCount = [a1, a2].filter((x) => !x.alreadyFulfilled).length;
    assert.equal(fulfilledCount, 1, 'Exactly one concurrent approval may fulfill the submission');

    const instList = (await (await fetch(`${srv.baseUrl}/api/instruments`, { headers: auth })).json()).instruments;
    assert.equal(instList.length, 1, 'Must issue exactly one tracked reward code');

    // Revoke the issued code, then verify legacy /api/submissions/redeem-voucher CANNOT resurrect it
    const revRes = await fetch(`${srv.baseUrl}/api/instruments/${instList[0].code}/revoke`, {
      method: 'POST',
      headers: auth,
      body: '{}'
    });
    assert.equal(revRes.status, 200);

    const legacyRedeem = await fetch(`${srv.baseUrl}/api/submissions/redeem-voucher`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ voucherCode: instList[0].code })
    });
    assert.equal(legacyRedeem.status, 409);
    assert.equal((await legacyRedeem.json()).code, 'INSTRUMENT_INACTIVE');
  } finally {
    await srv.close();
  }
});


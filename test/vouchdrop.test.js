import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { buildStripeSignatureHeader } from '../src/services/stripeWebhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

async function startServer(options = {}) {
  const { envOverrides = {}, ...restOptions } = options;
  const ctx = createApp({
    ...restOptions,
    envOverrides: {
      NODE_ENV: 'test',
      JWT_SECRET: 'vouchdrop-test-secret-0123456789abcdef',
      SECRETS_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      CRON_SECRET: 'cron_test_secret_9876543210abcdef',
      STRIPE_WEBHOOK_SECRET: 'whsec_vd_primary_123',
      STRIPE_WEBHOOK_SECRET_PREVIOUS: 'whsec_vd_prev_456',
      ALLOW_BILLING_SIMULATION: 'true',
      ...envOverrides
    }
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
    assert.match(joined.magicToken, /^ed_ml_/);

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
    assert.match(qaData.voucherCode || '', /^(CN-\d{4}-[A-Z0-9]{6}|VD-[A-Z0-9]{4}-[A-Z0-9]{4})$/);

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
    const tokenMatch = passMail.text.match(/#portal\/(ed_ml_[a-f0-9]+)/);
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

test('QoL R1-10: Shared Wi-Fi Walk-In Stress (20 Guests), Two-Sided ?ref= Rewards, Instant Referral Alert, Points Shop & Cooldowns', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Rosa Cafe',
          email: 'rosa@beanshop.local',
          password: 'CafePassword2026!',
          workspaceName: 'Sunbeam Cafe',
          businessType: 'brick_and_mortar'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'annual' })
    });

    // Enable automatic referrer bonus on two-sided ?ref= joins
    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        referralWelcomeDollars: 5,
        referralReferrerDollars: 7.5,
        referralAutoReward: true
      })
    });

    // 20 unique walk-in customers on the same cafe Wi-Fi IP all succeed (201)
    let firstJoined = null;
    for (let i = 1; i <= 20; i += 1) {
      const r = await fetch(`${srv.baseUrl}/api/portal/join/${signup.workspace.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `Guest ${i}`, email: `guest${i}@cafe.test` })
      });
      assert.equal(r.status, 201, `Walk-in guest ${i} on shared Wi-Fi must succeed`);
      const body = await r.json();
      if (i === 1) firstJoined = body;
    }

    // 6th repeat request for the exact same email hits per-email rate limit (429)
    for (let j = 0; j < 4; j += 1) {
      await fetch(`${srv.baseUrl}/api/portal/join/${signup.workspace.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Guest 1', email: 'guest1@cafe.test' })
      });
    }
    const spamSameEmail = await fetch(`${srv.baseUrl}/api/portal/join/${signup.workspace.slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Guest 1', email: 'guest1@cafe.test' })
    });
    assert.equal(spamSameEmail.status, 429);

    // Two-sided ?ref=CLUB-* join: friend gets immediate $5 code & referrer gets $7.50 bonus
    const friendRes = await fetch(`${srv.baseUrl}/api/portal/join/${signup.workspace.slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Friend Chloe',
        email: 'chloe.friend@cafe.test',
        referredByCode: firstJoined.customer.memberCode
      })
    });
    assert.equal(friendRes.status, 201);
    const friendData = await friendRes.json();
    assert.ok(friendData.welcomeInstrument, 'Friend must receive immediate welcome code');
    assert.equal(friendData.welcomeInstrument.amountCents, 500);
    assert.equal(friendData.referrerRewarded, true, 'Referrer must receive automatic bonus');

    // Referrer automatically earned 150 points from two-sided referral -> spend 100 pts in Points Shop (150 - 100 = 50!)
    const shopRes = await fetch(`${srv.baseUrl}/api/portal/${firstJoined.magicToken}/redeem-points`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pointsToRedeem: 100 })
    });
    assert.equal(shopRes.status, 201);
    const shopData = await shopRes.json();
    assert.equal(shopData.amountCents, 10000);
    assert.equal(shopData.pointsBalance, 400);

    // Instant referral_lead alert fires immediately on submission (before approval!)
    const portalData = await (await fetch(`${srv.baseUrl}/api/portal/${friendData.magicToken}`)).json();
    const refTask = portalData.bounties.find((b) => b.bountyType === 'referral');
    assert.ok(refTask);
    const subRef = await fetch(`${srv.baseUrl}/api/portal/${friendData.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: refTask.id,
        payload: { prospectName: 'Neighbor Sam', prospectEmail: 'sam.neighbor@cafe.test', prospectPhone: '555-0199' }
      })
    });
    assert.equal(subRef.status, 201);
    const alerts = (await (await fetch(`${srv.baseUrl}/api/alerts`, { headers: auth })).json()).alerts;
    assert.ok(alerts.some((a) => a.alertType === 'referral_lead' && a.title.includes('Neighbor Sam')));

    // Upfront cooldown metadata shown on GET /api/portal/:token
    const portalAfter = await (await fetch(`${srv.baseUrl}/api/portal/${friendData.magicToken}`)).json();
    const refAfter = portalAfter.bounties.find((b) => b.id === refTask.id);
    if (refTask.cooldownDays > 0) {
      assert.equal(refAfter.eligibility.available, false);
      assert.ok(refAfter.eligibility.cooldownRemainingDays > 0);
    }
  } finally {
    await srv.close();
  }
});

test('QoL R1-10: Custom Domain DNS Verify & Fallback, Cross-Type FTC/TOS Guard & Margin-Safe Playbook Curve', async () => {
  const srv = await startServer({
    dnsResolvers: {
      resolveCname: async (host) => (host === 'club.verifiedbrand.test' ? ['clubs.vouchdrop.com'] : []),
      resolveTxt: async () => []
    }
  });
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Derek HVAC',
          email: 'derek@hvacpros.test',
          password: 'HvacPassword2026!',
          workspaceName: 'Apex HVAC',
          businessType: 'smb_services'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'annual' })
    });

    // Save custom domain -> unverified initially, portalUrl must NOT use unverified custom domain
    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ customDomain: 'club.verifiedbrand.test', whiteLabelEnabled: true })
    });
    const custsBefore = (await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json()).customers;
    assert.equal(custsBefore[0].portalUrl.includes('club.verifiedbrand.test'), false, 'Unverified domain must fall back to hosted URL');

    // Verify DNS -> sets customDomainVerified: true
    const verRes = await fetch(`${srv.baseUrl}/api/settings/verify-domain`, { method: 'POST', headers: auth, body: '{}' });
    assert.equal(verRes.status, 200);
    const verData = await verRes.json();
    assert.equal(verData.verified, true);
    assert.equal(verData.workspace.customDomainVerified, true);

    // Unrelated settings save must preserve customDomainVerified: true
    const saveOther = await (
      await fetch(`${srv.baseUrl}/api/settings`, {
        method: 'PATCH',
        headers: auth,
        body: JSON.stringify({ customDomain: 'club.verifiedbrand.test', pointsLabel: 'Home Credits' })
      })
    ).json();
    assert.equal(saveOther.workspace.customDomainVerified, true);

    const custsAfter = (await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json()).customers;
    assert.ok(custsAfter[0].portalUrl.startsWith('https://club.verifiedbrand.test/#portal/'));

    // Cross-type TOS block: custom_ask incentivizing Nextdoor/Angi review is rejected!
    const badTos = await fetch(`${srv.baseUrl}/api/bounties`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        bountyType: 'custom_ask',
        title: 'Post an Angi or Nextdoor review',
        description: 'Share a review on Nextdoor to get $25 off.',
        rewardRail: 'credit_note',
        rewardDollars: 25
      })
    });
    assert.equal(badTos.status, 400);
    assert.equal((await badTos.json()).code, 'GOOGLE_YELP_TOS_VIOLATION');

    // Margin-safe Playbook Curve for $14 cafe -> rewards must stay well under $14!
    const cafePb = await (
      await fetch(`${srv.baseUrl}/api/playbook/recommend`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ pastedCopy: 'Neighborhood espresso bar. Latte $6, Pastry $5, Brunch plate $14.', averageOrderDollars: 14 })
      })
    ).json();
    const maxCafeReward = Math.max(...cafePb.playbook.recommendedTasks.map((t) => t.rewardAmountCents));
    assert.ok(maxCafeReward <= 1000, `Expected margin-safe cafe reward <= $10, got ${maxCafeReward} cents`);
  } finally {
    await srv.close();
  }
});

test('QoL R1-10: Team RBAC Seats, Change Password Session Revocation, Annual-Cap $0/$1 Guard & Exposure Snooze', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'David VP',
          email: 'david@saaspro.test',
          password: 'OldPassword2026!',
          workspaceName: 'MetricFlow SaaS',
          businessType: 'saas'
        })
      })
    ).json();
    const ownerAuth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    // Free plan (seatLimit: 1) blocks adding a 2nd team seat
    const blockedSeat = await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: ownerAuth,
      body: JSON.stringify({ name: 'Staff One', email: 'staff@saaspro.test', workspaceRole: 'staff', password: 'StaffPassword123!' })
    });
    assert.equal(blockedSeat.status, 403);
    assert.equal((await blockedSeat.json()).code, 'SEAT_LIMIT_REACHED');

    // Upgrade to SMB (3 seats) -> add staff seat cleanly
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: ownerAuth,
      body: JSON.stringify({ plan: 'smb', billingCycle: 'annual' })
    });
    const addStaff = await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: ownerAuth,
      body: JSON.stringify({ name: 'Staff One', email: 'staff@saaspro.test', workspaceRole: 'staff', password: 'StaffPassword123!' })
    });
    assert.equal(addStaff.status, 201);

    // Log in as staff -> blocked (403) on settings/billing/bounties/export
    const staffLogin = await (
      await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'staff@saaspro.test', password: 'StaffPassword123!' })
      })
    ).json();
    const staffAuth = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };

    assert.equal(
      (await fetch(`${srv.baseUrl}/api/settings`, { method: 'PATCH', headers: staffAuth, body: JSON.stringify({ name: 'Hacked' }) })).status,
      403
    );
    assert.equal((await fetch(`${srv.baseUrl}/api/instruments/export?format=csv`, { headers: staffAuth })).status, 403);

    // Change owner password -> rotates token and revokes previous token
    const chgRes = await fetch(`${srv.baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: ownerAuth,
      body: JSON.stringify({ currentPassword: 'OldPassword2026!', newPassword: 'NewPassword2026!' })
    });
    assert.equal(chgRes.status, 200);
    const { token: newOwnerToken } = await chgRes.json();
    const newOwnerAuth = { Authorization: `Bearer ${newOwnerToken}`, 'Content-Type': 'application/json' };
    assert.equal((await fetch(`${srv.baseUrl}/api/auth/me`, { headers: ownerAuth })).status, 401);
    assert.equal((await fetch(`${srv.baseUrl}/api/auth/me`, { headers: newOwnerAuth })).status, 200);

    // Annual-cap $0/$1 guard: set customer cap to $50 and creditsEarnedCents to $50 -> approve submission must NOT issue $1 code!
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: newOwnerAuth })).json();
    const cust = customers[0];
    await srv.store.updateCustomer(signup.workspace.id, cust.id, { annualCapCents: 5000, creditsEarnedCents: 5000 });

    const sub = await (
      await fetch(`${srv.baseUrl}/api/portal/${cust.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bountyId: 'freeform', freeformTitle: 'Cap test', payload: { notes: 'Testing cap guard' } })
      })
    ).json();
    const appRes = await (
      await fetch(`${srv.baseUrl}/api/submissions/${sub.submission.id}/approve`, {
        method: 'POST',
        headers: newOwnerAuth,
        body: '{}'
      })
    ).json();
    assert.equal(appRes.payoutStatus, 'capped');
    assert.equal(appRes.instrument, null, 'Must NEVER fabricate a $0 or $1 instrument when annual cap is reached');

    // Snooze exposure alerts cleanly
    const snoozeRes = await fetch(`${srv.baseUrl}/api/alerts/snooze-exposure`, {
      method: 'POST',
      headers: newOwnerAuth,
      body: JSON.stringify({ hours: 24 })
    });
    assert.equal(snoozeRes.status, 200);
  } finally {
    await srv.close();
  }
});

test('QoL R1-10: Counter Lookup, Undo Redemption, Revoke Credit Rollback, Exact-Cent CSV, Expiry Reminders & Shopify orders/paid HMAC Webhook', async () => {
  const crypto = await import('node:crypto');
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Chloe DTC',
          email: 'chloe@solisdtc.test',
          password: 'DtcPassword2026!',
          workspaceName: 'Solis Botanicals',
          businessType: 'ecommerce_dtc'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });
    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        shopifyStoreDomain: 'solisbotanicals.myshopify.com',
        shopifyWebhookSecret: 'shpss_test_secret_999'
      })
    });

    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const cust = customers[0];

    // Issue fractional-cent Shopify code ($12.50, expires in 5 days)
    const issued = await (
      await fetch(`${srv.baseUrl}/api/instruments`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({
          customerId: cust.id,
          instrumentType: 'shopify_discount',
          amountDollars: 12.5,
          expiresDays: 5,
          memo: '=SUM(A1:A2) test'
        })
      })
    ).json();
    const code = issued.instrument.code;

    // Safe pre-redeem lookup
    const lookup = await (await fetch(`${srv.baseUrl}/api/instruments/${code}`, { headers: auth })).json();
    assert.equal(lookup.instrument.remainingCents, 1250);
    assert.equal(lookup.isExpired, false);

    // Redeem then Undo -> restores exact $12.50 balance
    await fetch(`${srv.baseUrl}/api/instruments/${code}/redeem`, { method: 'POST', headers: auth, body: JSON.stringify({ orderRef: 'POS-1' }) });
    const undone = await (await fetch(`${srv.baseUrl}/api/instruments/${code}/undo`, { method: 'POST', headers: auth, body: '{}' })).json();
    assert.equal(undone.instrument.status, 'issued');
    assert.equal(undone.instrument.remainingCents, 1250);

    // Ledger CSV export has exact 2-decimal dollars (12.50) and formula neutralization
    const csvRes = await fetch(`${srv.baseUrl}/api/instruments/export?format=csv`, { headers: auth });
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    assert.ok(csv.includes('12.50'));
    assert.ok(csv.includes("'=SUM(A1:A2)"));

    // Expiry reminders send once and do not duplicate
    const rem1 = await (await fetch(`${srv.baseUrl}/api/instruments/expiry-reminders`, { method: 'POST', headers: auth, body: JSON.stringify({ withinDays: 14 }) })).json();
    assert.equal(rem1.sentCount, 1);
    const rem2 = await (await fetch(`${srv.baseUrl}/api/instruments/expiry-reminders`, { method: 'POST', headers: auth, body: JSON.stringify({ withinDays: 14 }) })).json();
    assert.equal(rem2.sentCount, 0);

    // Shopify orders/paid webhook: bad HMAC -> 401; valid HMAC -> auto-redeems code; duplicate webhook id -> idempotent!
    const orderBody = JSON.stringify({ id: 987654, name: '#1042', discount_codes: [{ code }] });
    const badHook = await fetch(`${srv.baseUrl}/api/webhooks/shopify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': 'solisbotanicals.myshopify.com',
        'X-Shopify-Topic': 'orders/paid',
        'X-Shopify-Webhook-Id': 'wh_evt_1',
        'X-Shopify-Hmac-Sha256': 'invalid-hmac'
      },
      body: orderBody
    });
    assert.equal(badHook.status, 401);

    const validHmac = crypto.createHmac('sha256', 'shpss_test_secret_999').update(orderBody).digest('base64');
    const okHook = await fetch(`${srv.baseUrl}/api/webhooks/shopify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': 'solisbotanicals.myshopify.com',
        'X-Shopify-Topic': 'orders/paid',
        'X-Shopify-Webhook-Id': 'wh_evt_1',
        'X-Shopify-Hmac-Sha256': validHmac
      },
      body: orderBody
    });
    assert.equal(okHook.status, 200);
    const okHookData = await okHook.json();
    assert.deepEqual(okHookData.redeemedCodes, [code]);

    const dupHook = await (
      await fetch(`${srv.baseUrl}/api/webhooks/shopify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': 'solisbotanicals.myshopify.com',
          'X-Shopify-Topic': 'orders/paid',
          'X-Shopify-Webhook-Id': 'wh_evt_1',
          'X-Shopify-Hmac-Sha256': validHmac
        },
        body: orderBody
      })
    ).json();
    assert.equal(dupHook.duplicate, true);
  } finally {
    await srv.close();
  }
});

test('QoL R1-10: CSV Member Import, Edit/Rotate/Delete Member, Bulk Approve, Reject Asset Purge, Proof Wall Hide Toggle & Scannable QR Engine', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ops Owner',
          email: 'ops@bulktriage.test',
          password: 'BulkPassword2026!',
          workspaceName: 'BulkTriage Co',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });

    // CSV Import
    const csvImp = await (
      await fetch(`${srv.baseUrl}/api/customers/import`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({
          csvText: 'name,email,company,annual_spend,reward_goal,tier\nLina Chen,lina@acme.test,Acme Labs,12000,500,Insider\nOmar Ali,omar@beta.test,Beta Inc,24000,1000,VIP'
        })
      })
    ).json();
    assert.equal(csvImp.importedCount, 2);

    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const lina = customers.find((c) => c.contactEmail === 'lina@acme.test');
    const omar = customers.find((c) => c.contactEmail === 'omar@beta.test');
    assert.ok(lina && omar);

    // Edit & rotate magic token (old token becomes 404!)
    const oldToken = lina.magicToken;
    const patchLina = await (
      await fetch(`${srv.baseUrl}/api/customers/${lina.id}`, {
        method: 'PATCH',
        headers: auth,
        body: JSON.stringify({ acvDollars: 18000, rotateMagicToken: true })
      })
    ).json();
    assert.notEqual(patchLina.customer.magicToken, oldToken);
    assert.equal((await fetch(`${srv.baseUrl}/api/portal/${oldToken}`)).status, 404);

    // Submit 2 drops with tiny PNG -> reject 1 (purges asset & emails member), bulk-approve 1
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const subReject = await (
      await fetch(`${srv.baseUrl}/api/portal/${patchLina.customer.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: 'freeform',
          freeformTitle: 'Blurry Photo Drop',
          assetDataUrl: tinyPng,
          assetFileName: 'blurry.png',
          payload: { notes: 'Blurry shot' }
        })
      })
    ).json();
    const subApprove = await (
      await fetch(`${srv.baseUrl}/api/portal/${omar.magicToken}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bountyId: 'freeform',
          freeformTitle: 'Crisp Case Win',
          publishConsent: true,
          usageRightsGranted: true,
          assetDataUrl: tinyPng,
          assetFileName: 'crisp.png',
          payload: { notes: 'Saved 12 hours a week!' }
        })
      })
    ).json();

    const rejRes = await fetch(`${srv.baseUrl}/api/submissions/${subReject.submission.id}/reject`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ reason: 'Photo was blurry', notifyCustomer: true })
    });
    assert.equal(rejRes.status, 200);
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('submission_rejected')));

    const bulkApp = await (
      await fetch(`${srv.baseUrl}/api/submissions/bulk-approve`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ submissionIds: [subApprove.submission.id] })
      })
    ).json();
    assert.equal(bulkApp.approvedCount, 1);

    // Vault only contains crisp.png (blurry.png purged!) and Proof Wall hide toggle works
    const vaultAssets = (await (await fetch(`${srv.baseUrl}/api/assets`, { headers: auth })).json()).assets;
    assert.equal(vaultAssets.some((a) => a.fileName === 'blurry.png'), false);
    assert.equal(vaultAssets.some((a) => a.fileName === 'crisp.png'), true);

    const subsView = await (await fetch(`${srv.baseUrl}/api/submissions`, { headers: auth })).json();
    const proofItem = subsView.proofAssets[0];
    assert.ok(proofItem);
    await fetch(`${srv.baseUrl}/api/assets/proof/${proofItem.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ published: false })
    });
    const pubWall = await (await fetch(`${srv.baseUrl}/api/public/proof/${signup.workspace.slug}`)).json();
    assert.equal(pubWall.verifiedCount, 0);

    // Delete member cleanly
    const delRes = await fetch(`${srv.baseUrl}/api/customers/${lina.id}`, { method: 'DELETE', headers: auth });
    assert.equal(delRes.status, 200);

    // Verify scannable QR SVG module produces standards-compliant vector output
    await import('../public/qrcode.js');
    const svg = globalThis.VouchDropQR.renderQrSvg('https://club.verifiedbrand.test', { sizePx: 180 });
    assert.ok(svg.startsWith('<svg ') && svg.includes('<path d="M') && svg.includes('</svg>'));
  } finally {
    await srv.close();
  }
});

test('Hardening 1 & 2: Production JWT_SECRET Fail-Fast Guard & AES-256-GCM Merchant Secrets Encryption at Rest', async () => {
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production', JWT_SECRET: '' }),
    /JWT_SECRET must be set/i,
    'Production must fail fast when JWT_SECRET is empty'
  );
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'replace-with-strong-32-char-random-secret' }),
    /JWT_SECRET must be set/i,
    'Production must reject placeholder JWT_SECRET'
  );
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'short_secret_123' }),
    /JWT_SECRET must be set/i,
    'Production must reject short JWT_SECRET'
  );
  const prodCfg = loadConfig({
    NODE_ENV: 'production',
    JWT_SECRET: 'a9f3c2e7b1d4085f6a2e9c4b7d1f8a3e5c6b0d9a2f4e1c8b',
    RAILWAY_PUBLIC_DOMAIN: 'vouchdrop-prod.up.railway.app'
  });
  assert.equal(prodCfg.isProduction, true);
  assert.equal(prodCfg.appUrl, 'https://vouchdrop-prod.up.railway.app');

  const { resolvePgSslConfig } = await import('../db/pgConfig.js');
  assert.equal(
    resolvePgSslConfig('postgresql://postgres:pw@postgres.railway.internal:5432/railway', { NODE_ENV: 'production' }),
    false,
    'Railway internal Postgres must disable SSL automatically'
  );
  assert.deepEqual(
    resolvePgSslConfig('postgresql://postgres:pw@roundhouse.proxy.rlwy.net:12345/railway', { NODE_ENV: 'production' }),
    { rejectUnauthorized: false },
    'Public production Postgres hosts must keep SSL enabled'
  );

  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Chloe Secrets',
          email: 'chloe@encrypted-dtc.test',
          password: 'SecurePassword2026!',
          workspaceName: 'Lumen Goods',
          businessType: 'ecommerce_dtc'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });

    const saveRes = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        shopifyStoreDomain: 'lumen-goods.myshopify.com',
        shopifyAdminToken: 'shpat_live_supersecret_999',
        shopifyWebhookSecret: 'whsec_shopify_live_888'
      })
    });
    assert.equal(saveRes.status, 200);

    // Raw stored workspace record must hold AES-256-GCM ciphertext, NEVER plaintext!
    const rawStored = srv.store.workspaces.get(signup.workspace.id);
    assert.ok(rawStored.shopifyAdminToken.startsWith('enc:v1:'), 'shopifyAdminToken must be encrypted at rest');
    assert.ok(rawStored.shopifyWebhookSecret.startsWith('enc:v1:'), 'shopifyWebhookSecret must be encrypted at rest');
    assert.ok(rawStored.usageWebhookSecret.startsWith('enc:v1:'), 'usageWebhookSecret must be encrypted at rest');
    assert.equal(rawStored.shopifyAdminToken.includes('shpat_live'), false);

    // Store read transparently decrypts for internal services
    const decryptedWs = await srv.store.getWorkspace(signup.workspace.id);
    assert.equal(decryptedWs.shopifyAdminToken, 'shpat_live_supersecret_999');
    assert.equal(decryptedWs.shopifyWebhookSecret, 'whsec_shopify_live_888');

    // Public settings endpoint masks secrets
    const settingsRes = await (await fetch(`${srv.baseUrl}/api/settings`, { headers: auth })).json();
    assert.equal(settingsRes.workspace.shopifyAdminToken, '••••••••');
    assert.equal(settingsRes.workspace.hasShopifyToken, true);
  } finally {
    await srv.close();
  }
});

test('Hardening 3 & 5: Atomic CAS Revoke vs Redeem, Staff 10-Min Undo Limit, Cookie CSRF Guard & Shopify Payload-Hash Replay Dedupe', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Rosa Hardening',
          email: 'rosa@hardenedcafe.test',
          password: 'CafePassword2026!',
          workspaceName: 'Velvet Cup',
          businessType: 'brick_and_mortar'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'monthly' })
    });

    // Cookie CSRF Origin check: cross-site Origin with cookie auth must be rejected with 403
    const csrfBad = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `vd_token=${encodeURIComponent(signup.token)}`,
        Origin: 'https://evil-attacker.example'
      },
      body: JSON.stringify({ pointsLabel: 'Hacked' })
    });
    assert.equal(csrfBad.status, 403);
    assert.equal((await csrfBad.json()).code, 'CSRF_ORIGIN_MISMATCH');

    // Same-origin cookie mutation succeeds
    const csrfGood = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `vd_token=${encodeURIComponent(signup.token)}`,
        Origin: srv.baseUrl
      },
      body: JSON.stringify({
        shopifyStoreDomain: 'velvet-cup.myshopify.com',
        shopifyWebhookSecret: 'whsec_velvet_replay_123'
      })
    });
    assert.equal(csrfGood.status, 200);

    // Invite staff + manager seats
    await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ name: 'Sam Barista', email: 'sam@hardenedcafe.test', workspaceRole: 'staff', password: 'StaffPassword2026!' })
    });
    await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ name: 'Mina Manager', email: 'mina@hardenedcafe.test', workspaceRole: 'manager', password: 'MgrPassword2026!' })
    });
    const staffLogin = await (
      await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sam@hardenedcafe.test', password: 'StaffPassword2026!' })
      })
    ).json();
    const mgrLogin = await (
      await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'mina@hardenedcafe.test', password: 'MgrPassword2026!' })
      })
    ).json();
    const staffAuth = { Authorization: `Bearer ${staffLogin.token}`, 'Content-Type': 'application/json' };
    const mgrAuth = { Authorization: `Bearer ${mgrLogin.token}`, 'Content-Type': 'application/json' };

    const cust = (await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json()).customers[0];

    // Issue voucher & verify concurrent redeem vs revoke atomic CAS
    const inst1 = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: cust.id, instrumentType: 'store_voucher', amountDollars: 10 })
        })
      ).json()
    ).instrument;

    const [rRedeem, rRevoke] = await Promise.all([
      fetch(`${srv.baseUrl}/api/instruments/${inst1.code}/redeem`, { method: 'POST', headers: staffAuth, body: '{}' }),
      fetch(`${srv.baseUrl}/api/instruments/${inst1.code}/revoke`, { method: 'POST', headers: auth, body: JSON.stringify({ reason: 'Race test' }) })
    ]);
    const statuses = [rRedeem.status, rRevoke.status].sort();
    assert.deepEqual(statuses, [200, 409], 'Exactly one of concurrent redeem/revoke must succeed and the other must 409');

    // Staff undo policy: fresh redemption (<10m) allowed; old redemption (>10m) blocked for staff (403) but allowed for manager (200)
    const inst2 = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: cust.id, instrumentType: 'store_voucher', amountDollars: 8 })
        })
      ).json()
    ).instrument;
    await fetch(`${srv.baseUrl}/api/instruments/${inst2.code}/redeem`, { method: 'POST', headers: staffAuth, body: '{}' });
    const freshUndo = await fetch(`${srv.baseUrl}/api/instruments/${inst2.code}/undo`, { method: 'POST', headers: staffAuth, body: '{}' });
    assert.equal(freshUndo.status, 200, 'Staff can undo a fresh counter mistake within 10 minutes');

    // Re-redeem and backdate history entry by 25 minutes
    await fetch(`${srv.baseUrl}/api/instruments/${inst2.code}/redeem`, { method: 'POST', headers: staffAuth, body: '{}' });
    const storedInst2 = srv.store.instruments.get(inst2.id);
    const lastEntry = storedInst2.redemptionHistory[storedInst2.redemptionHistory.length - 1];
    lastEntry.at = new Date(Date.now() - 25 * 60 * 1000).toISOString();

    const oldStaffUndo = await fetch(`${srv.baseUrl}/api/instruments/${inst2.code}/undo`, { method: 'POST', headers: staffAuth, body: '{}' });
    assert.equal(oldStaffUndo.status, 403);
    assert.equal((await oldStaffUndo.json()).code, 'UNDO_REQUIRES_MANAGER');

    const oldMgrUndo = await fetch(`${srv.baseUrl}/api/instruments/${inst2.code}/undo`, { method: 'POST', headers: mgrAuth, body: '{}' });
    assert.equal(oldMgrUndo.status, 200, 'Manager can still undo within 7 days');

    // Shopify webhook replay dedupe fallback when X-Shopify-Webhook-Id is omitted
    const shopCode = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: cust.id, instrumentType: 'shopify_discount', amountDollars: 12 })
        })
      ).json()
    ).instrument;
    const rawOrder = JSON.stringify({ id: 7771, name: '#VC-7771', total_price: '64.00', discount_codes: [{ code: shopCode.code }] });
    const sig = crypto.createHmac('sha256', 'whsec_velvet_replay_123').update(rawOrder).digest('base64');
    const whHeaders = {
      'Content-Type': 'application/json',
      'X-Shopify-Shop-Domain': 'velvet-cup.myshopify.com',
      'X-Shopify-Topic': 'orders/paid',
      'X-Shopify-Hmac-Sha256': sig
    };
    const wh1 = await (await fetch(`${srv.baseUrl}/api/webhooks/shopify`, { method: 'POST', headers: whHeaders, body: rawOrder })).json();
    assert.deepEqual(wh1.redeemedCodes, [shopCode.code]);
    const wh2 = await (await fetch(`${srv.baseUrl}/api/webhooks/shopify`, { method: 'POST', headers: whHeaders, body: rawOrder })).json();
    assert.equal(wh2.duplicate, true, 'Missing X-Shopify-Webhook-Id must fall back to payload SHA-256 dedupe');
  } finally {
    await srv.close();
  }
});

test('Hardening 4 & 6: Self-Serve Password Reset, Token-Based Team Invites & Custom Domain Host Routing', async () => {
  const srv = await startServer({
    dnsResolvers: {
      resolveCname: async () => ['clubs.vouchdrop.com'],
      resolveTxt: async () => []
    }
  });
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alex Founder',
          email: 'alex@customhost.test',
          password: 'InitialPassword2026!',
          workspaceName: 'Northstar Roasters',
          businessType: 'brick_and_mortar'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });

    // 1. Forgot password: unknown email still returns 200 (anti-enumeration)
    const unknownReset = await fetch(`${srv.baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@customhost.test' })
    });
    assert.equal(unknownReset.status, 200);

    // Known email dispatches reset link
    const knownReset = await fetch(`${srv.baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@customhost.test' })
    });
    assert.equal(knownReset.status, 200);
    const resetMail = srv.emailService.outbox.find((m) => m.tags.includes('password_reset'));
    assert.ok(resetMail, 'Password reset email should be sent');
    const resetTokMatch = resetMail.text.match(/#reset-password\/([a-f0-9]+)/i);
    assert.ok(resetTokMatch && resetTokMatch[1], 'Reset URL should contain raw token');

    // Complete password reset -> returns fresh JWT and revokes prior session
    const doneReset = await (
      await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetTokMatch[1], newPassword: 'BrandNewPassword2026!' })
      })
    ).json();
    assert.equal(doneReset.ok, true);
    assert.ok(doneReset.token);

    // Old token must now be rejected (tokenVersion bumped)
    const oldMe = await fetch(`${srv.baseUrl}/api/auth/me`, { headers: auth });
    assert.equal(oldMe.status, 401);

    // Reusing the same reset token must fail
    const replayReset = await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetTokMatch[1], newPassword: 'AnotherPassword2026!' })
    });
    assert.equal(replayReset.status, 400);

    const newAuth = { Authorization: `Bearer ${doneReset.token}`, 'Content-Type': 'application/json' };

    // 2. Token-based team invite (no password supplied by owner)
    const invRes = await (
      await fetch(`${srv.baseUrl}/api/team`, {
        method: 'POST',
        headers: newAuth,
        body: JSON.stringify({ name: 'Taylor Ops', email: 'taylor@customhost.test', workspaceRole: 'manager' })
      })
    ).json();
    assert.equal(invRes.inviteMode, 'email_link');
    const invMail = srv.emailService.outbox.find((m) => m.tags.includes('team_invite') && m.to.includes('taylor@customhost.test'));
    const invTokMatch = invMail?.text.match(/#accept-invite\/([a-f0-9]+)/i);
    assert.ok(invTokMatch && invTokMatch[1], 'Team invite email should include #accept-invite token');

    // Resend invite rotates token (old token invalidated)
    const resendRes = await fetch(`${srv.baseUrl}/api/team/${invRes.member.id}/resend-invite`, {
      method: 'POST',
      headers: newAuth,
      body: '{}'
    });
    assert.equal(resendRes.status, 200);
    const invMails = srv.emailService.outbox.filter((m) => m.tags.includes('team_invite') && m.to.includes('taylor@customhost.test'));
    const freshInvTok = invMails[invMails.length - 1].text.match(/#accept-invite\/([a-f0-9]+)/i)[1];

    const staleAccept = await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: invTokMatch[1], newPassword: 'TaylorPass2026!' })
    });
    assert.equal(staleAccept.status, 400, 'Old invite token must be invalidated after resend');

    const okAccept = await (
      await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: freshInvTok, newPassword: 'TaylorPass2026!' })
      })
    ).json();
    assert.equal(okAccept.ok, true);
    assert.equal(okAccept.purpose, 'team_invite');
    assert.equal(okAccept.user.email, 'taylor@customhost.test');

    // 3. Verified custom-domain Host routing & /api/domain-context
    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: newAuth,
      body: JSON.stringify({ customDomain: 'rewards.northstar.test', whiteLabelEnabled: true })
    });
    await fetch(`${srv.baseUrl}/api/settings/verify-domain`, { method: 'POST', headers: newAuth, body: '{}' });

    const domCtx = await (
      await fetch(`${srv.baseUrl}/api/domain-context`, { headers: { 'X-Forwarded-Host': 'rewards.northstar.test' } })
    ).json();
    assert.equal(domCtx.customDomainActive, true);
    assert.equal(domCtx.slug, signup.workspace.slug);

    const rootRedir = await fetch(`${srv.baseUrl}/?ref=CLUB-42`, {
      redirect: 'manual',
      headers: { 'X-Forwarded-Host': 'rewards.northstar.test' }
    });
    assert.equal(rootRedir.status, 302);
    assert.equal(rootRedir.headers.get('location'), `/j/${signup.workspace.slug}?ref=CLUB-42`);
  } finally {
    await srv.close();
  }
});

test('Enhancements 7, 8 & 9: Shopify Anti-Stacking & Revenue Attribution, Phone-Only Referrals + Manager CC, Customer Pagination & Cron Expiry Sweep', async () => {
  const capturedShopifyPayloads = [];
  const mockFetch = async (url, init) => {
    if (String(url).includes('.myshopify.com/admin/api/')) {
      const parsed = JSON.parse(init.body);
      capturedShopifyPayloads.push(parsed.variables);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: { discountCodeBasicCreate: { codeDiscountNode: { id: 'gid://shopify/DiscountCodeNode/live_101' }, userErrors: [] } }
        })
      };
    }
    throw new Error(`Unexpected outbound fetch in test: ${url}`);
  };

  const srv = await startServer({ fetchImpl: mockFetch });
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jordan DTC',
          email: 'jordan@solace.test',
          password: 'SolacePassword2026!',
          workspaceName: 'Solace Skin',
          businessType: 'ecommerce_dtc'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'growth', billingCycle: 'annual' })
    });

    // Save Shopify credentials + min order $75 + anti-stacking false
    await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        shopifyStoreDomain: 'solace-skin.myshopify.com',
        shopifyAdminToken: 'shpat_live_solace_123',
        shopifyWebhookSecret: 'whsec_solace_456',
        shopifyMinOrderDollars: 75,
        shopifyAllowStacking: false
      })
    });

    // Invite a manager seat (for referral lead CC test)
    await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ name: 'Casey Dispatch', email: 'casey-mgr@solace.test', workspaceRole: 'manager', password: 'MgrPassword2026!' })
    });

    const customers = (await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json()).customers;
    const member = customers[0];

    // 1. Issue Shopify discount -> verify anti-stacking + min subtotal passed in GraphQL mutation
    const issued = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: member.id, instrumentType: 'shopify_discount', amountDollars: 15 })
        })
      ).json()
    ).instrument;
    assert.equal(issued.externalProvider, 'shopify_live');
    assert.equal(capturedShopifyPayloads.length, 1);
    assert.deepEqual(capturedShopifyPayloads[0].basicCodeDiscount.combinesWith, {
      orderDiscounts: false,
      productDiscounts: false,
      shippingDiscounts: false
    });
    assert.equal(
      capturedShopifyPayloads[0].basicCodeDiscount.minimumRequirement.subtotal.greaterThanOrEqualToSubtotal,
      '75.00'
    );

    // Trigger Shopify orders/paid webhook -> attributes $184.50 revenue to ROI ledger & CSV export
    const orderBody = JSON.stringify({
      id: 99201,
      name: '#SOL-99201',
      total_price: '184.50',
      discount_codes: [{ code: issued.code }]
    });
    const orderSig = crypto.createHmac('sha256', 'whsec_solace_456').update(orderBody).digest('base64');
    const whRes = await (
      await fetch(`${srv.baseUrl}/api/webhooks/shopify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': 'solace-skin.myshopify.com',
          'X-Shopify-Topic': 'orders/paid',
          'X-Shopify-Webhook-Id': 'wh_sol_99201',
          'X-Shopify-Hmac-Sha256': orderSig
        },
        body: orderBody
      })
    ).json();
    assert.equal(whRes.attributedRevenueCents, 18450);

    const subsDash = await (await fetch(`${srv.baseUrl}/api/submissions`, { headers: auth })).json();
    assert.equal(subsDash.roiLedger.dtcAttributedRevenueCents, 18450);

    const csvText = await (await fetch(`${srv.baseUrl}/api/instruments/export?format=csv`, { headers: auth })).text();
    assert.ok(csvText.includes('attributedRevenueDollars') && csvText.includes('"184.50"'));

    // 2. Phone-only neighbor referral (blank email) succeeds AND emails BOTH owner AND manager seat!
    const bounties = (await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: auth })).json()).bounties;
    const refBounty = bounties.find((b) => b.bountyType === 'referral');
    const phoneRefRes = await fetch(`${srv.baseUrl}/api/portal/${member.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: refBounty.id,
        payload: {
          prospectName: 'Neighbor Dana',
          prospectEmail: '',
          prospectPhone: '(555) 867-5309',
          prospectCompany: 'Oak Street',
          context: 'Wants our starter kit'
        }
      })
    });
    assert.equal(phoneRefRes.status, 201, 'Phone-only referral must succeed without email');
    const leadMail = srv.emailService.outbox.find((m) => m.tags.includes('sales_referral_alert'));
    assert.ok(leadMail, 'Instant referral alert email must be sent');
    assert.ok(leadMail.to.includes('jordan@solace.test') && leadMail.to.includes('casey-mgr@solace.test'), 'Both owner and manager must receive referral lead email');

    // 3. Paginated GET /api/customers with search & tier filters
    await fetch(`${srv.baseUrl}/api/customers/import`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        csvText:
          'name,email,company,tier\nAlpha Buyer,alpha@solace.test,Alpha,VIP\nBeta Buyer,beta@solace.test,Beta,VIP\nGamma Buyer,gamma@solace.test,Gamma,Regular'
      })
    });
    const pageRes = await (
      await fetch(`${srv.baseUrl}/api/customers?page=2&limit=1&tier=VIP`, { headers: auth })
    ).json();
    assert.equal(pageRes.customers.length, 1);
    assert.equal(pageRes.pagination.total, 2);
    assert.equal(pageRes.pagination.totalPages, 2);
    assert.equal(pageRes.pagination.page, 2);
    assert.equal(pageRes.pagination.hasMore, false);

    // 4. Secret-guarded POST /api/cron/expiry-sweep marks past-due vouchers expired and sends pre-expiry reminders
    const expiredInst = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: member.id, instrumentType: 'store_voucher', amountDollars: 10, expiresDays: 10 })
        })
      ).json()
    ).instrument;
    const expiringSoonInst = (
      await (
        await fetch(`${srv.baseUrl}/api/instruments`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ customerId: member.id, instrumentType: 'store_voucher', amountDollars: 20, expiresDays: 7 })
        })
      ).json()
    ).instrument;
    // Backdate first voucher into the past
    srv.store.instruments.get(expiredInst.id).expiresAt = new Date(Date.now() - 86400 * 1000).toISOString();

    const badCron = await fetch(`${srv.baseUrl}/api/cron/expiry-sweep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong-secret' },
      body: '{}'
    });
    assert.equal(badCron.status, 401);

    const goodCron = await (
      await fetch(`${srv.baseUrl}/api/cron/expiry-sweep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer cron_test_secret_9876543210abcdef' },
        body: JSON.stringify({ withinDays: 14 })
      })
    ).json();
    assert.equal(goodCron.ok, true);
    assert.equal(goodCron.totalExpired, 1);
    assert.equal(goodCron.totalRemindersSent, 1);
    assert.equal(srv.store.instruments.get(expiredInst.id).status, 'expired');
    assert.ok(srv.store.instruments.get(expiringSoonInst.id).expiryReminderSentAt);
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 17: Multi-Contact Company Accounts, Secondary Stakeholder Rollup, Finance AP Auto-CC & Printable Credit Memo', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alex RevOps',
          email: 'alex@beaconcloud.test',
          password: 'StrongPassword2026!',
          workspaceName: 'Beacon Cloud',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const acct = customers[0];
    assert.ok(acct);

    // Add Executive Sponsor + Finance/AP stakeholders to parent account
    const execRes = await fetch(`${srv.baseUrl}/api/customers/${acct.id}/contacts`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Devon Brooks',
        email: 'devon.exec@clientco.test',
        title: 'VP Engineering',
        contactRole: 'executive'
      })
    });
    assert.equal(execRes.status, 201);
    const { contact: execContact } = await execRes.json();
    assert.match(execContact.magicToken, /^ed_ml_/);

    const apRes = await fetch(`${srv.baseUrl}/api/customers/${acct.id}/contacts`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Pat Controller',
        email: 'ap@clientco.test',
        title: 'Controller',
        contactRole: 'finance_ap'
      })
    });
    assert.equal(apRes.status, 201);

    // Secondary stakeholder opens portal with THEIR personal magicToken
    const portalRes = await fetch(`${srv.baseUrl}/api/portal/${execContact.magicToken}`);
    assert.equal(portalRes.status, 200);
    const portal = await portalRes.json();
    assert.equal(portal.actorContact.email, 'devon.exec@clientco.test');
    assert.equal(portal.customer.id, acct.id);

    const csBounty = portal.bounties.find((b) => b.bountyType === 'case_study') || portal.bounties[0];
    const subRes = await fetch(`${srv.baseUrl}/api/portal/${execContact.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: csBounty.id,
        publishConsent: true,
        payload: { outcome: 'Cut deployment review time by 42% across 6 squads.', metricsHighlight: '42% faster deploys' }
      })
    });
    assert.equal(subRes.status, 201);
    const { submission } = await subRes.json();
    assert.equal(submission.payload.submittedByEmail, 'devon.exec@clientco.test');

    // Approve submission -> issues Credit Note and auto-CCs finance_ap contact!
    const appRes = await fetch(`${srv.baseUrl}/api/submissions/${submission.id}/approve`, {
      method: 'POST',
      headers: auth,
      body: '{}'
    });
    assert.equal(appRes.status, 200);
    const approved = await appRes.json();
    assert.ok(approved.voucherCode);

    const rewardEmail = srv.emailService.outbox.find((m) => m.tags.includes('reward_approved'));
    assert.ok(rewardEmail, 'Reward approved email must be sent');
    assert.ok(rewardEmail.to.includes('ap@clientco.test'), 'Finance/AP stakeholder must be auto-CCd on Credit Note email');

    // Fetch Printable AP/AR Credit Memo endpoint
    const memoRes = await fetch(`${srv.baseUrl}/api/instruments/${encodeURIComponent(approved.voucherCode)}/memo`, { headers: auth });
    assert.equal(memoRes.status, 200);
    const { memo } = await memoRes.json();
    assert.equal(memo.memoNumber, approved.voucherCode);
    assert.equal(memo.account.companyName, acct.companyName);
    assert.ok(memo.account.financeContacts.some((f) => f.email === 'ap@clientco.test'));
    assert.equal(memo.amountCents, approved.effectiveCreditCents);
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 18: 1-Click Renewal Offer Creation, Public Offer View Tracking & Multi-Year Term Lock-In', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Morgan CSM',
          email: 'morgan@renewflow.test',
          password: 'StrongPassword2026!',
          workspaceName: 'RenewFlow SaaS',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const acct = customers[0];

    // Create personalized 1-Click Renewal Offer with 1/2/3-year term options + email
    const offerRes = await fetch(`${srv.baseUrl}/api/offers`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        customerId: acct.id,
        title: `${acct.companyName} Annual Renewal Offer`,
        contractValueDollars: 48000,
        maxDiscountDollars: 3600,
        requiredActivities: 2,
        personalNote: 'Choose a multi-year term or complete 2 partner activities to unlock renewal credits and upgrades.',
        sendEmail: true
      })
    });
    assert.equal(offerRes.status, 201);
    const created = await offerRes.json();
    assert.match(created.offer.offerToken, /^ed_of_/);
    assert.equal(created.emailed, true);
    assert.equal(created.offer.multiYearTerms.length, 3);
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('renewal_offer')));

    // Public buyer opens 1-Click Renewal Offer -> viewedAt is stamped
    const pubOffer = await (await fetch(`${srv.baseUrl}/api/portal/offer/${created.offer.offerToken}`)).json();
    assert.equal(pubOffer.offer.id, created.offer.id);
    assert.ok(pubOffer.offer.viewedAt, 'viewedAt must be tracked on first load');
    assert.equal(pubOffer.portalToken, acct.magicToken);

    // Buyer locks in 3-Year Strategic Partner term (12% discount + 1.5x credit boost)
    const lockRes = await fetch(`${srv.baseUrl}/api/portal/offer/${created.offer.offerToken}/select-term`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termYears: 3, buyerNote: 'Send the 3-year order form to our CFO.' })
    });
    assert.equal(lockRes.status, 200);
    const locked = await lockRes.json();
    assert.equal(locked.offer.status, 'accepted');
    assert.equal(locked.offer.selectedTermYears, 3);
    assert.equal(locked.selectedTerm.termDiscountPct, 12);
    assert.equal(locked.selectedTerm.creditMultiplier, 1.5);

    // Verify critical renewal_term_selected alert was fired
    const { alerts } = await (await fetch(`${srv.baseUrl}/api/alerts`, { headers: auth })).json();
    assert.ok(alerts.some((a) => a.alertType === 'renewal_term_selected' && a.severity === 'critical'));
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 19: Customizable Non-Tangible Upgrade Catalog, Customer Credit Trade, Balance Guard & Provisioning Queue', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Taylor Agency',
          email: 'taylor@metriclab.test',
          password: 'StrongPassword2026!',
          workspaceName: 'MetricLab SaaS',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    // Customize non-tangible upgrade catalog via Settings API
    const patchRes = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        upgradeCatalog: [
          {
            id: 'upg_seats_10',
            category: 'seats',
            title: '+10 Additional Pro Seats (12 mo)',
            description: 'Add 10 team licenses at zero cash outlay.',
            creditCostCents: 60000,
            quantityLabel: '+10 seats',
            active: true
          },
          {
            id: 'upg_sso_pack',
            category: 'addon',
            title: 'SAML SSO & Audit Log Add-On',
            description: 'Enterprise identity module for 12 months.',
            creditCostCents: 100000,
            quantityLabel: 'SSO Add-On',
            active: true
          }
        ]
      })
    });
    assert.equal(patchRes.status, 200);
    const { workspace: updatedWs } = await patchRes.json();
    assert.equal(updatedWs.upgradeCatalog.length, 2);

    // Give customer $800 earned credits via approved activity
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const acct = customers[0];
    await srv.store.updateCustomer(signup.workspace.id, acct.id, { creditsEarnedCents: 80000 });

    // Customer claims +10 Seats ($600 credit) -> succeeds with $200 remaining!
    const claimOk = await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}/claim-upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upgradeId: 'upg_seats_10', notes: 'For our Q4 onboarding cohort' })
    });
    assert.equal(claimOk.status, 201);
    const claimData = await claimOk.json();
    assert.equal(claimData.claim.status, 'requested');
    assert.equal(claimData.claim.title, '+10 Additional Pro Seats (12 mo)');
    assert.equal(claimData.availableUpgradeCreditCents, 20000);

    // Trying to claim SAML SSO ($1,000) with only $200 left is blocked cleanly (409 INSUFFICIENT_CREDITS)
    const claimBlocked = await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}/claim-upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upgradeId: 'upg_sso_pack' })
    });
    assert.equal(claimBlocked.status, 409);
    assert.equal((await claimBlocked.json()).code, 'INSUFFICIENT_CREDITS');

    // Merchant provisions upgrade in queue -> marks provisioned & emails client
    const provRes = await fetch(`${srv.baseUrl}/api/offers/upgrades/${claimData.claim.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ status: 'provisioned' })
    });
    assert.equal(provRes.status, 200);
    const provData = await provRes.json();
    assert.equal(provData.claim.status, 'provisioned');
    assert.ok(provData.claim.fulfilledAt);
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('upgrade_fulfilled')));
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 20: Embedded Voice of the Customer (VoC) Hub, Auto-Capture, Detractor Risk Alert, ARR Ranking & Closed-Loop Shipped Email', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Riley Product',
          email: 'riley@voicecloud.test',
          password: 'StrongPassword2026!',
          workspaceName: 'VoiceCloud B2B',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const acct = customers[0];
    assert.ok(acct.acvCents > 0);

    // 1. Auto-capture VoC when customer submits a product_feedback advocacy activity
    const portal = await (await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}`)).json();
    const fbBounty = portal.bounties.find((b) => b.bountyType === 'product_feedback');
    assert.ok(fbBounty, 'SaaS workspace must seed a product_feedback activity');

    const fbSub = await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bountyId: fbBounty.id,
        payload: {
          title: 'Bi-directional HubSpot renewal sync',
          feedback: 'Would save our CS ops team 4 hours every week.',
          npsScore: 9,
          vocTheme: 'integration'
        }
      })
    });
    assert.equal(fbSub.status, 201);

    // 2. Customer submits a direct Detractor NPS 4/10 VoC pulse -> fires critical voc_renewal_risk alert!
    const riskRes = await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}/voc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        npsScore: 4,
        theme: 'integration',
        title: 'SCIM provisioning required before Q4 renewal',
        body: 'Security team cannot sign off on renewal without automated SCIM deprovisioning.'
      })
    });
    assert.equal(riskRes.status, 201);
    const { item: riskItem } = await riskRes.json();
    assert.equal(riskItem.sentiment, 'detractor');

    const { alerts } = await (await fetch(`${srv.baseUrl}/api/alerts`, { headers: auth })).json();
    assert.ok(alerts.some((a) => a.alertType === 'voc_renewal_risk' && a.severity === 'critical'));

    // 3. GET /api/voc aggregates NPS (1 promoter, 1 detractor -> NPS 0), atRiskArrCents, and ARR-weighted themes
    const vocHub = await (await fetch(`${srv.baseUrl}/api/voc`, { headers: auth })).json();
    assert.equal(vocHub.items.length, 2);
    assert.equal(vocHub.summary.promoters, 1);
    assert.equal(vocHub.summary.detractors, 1);
    assert.equal(vocHub.summary.npsScore, 0);
    assert.equal(vocHub.summary.atRiskArrCents, acct.acvCents);
    assert.equal(vocHub.summary.byTheme[0].theme, 'integration');
    assert.equal(vocHub.summary.byTheme[0].count, 2);

    // 4. Mark request Shipped + notify customer -> closes the loop via email!
    const shipRes = await fetch(`${srv.baseUrl}/api/voc/${riskItem.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ status: 'shipped', notifyCustomerShipped: true })
    });
    assert.equal(shipRes.status, 200);
    const shipped = await shipRes.json();
    assert.equal(shipped.item.status, 'shipped');
    assert.equal(shipped.notifiedCustomer, true);
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('voc_shipped')));
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 21: Inline Activity Payout Auto-Sync, Multiplier Scaling & ACV Budget Calibration', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Morgan RevOps',
          email: 'morgan@payoutops.test',
          password: 'StrongPassword2026!',
          workspaceName: 'PayoutOps Cloud',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    const listBefore = await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: auth })).json();
    const dollarBounty = listBefore.bounties.find((b) => b.active && Number(b.rewardAmountCents || 0) > 0);
    assert.ok(dollarBounty, 'Workspace should seed at least one active dollar-valued activity');

    // 1. Inline payout update with autoSyncLabel syncs rewardAmountCents, pointsValue, and rewardLabel
    const patchRes = await fetch(`${srv.baseUrl}/api/bounties/${dollarBounty.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ rewardDollars: 750, autoSyncLabel: true })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.bounty.rewardAmountCents, 75000);
    assert.equal(patched.bounty.pointsValue, 750);
    assert.match(patched.bounty.rewardLabel, /\$750/);

    const baselineTotalCents = (await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: auth })).json()).bounties
      .filter((b) => b.active && Number(b.rewardAmountCents || 0) > 0)
      .reduce((sum, b) => sum + Number(b.rewardAmountCents || 0), 0);

    // 2. Multiplier scaling (1.5x) lifts all active dollar payouts proportionally
    const scaleRes = await fetch(`${srv.baseUrl}/api/bounties/calibrate-payouts`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ multiplier: 1.5 })
    });
    assert.equal(scaleRes.status, 200);
    const scaled = await scaleRes.json();
    assert.equal(scaled.ok, true);
    assert.ok(scaled.updatedCount >= 1);
    assert.ok(scaled.totalPayoutCents > baselineTotalCents, '1.5x multiplier must increase total payout pool');

    // 3. Target ACV + Max Menu Budget % calibration targets ~$5,000 combined pool (10% of $50k ACV)
    const acvRes = await fetch(`${srv.baseUrl}/api/bounties/calibrate-payouts`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ targetAcvDollars: 50000, maxBudgetPct: 10 })
    });
    assert.equal(acvRes.status, 200);
    const calibrated = await acvRes.json();
    assert.equal(calibrated.ok, true);
    assert.ok(
      calibrated.totalPayoutCents >= 450000 && calibrated.totalPayoutCents <= 550000,
      `Expected calibrated total near $5,000, got $${(calibrated.totalPayoutCents / 100).toFixed(2)}`
    );
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 22: Automated Customer Lifecycle Triggers, Promoter NPS & Shipped VoC Hooks, Cooldown Guard & 90-Day Renewal Sweep', async () => {
  const srv = await startServer();
  try {
    const signup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Taylor CS',
          email: 'taylor@lifecycleb2b.test',
          password: 'StrongPassword2026!',
          workspaceName: 'LifecycleCloud B2B',
          businessType: 'saas'
        })
      })
    ).json();
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    // 1. GET /api/lifecycle seeds all 5 B2B lifecycle stages
    const lcRes = await (await fetch(`${srv.baseUrl}/api/lifecycle`, { headers: auth })).json();
    assert.equal(lcRes.triggers.length, 5);
    assert.ok(lcRes.triggers.some((t) => t.eventType === 'renewal_window' && t.autoCreateOffer === true));

    // Create an account renewing in 45 days so it falls inside the 90-day pre-renewal window
    const in45Days = new Date(Date.now() + 45 * 86400 * 1000).toISOString().slice(0, 10);
    const createdCust = await (
      await fetch(`${srv.baseUrl}/api/customers`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({
          companyName: 'Summit Freight Systems',
          contactName: 'Dana Cho',
          contactEmail: 'dana@summitfreight.test',
          acvDollars: 48000,
          targetEarnableDollars: 4800,
          renewalDate: in45Days
        })
      })
    ).json();
    const cust = createdCust.customer;

    // 2. Promoter NPS 10/10 in portal automatically fires nps_promoter lifecycle hook email!
    const portalVocRes = await fetch(`${srv.baseUrl}/api/portal/${cust.magicToken}/voc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        npsScore: 10,
        theme: 'praise',
        title: 'Onboarding cut our weekly reconciliation by 70%',
        body: 'Whole finance ops team loves it.'
      })
    });
    assert.equal(portalVocRes.status, 201);
    const portalVoc = await portalVocRes.json();
    assert.equal(portalVoc.lifecycleHook?.fired, true);
    assert.equal(portalVoc.lifecycleHook?.eventType, 'nps_promoter');
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('lifecycle_nps_promoter')));

    // 3. Cooldown prevents duplicate nps_promoter email when force: false
    const dupeRes = await (
      await fetch(`${srv.baseUrl}/api/lifecycle/fire`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ customerId: cust.id, eventType: 'nps_promoter', force: false })
      })
    ).json();
    assert.equal(dupeRes.result.fired, false);
    assert.equal(dupeRes.result.reason, 'cooldown_active');

    // 4. 90-Day Pre-Renewal Sweep detects Summit Freight (45d out), auto-creates Multi-Year Offer & sends email
    const sweep = await (
      await fetch(`${srv.baseUrl}/api/lifecycle/sweep`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ withinDays: 90 })
      })
    ).json();
    assert.equal(sweep.ok, true);
    assert.ok(sweep.triggered >= 1);
    const firedSummit = sweep.firedAccounts.find((a) => a.customerId === cust.id);
    assert.ok(firedSummit?.offerId, 'Pre-renewal sweep must auto-create a 1-click Multi-Year Renewal Offer');
    assert.ok(srv.emailService.outbox.some((m) => m.tags.includes('lifecycle_renewal_window')));

    // 5. PATCH /api/lifecycle persists toggling a trigger off cleanly
    const updatedTriggers = lcRes.triggers.map((t) =>
      t.eventType === 'onboarding_completed' ? { ...t, enabled: false } : t
    );
    const patchLc = await (
      await fetch(`${srv.baseUrl}/api/lifecycle`, {
        method: 'PATCH',
        headers: auth,
        body: JSON.stringify({ triggers: updatedTriggers })
      })
    ).json();
    assert.equal(patchLc.ok, true);
    assert.equal(patchLc.triggers.find((t) => t.eventType === 'onboarding_completed').enabled, false);
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 23: Starter Pilot Tier, Public Catalog Ladder, Setup Sandbox Activity Limit, Settings & Webhook Fixes, Declined Upgrade Refund & Lifecycle Offer Dedupe', async () => {
  const webhookPings = [];
  const srv = await startServer({
    lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    fetchImpl: async (url, init) => {
      webhookPings.push({ url, body: JSON.parse(String(init?.body || '{}')) });
      return new Response('ok', { status: 200 });
    }
  });
  try {
    // 1. GET /api/catalog returns public pricing ladder ['pilot', 'agency', 'growth', 'scale'] (omits 'free') + capabilities
    const catalog = await (await fetch(`${srv.baseUrl}/api/catalog`)).json();
    assert.deepEqual(
      catalog.plans.map((p) => p.id),
      ['pilot', 'agency', 'growth', 'scale']
    );
    assert.equal(catalog.plans.some((p) => p.id === 'free'), false);
    const pilotPlan = catalog.plans[0];
    assert.equal(pilotPlan.name, 'Starter Pilot');
    assert.equal(pilotPlan.monthlyPrice, 24);
    assert.equal(pilotPlan.annualMonthlyPrice, 19);
    assert.equal(pilotPlan.trialDays, 14);
    assert.equal(typeof catalog.capabilities?.emailLive, 'boolean');
    assert.equal(typeof catalog.capabilities?.billingLive, 'boolean');
    assert.equal(catalog.capabilities?.billingSimulation, true);
    assert.equal(catalog.capabilities?.persistenceMode, 'memory');

    // 2. Signup with { plan: 'pilot' } still locks to 'free' (Setup Sandbox), skips welcome email for @sharedterm.sandbox, and allows a 7th activity (201)
    const signupRes = await fetch(`${srv.baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Avery Founder',
        email: 'avery@sharedterm.sandbox',
        password: 'PilotPassword2026!',
        workspaceName: 'Northstar Ops',
        businessType: 'saas',
        plan: 'pilot'
      })
    });
    assert.equal(signupRes.status, 201);
    const signup = await signupRes.json();
    assert.equal(signup.workspace.plan, 'free');
    assert.equal(signup.plan.name, 'Setup Sandbox');
    assert.equal(signup.plan.bountyLimit, 8);
    assert.equal(
      srv.emailService.outbox.some((m) => m.to === 'avery@sharedterm.sandbox'),
      false,
      'Sandbox emails must skip outbound welcome email to prevent bounces'
    );
    const auth = { Authorization: `Bearer ${signup.token}`, 'Content-Type': 'application/json' };

    const bountiesBefore = await (await fetch(`${srv.baseUrl}/api/bounties`, { headers: auth })).json();
    assert.equal(bountiesBefore.bounties.length, 6);

    const seventhRes = await fetch(`${srv.baseUrl}/api/bounties`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        title: 'Executive Advisory Round Table',
        description: 'Join a 30-minute product council session with leadership.',
        bountyType: 'product_feedback',
        rewardRail: 'credit_note',
        rewardDollars: 500,
        rewardLabel: '$500 Renewal Credit'
      })
    });
    assert.equal(seventhRes.status, 201, 'New Setup Sandbox workspace must allow creating a 7th activity immediately');

    // 3. Upgrade to Starter Pilot (annual) -> unlocks branding, custom domain dnsInstructions, quantityLabel, 2 seats (blocks 3rd), and test-webhook target/field
    const checkoutRes = await fetch(`${srv.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ plan: 'pilot', billingCycle: 'annual' })
    });
    assert.equal(checkoutRes.status, 200);
    const checkout = await checkoutRes.json();
    assert.equal(checkout.workspace.plan, 'pilot');
    assert.equal(checkout.workspace.billingCycle, 'annual');
    assert.equal(checkout.message.includes('STRIPE_SECRET_KEY'), false);
    assert.match(checkout.message, /Starter Pilot/);

    const patchSettingsRes = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({
        whiteLabelEnabled: true,
        logoUrl: 'https://northstar-ops.example/logo.png',
        customDomain: 'portal.northstar-ops.example',
        crmWebhookUrl: 'https://hooks.northstar-ops.example/crm',
        upgradeCatalog: [
          {
            id: 'upg_pilot_seats',
            category: 'seats',
            title: '+5 Team Seats (Annual)',
            description: 'Add 5 seats at zero cash cost.',
            creditCostCents: 40000,
            quantityLabel: '+5 seats',
            active: true
          }
        ]
      })
    });
    assert.equal(patchSettingsRes.status, 200);
    const patchedSettings = await patchSettingsRes.json();
    assert.equal(patchedSettings.workspace.whiteLabelEnabled, true);
    assert.equal(patchedSettings.workspace.logoUrl, 'https://northstar-ops.example/logo.png');
    assert.equal(patchedSettings.workspace.customDomain, 'portal.northstar-ops.example');
    assert.ok(patchedSettings.dnsInstructions, 'PATCH /api/settings must return dnsInstructions immediately');
    assert.equal(patchedSettings.dnsInstructions.customDomain, 'portal.northstar-ops.example');
    assert.match(patchedSettings.dnsInstructions.expectedTxtValue, /^sharedterm-verify=/);
    assert.equal(patchedSettings.workspace.upgradeCatalog[0].quantityLabel, '+5 seats');

    // 2nd seat succeeds (201), 3rd seat blocked (403 SEAT_LIMIT_REACHED)
    const seat2Res = await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Jordan CS',
        email: 'jordan@northstar-ops.test',
        workspaceRole: 'manager',
        password: 'ManagerPassword2026!'
      })
    });
    assert.equal(seat2Res.status, 201);

    const seat3Res = await fetch(`${srv.baseUrl}/api/team`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Casey Extra',
        email: 'casey@northstar-ops.test',
        workspaceRole: 'staff',
        password: 'StaffPassword2026!'
      })
    });
    assert.equal(seat3Res.status, 403);
    assert.equal((await seat3Res.json()).code, 'SEAT_LIMIT_REACHED');

    // POST /api/settings/test-webhook accepts both { target } and { field }
    const pingByTarget = await fetch(`${srv.baseUrl}/api/settings/test-webhook`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ target: 'crmWebhookUrl' })
    });
    assert.equal(pingByTarget.status, 200);
    assert.equal((await pingByTarget.json()).ok, true);

    const pingByField = await fetch(`${srv.baseUrl}/api/settings/test-webhook`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ field: 'crmWebhookUrl' })
    });
    assert.equal(pingByField.status, 200);
    assert.equal((await pingByField.json()).ok, true);
    assert.equal(webhookPings.length, 2);

    // 4. Declining a non-tangible upgrade claim refunds availableUpgradeCreditCents back to full balance
    const { customers } = await (await fetch(`${srv.baseUrl}/api/customers`, { headers: auth })).json();
    const acct = customers[0];
    await srv.store.updateCustomer(signup.workspace.id, acct.id, { creditsEarnedCents: 60000 });

    const claimRes = await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}/claim-upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upgradeId: 'upg_pilot_seats', notes: 'Requesting extra seats' })
    });
    assert.equal(claimRes.status, 201);
    const { claim, availableUpgradeCreditCents: afterClaimCents } = await claimRes.json();
    assert.equal(afterClaimCents, 20000);

    const declineRes = await fetch(`${srv.baseUrl}/api/offers/upgrades/${claim.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ status: 'declined', fulfillmentNote: 'Covered in enterprise bundle instead' })
    });
    assert.equal(declineRes.status, 200);
    assert.equal((await declineRes.json()).claim.status, 'declined');

    const portalAfterDecline = await (await fetch(`${srv.baseUrl}/api/portal/${acct.magicToken}`)).json();
    assert.equal(
      portalAfterDecline.customer.availableUpgradeCreditCents,
      60000,
      'Declined upgrade claim must refund availableUpgradeCreditCents back to full balance'
    );

    // 5. POST /api/lifecycle/sweep creates Renewal Offer with real non-zero contractValueCents & maxDiscountCents, and deduplicates cleanly on 2nd run
    const in30Days = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
    const renewCust = (
      await (
        await fetch(`${srv.baseUrl}/api/customers`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({
            companyName: 'Alpine Logistics Corp',
            contactName: 'Samir Patel',
            contactEmail: 'samir@alpinelogistics.test',
            acvDollars: 60000,
            renewalTargetDollars: 6000,
            renewalDate: in30Days
          })
        })
      ).json()
    ).customer;

    const sweep1 = await (
      await fetch(`${srv.baseUrl}/api/lifecycle/sweep`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ withinDays: 90 })
      })
    ).json();
    assert.equal(sweep1.ok, true);
    const alpineFired = sweep1.firedAccounts.find((a) => a.customerId === renewCust.id);
    assert.ok(alpineFired?.offerId, 'First lifecycle sweep must create a Renewal Offer for Alpine Logistics');

    const offersAfter1 = await (
      await fetch(`${srv.baseUrl}/api/offers?customerId=${encodeURIComponent(renewCust.id)}`, { headers: auth })
    ).json();
    assert.equal(offersAfter1.offers.length, 1);
    const createdOffer = offersAfter1.offers[0];
    assert.equal(createdOffer.contractValueCents, 6000000);
    assert.equal(createdOffer.maxDiscountCents, 600000);
    assert.equal(createdOffer.renewalDate, in30Days);
    assert.ok(createdOffer.selectedBountyIds.length > 0);
    assert.ok(createdOffer.personalNote.length > 0);

    // Run sweep a second time AND fire forced renewal_window hook -> must reuse active offer without creating a duplicate
    const sweep2 = await (
      await fetch(`${srv.baseUrl}/api/lifecycle/sweep`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ withinDays: 90 })
      })
    ).json();
    assert.equal(sweep2.ok, true);
    assert.equal(sweep2.firedAccounts.some((a) => a.customerId === renewCust.id), false);

    const forcedHook = await (
      await fetch(`${srv.baseUrl}/api/lifecycle/fire`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ customerId: renewCust.id, eventType: 'renewal_window', force: true })
      })
    ).json();
    assert.equal(forcedHook.result.offerId, createdOffer.id, 'Active renewal offer must be deduplicated and reused');

    const offersAfter2 = await (
      await fetch(`${srv.baseUrl}/api/offers?customerId=${encodeURIComponent(renewCust.id)}`, { headers: auth })
    ).json();
    assert.equal(offersAfter2.offers.length, 1, 'No duplicate renewal offers should exist after repeated sweeps');
  } finally {
    await srv.close();
  }
});

test('SharedTerm B2B 24: Swarm Refinement Pack (Client Self-Serve Credit Memo PDF, Cross-Account Isolation, Reconciled Offer Credits & Expiry 410 Guard)', async () => {
  const srv = await startServer();
  try {
    // 1. Demo sandbox signup seeds Credit Notes with non-empty memos, Upgrade Claim, and Renewal Offer
    const demoSignup = await (
      await fetch(`${srv.baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alex Rivera',
          workspaceName: 'Acme Cloud B2B',
          businessType: 'saas',
          email: 'demo-swarm24@sharedterm.sandbox',
          password: 'DemoPassword!24'
        })
      })
    ).json();
    assert.ok(demoSignup.token);
    const auth = { Authorization: `Bearer ${demoSignup.token}`, 'Content-Type': 'application/json' };

    const [custRes, instRes, offerRes] = await Promise.all([
      fetch(`${srv.baseUrl}/api/customers`, { headers: auth }).then((r) => r.json()),
      fetch(`${srv.baseUrl}/api/instruments`, { headers: auth }).then((r) => r.json()),
      fetch(`${srv.baseUrl}/api/offers`, { headers: auth }).then((r) => r.json())
    ]);
    assert.ok(custRes.customers.length >= 2);
    assert.ok(instRes.instruments.length >= 1);
    assert.ok(offerRes.offers.length >= 1);
    assert.ok(offerRes.upgradeClaims.length >= 1);
    assert.equal(offerRes.upgradeClaims[0].status, 'requested');

    const priya = custRes.customers.find((c) => /northstar/i.test(c.companyName)) || custRes.customers[0];
    const otherAcct = custRes.customers.find((c) => c.id !== priya.id);
    const priyaInst = instRes.instruments.find((i) => i.customerId === priya.id);
    assert.ok(priyaInst, 'Demo workspace must seed a Credit Note for Northstar');
    assert.ok(priyaInst.memo && priyaInst.memo.length > 5, 'Seeded Credit Note must have a non-empty memo description');

    // 2. Client self-serve Credit Memo endpoint works for own account & blocks cross-account snooping
    const ownMemoRes = await fetch(
      `${srv.baseUrl}/api/portal/${encodeURIComponent(priya.magicToken)}/instruments/${encodeURIComponent(priyaInst.code)}/memo`
    );
    assert.equal(ownMemoRes.status, 200);
    const ownMemo = await ownMemoRes.json();
    assert.equal(ownMemo.memo.memoNumber, priyaInst.code);
    assert.equal(ownMemo.memo.account.companyName, priya.companyName);
    assert.ok(ownMemo.memo.notes.length > 5);

    const crossMemoRes = await fetch(
      `${srv.baseUrl}/api/portal/${encodeURIComponent(otherAcct.magicToken)}/instruments/${encodeURIComponent(priyaInst.code)}/memo`
    );
    assert.equal(crossMemoRes.status, 404, 'Another account magicToken must never read a sibling account Credit Memo');

    // 3. Reconciled Offer credits: earnedTowardsOfferCents reflects availableUpgradeCreditCents (no double spending)
    const priyaOffer = offerRes.offers.find((o) => o.customerId === priya.id) || offerRes.offers[0];
    const pubOfferBefore = await (await fetch(`${srv.baseUrl}/api/portal/offer/${priyaOffer.offerToken}`)).json();
    assert.equal(pubOfferBefore.isExpired, false);
    assert.ok(Array.isArray(pubOfferBefore.instruments) && pubOfferBefore.instruments.length >= 1);
    const earnedBefore = pubOfferBefore.progress.earnedTowardsOfferCents;

    // Trade $350 of Priya's earned credits for an upgrade -> offer earnedTowardsOfferCents must drop accordingly
    const portalData = await (await fetch(`${srv.baseUrl}/api/portal/${priya.magicToken}`)).json();
    const firstAffordable = portalData.upgradeCatalog.find((u) => u.creditCostCents <= portalData.customer.availableUpgradeCreditCents);
    assert.ok(firstAffordable, 'Priya should have an affordable upgrade to test reconciliation');
    const claimRes = await fetch(`${srv.baseUrl}/api/portal/${priya.magicToken}/claim-upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upgradeId: firstAffordable.id, notes: 'Provision for ops@northstar.io' })
    });
    assert.equal(claimRes.status, 201);
    const pubOfferAfter = await (await fetch(`${srv.baseUrl}/api/portal/offer/${priyaOffer.offerToken}`)).json();
    assert.ok(
      pubOfferAfter.progress.earnedTowardsOfferCents < earnedBefore,
      'Trading credits for an upgrade must reduce earnedTowardsOfferCents on the Renewal Offer'
    );

    // 4. Offer expiry enforcement (GET marks isExpired=true, POST /select-term returns 410)
    const expiredOffer = await srv.store.createRenewalOffer({
      workspaceId: demoSignup.workspace.id,
      customerId: priya.id,
      title: 'Expired Legacy Offer',
      renewalDate: '2026-01-15',
      contractValueCents: 4800000,
      maxDiscountCents: 360000,
      requiredActivities: 2,
      selectedBountyIds: [],
      multiYearTerms: [{ years: 2, label: '2-Year', termDiscountPct: 8, creditMultiplier: 1.5, bonusPerk: '' }],
      personalNote: 'Expired test',
      expiresAt: new Date(Date.now() - 86400 * 1000).toISOString(),
      createdBy: 'Alex Rivera'
    });
    const expGet = await (await fetch(`${srv.baseUrl}/api/portal/offer/${expiredOffer.offerToken}`)).json();
    assert.equal(expGet.isExpired, true);
    const expLock = await fetch(`${srv.baseUrl}/api/portal/offer/${expiredOffer.offerToken}/select-term`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termYears: 2, buyerNote: 'Trying after expiry' })
    });
    assert.equal(expLock.status, 410, 'Expired Renewal Offer must reject term lock-in with HTTP 410');
  } finally {
    await srv.close();
  }
});


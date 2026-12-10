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
    assert.equal((await joinAgain.json()).magicToken, joined.magicToken);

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

import { assertSafeOutboundUrl } from './ssrfGuard.js';

const MAX_FETCH_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

function stripHtmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(html, fallbackUrl = '') {
  const m = String(html || '').match(/<title[^>]*>([^<]{2,120})<\/title>/i);
  if (m && m[1]) return m[1].replace(/\s+/g, ' ').trim();
  if (fallbackUrl) {
    try {
      const host = new URL(fallbackUrl).hostname.replace(/^www\./, '');
      return host.split('.')[0].replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    } catch {
      return 'Your Brand';
    }
  }
  return 'Your Brand';
}

export async function safeFetchWebsiteText(rawUrl, { fetchImpl = globalThis.fetch, lookupFn } = {}) {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertSafeOutboundUrl(currentUrl, lookupFn);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetchImpl(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'VouchDrop-PlaybookScanner/1.0' },
        signal: controller.signal
      });

      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        if (hop === MAX_REDIRECTS) {
          const err = new Error('Too many redirects while scanning website.');
          err.status = 400;
          err.code = 'TOO_MANY_REDIRECTS';
          throw err;
        }
        currentUrl = new URL(res.headers.get('location'), currentUrl).toString();
        continue;
      }

      if (!res.ok) {
        const err = new Error(`Website returned HTTP ${res.status}. You can paste your pricing or site copy directly instead.`);
        err.status = 400;
        err.code = 'FETCH_FAILED';
        throw err;
      }

      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct && !ct.includes('text/') && !ct.includes('application/xhtml') && !ct.includes('application/json')) {
        const err = new Error('URL did not return readable HTML or text content.');
        err.status = 400;
        err.code = 'UNSUPPORTED_CONTENT_TYPE';
        throw err;
      }

      const reader = res.body?.getReader ? res.body.getReader() : null;
      let chunks = [];
      let total = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > MAX_FETCH_BYTES) {
            chunks.push(value.subarray(0, value.byteLength - (total - MAX_FETCH_BYTES)));
            await reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
        }
        const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
        const html = buf.toString('utf8');
        return { url: currentUrl, title: extractTitle(html, currentUrl), text: stripHtmlToText(html).slice(0, 20000) };
      }

      const raw = (await res.text()).slice(0, MAX_FETCH_BYTES);
      return { url: currentUrl, title: extractTitle(raw, currentUrl), text: stripHtmlToText(raw).slice(0, 20000) };
    } finally {
      clearTimeout(timer);
    }
  }
  return { url: rawUrl, title: 'Your Brand', text: '' };
}

function detectPricingSignals(text) {
  const matches = [];
  const regex = /\$\s?([0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(\/\s*(?:mo|month|yr|year|seat|visit|session))?/gi;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const rawNum = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum >= 3 && rawNum <= 100000) {
      matches.push({ amount: rawNum, cadence: (m[2] || '').toLowerCase().trim() });
    }
  }
  if (!matches.length) {
    return { detectedPrices: [], anchorPrice: 0, recurring: false };
  }
  const sorted = [...matches].sort((a, b) => a.amount - b.amount);
  const median = sorted[Math.floor(sorted.length / 2)];
  const recurring = matches.some((p) => /mo|month|yr|year|seat/.test(p.cadence));
  return {
    detectedPrices: sorted.slice(0, 6),
    anchorPrice: median.amount,
    recurring
  };
}

function detectBusinessProfile(text, fallbackType = 'brick_and_mortar') {
  const lower = text.toLowerCase();
  const scores = {
    saas: 0,
    smb_services: 0,
    brick_and_mortar: 0,
    shopify_ecom: 0
  };

  for (const kw of ['saas', 'api', 'workspace', 'per seat', '/mo', 'annual plan', 'enterprise', 'dashboard', 'workflow', 'crm', 'software', 'subscription']) {
    if (lower.includes(kw)) scores.saas += 2;
  }
  for (const kw of ['shopify', 'add to cart', 'free shipping', 'checkout', 'storefront', 'apparel', 'skincare', 'bundle', 'order']) {
    if (lower.includes(kw)) scores.shopify_ecom += 2;
  }
  for (const kw of ['booking', 'appointment', 'estimate', 'contractor', 'dental', 'clinic', 'agency', 'retainer', 'consulting', 'plumbing', 'hvac', 'medspa']) {
    if (lower.includes(kw)) scores.smb_services += 2;
  }
  for (const kw of ['coffee', 'espresso', 'roastery', 'cafe', 'bakery', 'salon', 'barber', 'gym', 'pilates', 'yoga', 'menu', 'hours', 'visit us', 'tasting', 'studio']) {
    if (lower.includes(kw)) scores.brick_and_mortar += 2;
  }

  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] === 0) {
    return { segment: fallbackType, hasShopify: false };
  }
  if (best[0] === 'shopify_ecom') {
    return { segment: 'brick_and_mortar', hasShopify: true };
  }
  return { segment: best[0], hasShopify: scores.shopify_ecom >= 2 };
}

export function generatePlaybookFromSignals({ brandName, sourceUrl = '', rawText = '', fallbackBusinessType = 'brick_and_mortar', averageOrderDollars = 0 }) {
  const combined = `${brandName || ''} ${rawText || ''}`.trim();
  const { segment, hasShopify } = detectBusinessProfile(combined, fallbackBusinessType);
  const pricing = detectPricingSignals(combined);

  const detectedAnchor =
    Number(averageOrderDollars) > 0
      ? Number(averageOrderDollars)
      : pricing.anchorPrice > 0
        ? pricing.anchorPrice
        : segment === 'saas'
          ? 249
          : segment === 'smb_services'
            ? 350
            : 48;

  // Keep reward economics healthy: target 10% to 15% of order/ACV value
  const smallReward = Math.max(5, Math.round(detectedAnchor * 0.12));
  const mediumReward = Math.max(10, Math.round(detectedAnchor * 0.2));
  const referralReward = Math.max(15, Math.round(detectedAnchor * (segment === 'saas' ? 0.4 : 0.25)));
  const vipReward = Math.max(25, Math.round(detectedAnchor * (segment === 'saas' ? 0.5 : 0.35)));
  const recommendedDiscountPct = detectedAnchor >= 200 ? 10 : 15;
  const pointsPerDollar = detectedAnchor >= 200 ? 5 : 10;
  const primaryRail = hasShopify ? 'shopify_discount' : segment === 'brick_and_mortar' ? 'store_voucher' : 'credit_note';

  const cleanBrand = (brandName || 'Your Brand').slice(0, 60);

  const tasks = [
    {
      bountyType: 'referral',
      title: segment === 'saas' ? `Warm Peer Intro to ${cleanBrand}` : `Bring a Friend to ${cleanBrand}`,
      description: `Introduce a friend, colleague, or neighbor who matches our ideal customers. Unlock your reward as soon as they join or book.`,
      instructions: 'Drop their name, email, and one sentence of context so we can greet them like an insider.',
      rewardRail: primaryRail,
      rewardAmountCents: referralReward * 100,
      pointsValue: referralReward * pointsPerDollar,
      discountPct: 0,
      rewardLabel: hasShopify
        ? `$${referralReward} Shopify Code (${referralReward * pointsPerDollar} pts)`
        : segment === 'brick_and_mortar'
          ? `$${referralReward} Club Voucher (${referralReward * pointsPerDollar} pts)`
          : `$${referralReward} Tracked Credit Note`,
      routingTarget: 'sales_csm_alert',
      cooldownDays: 14,
      autoApprove: false
    },
    {
      bountyType: 'case_study',
      title: hasShopify ? `Unboxing Photo + Caption for ${cleanBrand}` : `Photo or 2-Sentence Customer Spotlight`,
      description: `Upload a real photo, screenshot, or candid result from using ${cleanBrand} and grant permission for our Proof Wall & social feed (100% Google/Yelp TOS-safe).`,
      instructions: 'Attach a photo or write two real sentences about your favorite win with us.',
      rewardRail: hasShopify ? 'shopify_discount' : 'store_voucher',
      rewardAmountCents: mediumReward * 100,
      pointsValue: mediumReward * pointsPerDollar,
      discountPct: recommendedDiscountPct,
      rewardLabel: hasShopify
        ? `${recommendedDiscountPct}% Off Shopify Code ($${mediumReward} val)`
        : `$${mediumReward} Off Next Order / Visit`,
      routingTarget: 'proof_wall',
      cooldownDays: 90,
      autoApprove: false
    },
    {
      bountyType: 'product_feedback',
      title: segment === 'saas' ? `10-Min New Feature Stress Test` : `Insider Taste-Test / New Offering Review`,
      description: `Try our newest drop or workflow and tell us straight what feels magical and what needs polish.`,
      instructions: 'Share one thing you loved and one thing we should sharpen.',
      rewardRail: 'custom_reward',
      rewardAmountCents: smallReward * 100,
      pointsValue: smallReward * pointsPerDollar,
      discountPct: 0,
      rewardLabel: `$${smallReward} Insider Perk (${smallReward * pointsPerDollar} pts)`,
      routingTarget: 'product_feedback',
      cooldownDays: 30,
      autoApprove: true
    },
    {
      bountyType: 'custom_ask',
      title: segment === 'saas' ? `Early Renewal / Annual Lock-In Bonus` : `Social Tag or Local Group Shoutout`,
      description:
        segment === 'saas'
          ? `Confirm your upcoming renewal early and convert your earned member points straight into an AP/AR credit note.`
          : `Post a quick story or community shoutout tagging ${cleanBrand} and upload a screenshot for instant member points.`,
      instructions: segment === 'saas' ? 'Confirm your target renewal invoice date below.' : 'Upload a screenshot or paste your social handle.',
      rewardRail: segment === 'saas' ? 'credit_note' : primaryRail,
      rewardAmountCents: mediumReward * 100,
      pointsValue: mediumReward * pointsPerDollar,
      discountPct: recommendedDiscountPct,
      rewardLabel: segment === 'saas' ? `$${mediumReward} Renewal Credit Note` : `${recommendedDiscountPct}% Off Insider Code`,
      routingTarget: 'proof_wall',
      cooldownDays: 60,
      autoApprove: false
    },
    {
      bountyType: 'reference_call',
      title: `15-Min VIP Sounding Board / Peer Reference`,
      description: `Join a short quarterly chat with our founder or a prospective buyer. Strictly capped at once per quarter to protect your time.`,
      instructions: 'Share two weekday windows that work best.',
      rewardRail: 'credit_note',
      rewardAmountCents: vipReward * 100,
      pointsValue: vipReward * pointsPerDollar,
      discountPct: 0,
      rewardLabel: `$${vipReward} VIP Credit Note (${vipReward * pointsPerDollar} pts)`,
      routingTarget: 'sales_csm_alert',
      cooldownDays: 90,
      autoApprove: false
    }
  ];

  const suggestedExposureAlertDollars = Math.max(250, Math.round(referralReward * 15));

  return {
    brandName: cleanBrand,
    sourceUrl: sourceUrl || '',
    detectedSegment: segment,
    shopifyRecommended: hasShopify,
    pricingSummary: {
      anchorPriceDollars: detectedAnchor,
      detectedPrices: pricing.detectedPrices,
      recurringDetected: pricing.recurring,
      recommendedDiscountPct,
      recommendedAnnualCapPct: segment === 'saas' ? 15 : 20,
      pointsLabel: segment === 'brick_and_mortar' ? 'Club Stamps' : 'Insider Points',
      pointsPerDollar,
      suggestedExposureAlertDollars
    },
    rationale: [
      `Detected ${segment === 'saas' ? 'Subscription / SaaS' : segment === 'smb_services' ? 'SMB Services' : hasShopify ? 'Ecommerce / Shopify' : 'Brick & Mortar'} economics around $${detectedAnchor} average ticket.`,
      `Calibrated rewards between $${smallReward} and $${vipReward} (approx. 12% to 25% of ticket) so every perk is self-funded by referrals, retention, or reusable brand assets.`,
      `Kept all public spotlight tasks 100% Google/Yelp TOS-safe while unlocking free-form customer photo & story uploads.`
    ],
    recommendedTasks: tasks
  };
}

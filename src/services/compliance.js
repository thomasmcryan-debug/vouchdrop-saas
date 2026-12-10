// FTC & Platform TOS Compliance Guardrail + Burnout Protection + Submission Distiller

const FORBIDDEN_REVIEW_COERCION = [
  /\b5[\s-]?star(s)?\b/i,
  /\bfive[\s-]?star(s)?\b/i,
  /\bpositive\s+review(\s+only)?\b/i,
  /\bgood\s+review(\s+only)?\b/i,
  /\bfavorable\s+review\b/i,
  /\btop\s+rating\s+only\b/i,
  /\bonly\s+(if|when)\s+.*(positive|5|five|good)/i,
  /\bmust\s+rate\s+(us\s+)?(5|five|high)/i
];

const PLATFORM_REVIEW_TOS_PATTERNS = [
  /\b(google|google\s+maps|google\s+business|gbp|yelp|nextdoor|angi|angie'?s\s+list|thumbtack|tripadvisor|trustpilot|facebook)\b.{0,35}\breview(s)?\b/i,
  /\breview(s)?\b.{0,35}\b(google|google\s+maps|google\s+business|gbp|yelp|nextdoor|angi|angie'?s\s+list|thumbtack|tripadvisor|trustpilot|facebook)\b/i
];

export const GENERIC_COMPANY_NAMES = new Set([
  'Neighborhood Regular',
  'VIP Member',
  'Walk-In Customer',
  'Walk-In Regular',
  'Club Member',
  'Local Regular',
  'VIP Shopper',
  'Valued Client',
  'Valued Homeowner',
  'Customer Account'
]);

export function sanitizeProofCompany(companyName, contactName = 'Verified Customer') {
  const clean = String(companyName || '').trim();
  if (!clean || GENERIC_COMPANY_NAMES.has(clean)) {
    return String(contactName || 'Verified Customer').trim() || 'Verified Customer';
  }
  return clean;
}

export function validateFtcReviewBounty({
  bountyType,
  title,
  description,
  instructions,
  rewardAmountCents = 0,
  discountPct = 0,
  pointsValue = 0
}) {
  const combined = `${title || ''} ${description || ''} ${instructions || ''}`;
  const hasIncentive = Number(rewardAmountCents) > 0 || Number(discountPct) > 0 || Number(pointsValue) > 0;

  for (const pattern of FORBIDDEN_REVIEW_COERCION) {
    if (pattern.test(combined)) {
      const err = new Error(
        'FTC Compliance Guardrail: Review and spotlight tasks must invite honest, unbiased feedback regardless of rating. Remove phrases requiring 5-star or positive-only reviews.'
      );
      err.code = 'FTC_COMPLIANCE_VIOLATION';
      err.status = 400;
      throw err;
    }
  }

  // Protect local shops, HVAC/home services, and DTC brands from Google, Yelp, Nextdoor, Angi, Thumbtack, or TripAdvisor suspension
  if (hasIncentive && PLATFORM_REVIEW_TOS_PATTERNS.some((rx) => rx.test(combined))) {
    const err = new Error(
      'Platform TOS Protection: Google, Yelp, Nextdoor, Angi, Thumbtack, TripAdvisor, Trustpilot, and Facebook prohibit incentivized reviews. Use a Verified Proof Wall Spotlight or Private Feedback task instead, or G2/Capterra with official honest disclosure.'
    );
    err.code = 'GOOGLE_YELP_TOS_VIOLATION';
    err.status = 400;
    throw err;
  }

  return { ok: true, ftcDisclosureRequired: bountyType === 'public_review' };
}

export function getReferenceCooldownStatus(customer) {
  if (!customer.referenceEligible) {
    return { eligible: false, onCooldown: false, daysRemaining: 0, reason: 'Opted out of advocate roster' };
  }
  if (!customer.lastReferenceAt) {
    return { eligible: true, onCooldown: false, daysRemaining: 0, reason: 'Available for peer call / panel' };
  }
  const cooldownDays = Number(customer.referenceCooldownDays || 90);
  const elapsedDays = (Date.now() - new Date(customer.lastReferenceAt).getTime()) / (86400 * 1000);
  if (elapsedDays < cooldownDays) {
    const daysRemaining = Math.ceil(cooldownDays - elapsedDays);
    return {
      eligible: false,
      onCooldown: true,
      daysRemaining,
      reason: `Burnout cap active (${daysRemaining}d cooldown remaining)`
    };
  }
  return { eligible: true, onCooldown: false, daysRemaining: 0, reason: 'Available for peer call / panel' };
}

export async function distillSubmission({ config, bounty, customer, payload, fetchImpl = globalThis.fetch }) {
  const type = bounty.bountyType;
  const displaySubject = sanitizeProofCompany(customer.companyName, customer.contactName);

  if (type === 'case_study') {
    const challenge = String(payload.challenge || '').trim();
    const outcome = String(payload.outcome || '').trim();
    const metric = String(payload.metric || '').trim();
    const headline = `${displaySubject} ${metric ? `shares: ${metric}` : 'customer spotlight'}`.slice(0, 120);
    const quote = outcome || challenge || 'Verified customer spotlight submitted via VouchDrop.';

    if (config?.openaiApiKey) {
      try {
        const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.openaiApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: config.openaiModel || 'gpt-4o-mini',
            temperature: 0.3,
            max_tokens: 180,
            messages: [
              {
                role: 'system',
                content: 'Distill customer notes into a crisp JSON object with keys headline (max 90 chars) and quote (max 220 chars). Never use em dashes.'
              },
              { role: 'user', content: JSON.stringify({ customer: displaySubject, challenge, outcome, metric }) }
            ]
          })
        });
        if (res.ok) {
          const json = await res.json();
          const parsed = JSON.parse(json.choices?.[0]?.message?.content || '{}');
          if (parsed.headline && parsed.quote) {
            return {
              kind: 'case_study_brief',
              headline: String(parsed.headline).replace(/\u2014/g, ', ').slice(0, 120),
              quote: String(parsed.quote).replace(/\u2014/g, ', ').slice(0, 320),
              metricsHighlight: metric.slice(0, 80)
            };
          }
        }
      } catch {
        // Fall through
      }
    }

    return {
      kind: 'case_study_brief',
      headline,
      quote: quote.slice(0, 320),
      metricsHighlight: metric.slice(0, 80)
    };
  }

  if (type === 'product_feedback') {
    const area = String(payload.featureArea || 'Customer Experience').trim();
    const friction = String(payload.friction || payload.notes || '').trim();
    const priority = String(payload.priority || 'Medium').trim();
    return {
      kind: 'product_ticket_brief',
      ticketTitle: `[${area}] Feedback from ${customer.contactName} (${displaySubject})`,
      priority,
      summary: friction.slice(0, 360),
      customerValueDollars: Math.round(customer.acvCents / 100)
    };
  }

  if (type === 'referral') {
    return {
      kind: 'sales_referral_brief',
      prospectName: String(payload.prospectName || '').trim(),
      prospectCompany: String(payload.prospectCompany || 'Referred Friend / Lead').trim(),
      prospectEmail: String(payload.prospectEmail || '').trim(),
      prospectPhone: String(payload.prospectPhone || '').trim().slice(0, 40),
      context: String(payload.context || '').trim().slice(0, 320)
    };
  }

  if (type === 'public_review') {
    const platform = String(payload.platform || 'G2').trim();
    const excerpt = String(payload.reviewExcerpt || payload.notes || '').trim();
    const metric = String(payload.metric || '').trim();
    return {
      kind: 'public_review_proof',
      platform,
      reviewUrl: String(payload.reviewUrl || '').trim(),
      headline: `Verified ${platform} review from ${customer.contactName}`,
      quote: excerpt.slice(0, 300) || `Verified honest customer review published on ${platform}.`,
      metricsHighlight: metric.slice(0, 80)
    };
  }

  return {
    kind: 'participation_summary',
    headline: `${displaySubject} completed ${bounty.title}`.slice(0, 120),
    quote: String(payload.notes || payload.outcome || 'Verified proactive customer participation.').slice(0, 280),
    metricsHighlight: String(payload.metric || '').trim().slice(0, 80),
    socialUrl: String(payload.socialUrl || '').trim().slice(0, 260)
  };
}

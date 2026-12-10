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

const GOOGLE_YELP_TOS_PATTERN = /\b(google\s+review|yelp\s+review|google\s+or\s+yelp|review\s+on\s+(google|yelp))\b/i;

export function validateFtcReviewBounty({ bountyType, title, description, instructions, rewardAmountCents = 0 }) {
  if (bountyType !== 'public_review') return { ok: true };
  const combined = `${title || ''} ${description || ''} ${instructions || ''}`;

  for (const pattern of FORBIDDEN_REVIEW_COERCION) {
    if (pattern.test(combined)) {
      const err = new Error(
        'FTC Compliance Guardrail: Public review rewards must reward honest, unbiased feedback regardless of rating. Remove phrases requiring 5-star or positive-only reviews.'
      );
      err.code = 'FTC_COMPLIANCE_VIOLATION';
      err.status = 400;
      throw err;
    }
  }

  // Protect local shops & SMBs from Google Business Profile / Yelp suspension!
  if (Number(rewardAmountCents) > 0 && GOOGLE_YELP_TOS_PATTERN.test(combined)) {
    const err = new Error(
      'Platform TOS Protection: Google and Yelp prohibit paid incentives in exchange for reviews on their platforms. Use a Verified Proof Wall Spotlight or Private Feedback task for rewards, or use G2/Capterra with official honest disclosure.'
    );
    err.code = 'GOOGLE_YELP_TOS_VIOLATION';
    err.status = 400;
    throw err;
  }

  return { ok: true, ftcDisclosureRequired: true };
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

  if (type === 'case_study') {
    const challenge = String(payload.challenge || '').trim();
    const outcome = String(payload.outcome || '').trim();
    const metric = String(payload.metric || '').trim();
    const displaySubject =
      customer.companyName && !['Neighborhood Regular', 'VIP Member', 'Walk-In Customer'].includes(customer.companyName)
        ? customer.companyName
        : customer.contactName;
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
      ticketTitle: `[${area}] Feedback from ${customer.contactName} (${customer.companyName})`,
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
      context: String(payload.context || '').trim().slice(0, 320)
    };
  }

  if (type === 'public_review') {
    const platform = String(payload.platform || 'G2').trim();
    const excerpt = String(payload.reviewExcerpt || payload.notes || '').trim();
    return {
      kind: 'public_review_proof',
      platform,
      reviewUrl: String(payload.reviewUrl || '').trim(),
      headline: `Verified ${platform} review from ${customer.contactName}`,
      quote: excerpt.slice(0, 300) || `Verified honest customer review published on ${platform}.`
    };
  }

  return {
    kind: 'participation_summary',
    headline: `${customer.contactName} completed ${bounty.title}`,
    quote: String(payload.notes || 'Verified proactive customer participation.').slice(0, 280)
  };
}

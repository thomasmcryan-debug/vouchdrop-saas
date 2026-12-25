function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmail(title, bodyHtml, brand = {}) {
  const brandName = brand.whiteLabel && brand.workspaceName ? brand.workspaceName : 'SharedTerm';
  const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
  const logoImg =
    brand.whiteLabel && brand.logoUrl
      ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(brandName)}" style="height:26px;max-width:140px;object-fit:contain;vertical-align:middle;margin-right:10px;" />`
      : `<span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${accent};margin-right:8px;vertical-align:middle;"></span>`;
  const footerLine = brand.whiteLabel
    ? `${escapeHtml(brandName)} Customer Advisory &amp; Credit Portal`
    : 'SharedTerm: Renew on shared terms through reciprocal advocacy, upgrades, and customer voice.';

  return `<!doctype html>
<html>
<body style="margin:0;padding:32px;background:#F5F2EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F1A17;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:2px solid #0F1A17;">
    <tr>
      <td style="padding:20px 26px;border-bottom:2px solid #0F1A17;">
        ${logoImg}
        <strong style="font-size:16px;letter-spacing:-0.02em;vertical-align:middle;">${escapeHtml(brandName)}</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:26px;">
        <h1 style="margin:0 0 14px;font-size:21px;line-height:1.25;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 26px;border-top:1px solid #D5CEBF;font-size:12px;color:#485A52;">
        ${footerLine}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function createEmailService(config, fetchImpl = globalThis.fetch) {
  const outbox = [];

  async function sendEmail({ to, subject, html, text, tags = [] }) {
    const payload = {
      from: config.resendFromEmail,
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
      text
    };

    if (!config.resendApiKey) {
      const record = {
        id: `st_mail_${Date.now()}_${outbox.length + 1}`,
        deliveredVia: 'memory-outbox',
        tags,
        ...payload,
        createdAt: new Date().toISOString()
      };
      outbox.push(record);
      return { ok: true, mode: 'local', id: record.id };
    }

    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Resend failed with HTTP ${res.status}`);
    return { ok: true, mode: 'resend', id: data.id || null };
  }

  async function sendWelcomeEmail({ to, name, workspaceName }) {
    const url = `${config.appUrl}/#bounties`;
    return sendEmail({
      to,
      subject: `Welcome to SharedTerm, ${name}`,
      html: wrapEmail(
        'Your B2B Renewal & Partner Credit Portal is live',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name)}, <strong>${escapeHtml(workspaceName)}</strong> is loaded with customizable partner activities, non-tangible upgrade credits, multi-year renewal offers, and a Voice of Customer hub.</p>
         <a href="${escapeHtml(url)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open SharedTerm Studio</a>`
      ),
      text: `Welcome to SharedTerm, ${name}. Manage ${workspaceName} at ${url}`,
      tags: ['welcome']
    });
  }

  async function sendCustomerMagicLink({ to, contactName, workspaceName, portalUrl, renewalTargetDollars, businessType = 'saas', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0F1A17';
    const subjects = {
      saas: `Your ${workspaceName} Renewal Credit & Advisory Portal is ready`,
      agencies: `Your ${workspaceName} Client Partner & Retainer Credit Portal is open`,
      b2b_services: `Your ${workspaceName} VIP Commercial Credit Portal is open`
    };
    const headings = {
      saas: `${workspaceName} Customer Advisory & Credit Portal`,
      agencies: `${workspaceName} Client Partner Portal`,
      b2b_services: `${workspaceName} VIP Commercial Client Portal`
    };
    const intros = {
      saas: `Hi ${escapeHtml(contactName)}, your passwordless Customer Advisory Portal for <strong>${escapeHtml(workspaceName)}</strong> is open. Unlock up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in renewal invoice credits or trade credits for extra seats, usage packs, and premium add-ons through warm peer intros, case studies, and roadmap feedback.`,
      agencies: `Hi ${escapeHtml(contactName)}, your Client Partner Portal for <strong>${escapeHtml(workspaceName)}</strong> is open with no password required. Unlock up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in retainer credit notes or bonus strategy hours through peer introductions, ROI case studies, and candid feedback.`,
      b2b_services: `Hi ${escapeHtml(contactName)}, your VIP Commercial Client Portal for <strong>${escapeHtml(workspaceName)}</strong> is ready. Unlock up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in tracked invoice credit notes or SLA upgrades through commercial referrals, outcome spotlights, and service feedback.`
    };
    const key = subjects[businessType] ? businessType : 'saas';
    return sendEmail({
      to,
      subject: subjects[key],
      html: wrapEmail(
        headings[key],
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${intros[key]}</p>
         <a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:11px 18px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open My Credit Portal</a>`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, open your ${workspaceName} portal (no password needed): ${portalUrl}`,
      tags: ['customer_magic_link']
    });
  }

  async function sendRenewalOfferEmail({
    to,
    contactName,
    companyName,
    workspaceName,
    title,
    renewalDate,
    contractDollars,
    maxDiscountDollars,
    requiredActivities,
    personalNote = '',
    offerUrl,
    brand = {}
  }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    const noteHtml = personalNote
      ? `<p style="margin:0 0 14px;padding:12px;background:#F5F2EA;border-left:3px solid ${accent};font-size:14px;">${escapeHtml(personalNote)}</p>`
      : '';
    return sendEmail({
      to,
      subject: `${workspaceName}: Unlock up to $${maxDiscountDollars} in renewal credits & upgrades for ${companyName}`,
      html: wrapEmail(
        title || `${companyName} & ${workspaceName} Shared Renewal Offer`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, ahead of <strong>${escapeHtml(companyName)}</strong>'s upcoming renewal${renewalDate ? ` (${escapeHtml(renewalDate)})` : ''} ($${escapeHtml(contractDollars)}), we opened a shared renewal menu so your team can unlock up to <strong>$${escapeHtml(maxDiscountDollars)}</strong> in invoice credit notes, multi-year rate locks, or seat/add-on upgrades by completing ${escapeHtml(requiredActivities)} partner activities.</p>
         ${noteHtml}
         <a href="${escapeHtml(offerUrl)}" style="display:inline-block;padding:12px 20px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Review Your Renewal Offer &amp; Multi-Year Options</a>`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, review ${companyName}'s shared renewal offer from ${workspaceName} (unlock up to $${maxDiscountDollars} on $${contractDollars}): ${offerUrl}`,
      tags: ['renewal_offer']
    });
  }

  async function sendSubmissionApprovalEmail({ to, workspaceName, customerName, bountyTitle, rewardLabel, quotePreview, approveUrl }) {
    return sendEmail({
      to,
      subject: `[1-Click Approve] ${customerName} completed "${bountyTitle}"`,
      html: wrapEmail(
        'Customer activity ready to verify',
        `<p style="margin:0 0 10px;font-size:15px;"><strong>${escapeHtml(customerName)}</strong> submitted <strong>${escapeHtml(bountyTitle)}</strong> (${escapeHtml(rewardLabel)}).</p>
         <p style="margin:0 0 16px;font-size:14px;padding:12px;background:#F5F2EA;border-left:3px solid #0D7A52;">"${escapeHtml(quotePreview)}"</p>
         <a href="${escapeHtml(approveUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">1-Click Approve &amp; Issue Credit</a>`
      ),
      text: `${customerName} completed "${bountyTitle}" (${rewardLabel}) for ${workspaceName}. Preview: "${quotePreview}". Approve in 1 click: ${approveUrl}`,
      tags: ['quick_approve_owner']
    });
  }

  async function sendReferralAlert({ to, workspaceName, referrerCompany, referrerName, prospectName, prospectCompany, prospectEmail, prospectPhone = '', context, statusLabel = 'NEW WARM LEAD' }) {
    return sendEmail({
      to,
      subject: `[${statusLabel}] ${referrerName} (${referrerCompany}) referred ${prospectName}`,
      html: wrapEmail(
        `Warm peer referral from ${referrerCompany}`,
        `<p style="margin:0 0 10px;font-size:15px;"><strong>Referring Champion:</strong> ${escapeHtml(referrerName)} (${escapeHtml(referrerCompany)})</p>
         <p style="margin:0 0 10px;font-size:15px;"><strong>Referred Buyer:</strong> ${escapeHtml(prospectName)} at ${escapeHtml(prospectCompany)} (${escapeHtml(prospectEmail || 'Phone only')}${prospectPhone ? ` | ${escapeHtml(prospectPhone)}` : ''})</p>
         <p style="margin:0 0 14px;font-size:14px;color:#485A52;"><strong>Context:</strong> ${escapeHtml(context)}</p>`
      ),
      text: `[${statusLabel}] New referral for ${workspaceName}: ${referrerName} (${referrerCompany}) referred ${prospectName} (${prospectEmail || 'phone-only'}${prospectPhone ? `, ${prospectPhone}` : ''}). Context: ${context}`,
      tags: ['sales_referral_alert']
    });
  }

  async function sendRewardApprovedEmail({ to, contactName, workspaceName, bountyTitle, rewardLabel, code = '', brand = {} }) {
    const codeBlock = code
      ? `<p style="margin:0 0 14px;padding:12px 14px;background:#F5F2EA;border:1.5px dashed #0F1A17;font-family:monospace;font-size:16px;font-weight:700;letter-spacing:0.06em;">CREDIT CODE: ${escapeHtml(code)}</p>`
      : '';
    return sendEmail({
      to,
      subject: `Credit issued: ${rewardLabel} from ${workspaceName}`,
      html: wrapEmail(
        'Your renewal credit has been issued',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thank you for completing <strong>${escapeHtml(bountyTitle)}</strong>. Your credit is now active: <strong>${escapeHtml(rewardLabel)}</strong>.</p>${codeBlock}<p style="margin:14px 0 0;font-size:13.5px;color:#485A52;">Apply this code to your upcoming invoice or trade earned credits for seat, usage, or add-on upgrades inside your portal.</p>`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, thank you for completing ${bountyTitle}. Your credit from ${workspaceName} is active: ${rewardLabel}${code ? ` (Code: ${code})` : ''}`,
      tags: ['reward_approved']
    });
  }

  async function sendUpgradeFulfilledEmail({ to, contactName, workspaceName, upgradeTitle, fulfillmentNote = '', portalUrl = '', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    return sendEmail({
      to,
      subject: `Upgrade provisioned: ${upgradeTitle} (${workspaceName})`,
      html: wrapEmail(
        'Your earned upgrade is live',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, your credit redemption for <strong>${escapeHtml(upgradeTitle)}</strong> at <strong>${escapeHtml(workspaceName)}</strong> has been provisioned.</p>
         ${fulfillmentNote ? `<p style="margin:0 0 14px;padding:12px;background:#F5F2EA;border-left:3px solid ${accent};font-size:14px;">${escapeHtml(fulfillmentNote)}</p>` : ''}
         ${portalUrl ? `<a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:10px 16px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">View Account Credit Portal</a>` : ''}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, your upgrade "${upgradeTitle}" from ${workspaceName} is live. ${fulfillmentNote}`,
      tags: ['upgrade_fulfilled']
    });
  }

  async function sendVocShippedEmail({ to, contactName, workspaceName, feedbackTitle, releaseNote = '', portalUrl = '', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    return sendEmail({
      to,
      subject: `You asked, we shipped it: ${feedbackTitle} (${workspaceName})`,
      html: wrapEmail(
        'Your product feedback is now live',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thank you for sharing your candid feedback with <strong>${escapeHtml(workspaceName)}</strong>. We just shipped what you requested: <strong>${escapeHtml(feedbackTitle)}</strong>.</p>
         ${releaseNote ? `<p style="margin:0 0 14px;padding:12px;background:#F5F2EA;border-left:3px solid ${accent};font-size:14px;">${escapeHtml(releaseNote)}</p>` : ''}
         ${portalUrl ? `<a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:10px 16px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open Customer Portal</a>` : ''}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, ${workspaceName} shipped your requested improvement: "${feedbackTitle}". ${releaseNote}`,
      tags: ['voc_shipped']
    });
  }

  async function sendLifecycleHookEmail({
    to,
    contactName,
    companyName = '',
    workspaceName,
    stageLabel = 'Partner Milestone',
    subject = '',
    hookCopy = '',
    recommendedTasks = [],
    actionUrl = '',
    ctaLabel = 'Open Portal & Claim Task',
    eventType = 'lifecycle',
    brand = {}
  }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    const taskItemsHtml = recommendedTasks.length
      ? `<ul style="margin:0 0 16px;padding-left:18px;font-size:14px;line-height:1.65;color:#11211B;">
          ${recommendedTasks
            .map(
              (t) =>
                `<li><strong>${escapeHtml(t.title)}</strong> (${escapeHtml(t.rewardLabel || 'Renewal Credit')})</li>`
            )
            .join('')}
        </ul>`
      : '';
    const taskItemsText = recommendedTasks.map((t) => `- ${t.title} (${t.rewardLabel || 'Renewal Credit'})`).join('\n');
    const finalSubject = subject || `${workspaceName}: Unlock renewal credits & upgrades (${stageLabel})`;
    return sendEmail({
      to,
      subject: finalSubject,
      html: wrapEmail(
        `${stageLabel}${companyName ? ` | ${companyName}` : ''}`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)},</p>
         <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${escapeHtml(hookCopy)}</p>
         ${taskItemsHtml}
         ${actionUrl ? `<a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:11px 18px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;border-radius:8px;">${escapeHtml(ctaLabel)}</a>` : ''}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName},\n\n${hookCopy}\n\n${taskItemsText}\n\n${ctaLabel}: ${actionUrl}`,
      tags: ['lifecycle_hook', `lifecycle_${eventType}`]
    });
  }

  async function sendSubmissionRejectedEmail({ to, contactName, workspaceName, bountyTitle, reason, portalUrl = '', brand = {} }) {
    const cleanReason = reason || 'We need a little more detail before issuing this credit.';
    const cta = portalUrl
      ? `<p style="margin:14px 0 0;"><a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:10px 16px;background:#0F1A17;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open Portal to Resubmit</a></p>`
      : '';
    return sendEmail({
      to,
      subject: `Quick update on your ${workspaceName} submission`,
      html: wrapEmail(
        'Quick note on your submission',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thanks for submitting <strong>${escapeHtml(bountyTitle)}</strong>. We could not verify this one just yet:</p>
         <p style="margin:0 0 14px;padding:12px;background:#F5F2EA;border-left:3px solid #D4941A;font-size:14px;">${escapeHtml(cleanReason)}</p>
         <p style="margin:0;font-size:14px;color:#485A52;">You are welcome to resubmit anytime from your portal.</p>${cta}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, update on "${bountyTitle}" at ${workspaceName}: ${cleanReason}${portalUrl ? ` Resubmit at ${portalUrl}` : ''}`,
      tags: ['submission_rejected']
    });
  }

  async function sendExpiryReminderEmail({ to, contactName, workspaceName, code, remainingDollars, expiresDate, portalUrl = '', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    const cta = portalUrl
      ? `<p style="margin:14px 0 0;"><a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:11px 18px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open My Portal</a></p>`
      : '';
    return sendEmail({
      to,
      subject: `Reminder: $${remainingDollars} credit at ${workspaceName} expires on ${expiresDate}`,
      html: wrapEmail(
        `Your $${remainingDollars} credit expires soon`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, quick reminder that your account still has <strong>$${escapeHtml(remainingDollars)}</strong> available at <strong>${escapeHtml(workspaceName)}</strong>.</p>
         <p style="margin:0 0 14px;padding:12px 14px;background:#F5F2EA;border:1.5px dashed #0F1A17;font-family:monospace;font-size:16px;font-weight:700;">CODE: ${escapeHtml(code)} (expires ${escapeHtml(expiresDate)})</p>
         <p style="margin:0;font-size:14px;color:#485A52;">Apply it toward your upcoming renewal invoice or redeem it for seat/add-on upgrades before ${escapeHtml(expiresDate)}.</p>${cta}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, your $${remainingDollars} credit (${code}) at ${workspaceName} expires on ${expiresDate}. Open your portal: ${portalUrl}`,
      tags: ['expiry_reminder']
    });
  }

  async function sendTeamInviteEmail({ to, name, workspaceName, workspaceRole, inviterName, loginUrl, inviteUrl = '' }) {
    const ctaUrl = inviteUrl || loginUrl;
    const ctaLabel = inviteUrl ? 'Set Password & Join Team' : 'Sign In to SharedTerm';
    const note = inviteUrl
      ? 'This secure setup link expires in 72 hours and can only be used once.'
      : 'Sign in with the email and password provided by your workspace owner.';
    return sendEmail({
      to,
      subject: `${inviterName} invited you to ${workspaceName} on SharedTerm`,
      html: wrapEmail(
        `You have been invited to ${workspaceName}`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name)}, <strong>${escapeHtml(inviterName)}</strong> added you to the <strong>${escapeHtml(workspaceName)}</strong> team as <strong>${escapeHtml(workspaceRole)}</strong>.</p>
         <p style="margin:0 0 16px;font-size:14px;color:#485A52;">${escapeHtml(note)}</p>
         <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(ctaLabel)}</a>`
      ),
      text: `Hi ${name}, ${inviterName} added you to ${workspaceName} (${workspaceRole}) on SharedTerm. ${ctaLabel}: ${ctaUrl}`,
      tags: ['team_invite']
    });
  }

  async function sendPasswordResetEmail({ to, name, workspaceName, resetUrl }) {
    return sendEmail({
      to,
      subject: `Reset your SharedTerm password`,
      html: wrapEmail(
        'Reset your password',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name || 'there')}, we received a request to reset the password for your <strong>${escapeHtml(workspaceName || 'SharedTerm')}</strong> account.</p>
         <p style="margin:0 0 16px;font-size:14px;color:#485A52;">This single-use link expires in 60 minutes. If you did not request a reset, you can safely ignore this email.</p>
         <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Choose a New Password</a>`
      ),
      text: `Hi ${name || 'there'}, reset your SharedTerm password (valid 60 minutes): ${resetUrl}`,
      tags: ['password_reset']
    });
  }

  async function sendMerchantAlertEmail({ to, workspaceName, severity, title, message }) {
    return sendEmail({
      to,
      subject: `[${String(severity || 'info').toUpperCase()}] ${workspaceName}: ${title}`,
      html: wrapEmail(
        title,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${escapeHtml(message)}</p>
         <p style="margin:0;font-size:13px;color:#485A52;">Manage renewal and exposure alerts in your SharedTerm Alerts Center.</p>`
      ),
      text: `[${severity}] ${workspaceName} Alert: ${title} - ${message}`,
      tags: ['merchant_alert']
    });
  }

  return {
    outbox,
    sendEmail,
    sendWelcomeEmail,
    sendCustomerMagicLink,
    sendRenewalOfferEmail,
    sendSubmissionApprovalEmail,
    sendReferralAlert,
    sendRewardApprovedEmail,
    sendUpgradeFulfilledEmail,
    sendVocShippedEmail,
    sendLifecycleHookEmail,
    sendSubmissionRejectedEmail,
    sendExpiryReminderEmail,
    sendTeamInviteEmail,
    sendPasswordResetEmail,
    sendMerchantAlertEmail
  };
}

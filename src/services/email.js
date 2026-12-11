function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmail(title, bodyHtml, brand = {}) {
  const brandName = brand.whiteLabel && brand.workspaceName ? brand.workspaceName : 'VouchDrop';
  const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
  const logoImg =
    brand.whiteLabel && brand.logoUrl
      ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(brandName)}" style="height:26px;max-width:140px;object-fit:contain;vertical-align:middle;margin-right:10px;" />`
      : `<span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${accent};margin-right:8px;vertical-align:middle;"></span>`;
  const footerLine = brand.whiteLabel
    ? `${escapeHtml(brandName)} Member Club`
    : 'VouchDrop: Turn your happiest customers into your secret sales team.';

  return `<!doctype html>
<html>
<body style="margin:0;padding:32px;background:#F5F0E5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#11211B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFDF8;border:2px solid #11211B;">
    <tr>
      <td style="padding:20px 26px;border-bottom:2px solid #11211B;">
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
        id: `vd_mail_${Date.now()}_${outbox.length + 1}`,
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
      subject: `Welcome to VouchDrop, ${name}`,
      html: wrapEmail(
        'Your customer club is live',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name)}, <strong>${escapeHtml(workspaceName)}</strong> is loaded with customizable a la carte tasks and a self-serve QR join link.</p>
         <a href="${escapeHtml(url)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open VouchDrop Studio</a>`
      ),
      text: `Welcome to VouchDrop, ${name}. Manage ${workspaceName} at ${url}`,
      tags: ['welcome']
    });
  }

  async function sendCustomerMagicLink({ to, contactName, workspaceName, portalUrl, renewalTargetDollars, businessType = 'brick_and_mortar', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#11211B';
    const subjects = {
      brick_and_mortar: `You are on the list at ${workspaceName} (your private pass)`,
      ecommerce_dtc: `Your ${workspaceName} VIP Insider Pass is ready`,
      smb_services: `Your ${workspaceName} VIP Client Portal is open`,
      saas: `Your ${workspaceName} Customer Advisory Portal is ready`
    };
    const headings = {
      brick_and_mortar: `You are on the list at ${workspaceName}`,
      ecommerce_dtc: `Your ${workspaceName} VIP Insider Pass`,
      smb_services: `Welcome to the ${workspaceName} VIP Client Club`,
      saas: `${workspaceName} Customer Advisory Portal`
    };
    const intros = {
      brick_and_mortar: `Hi ${escapeHtml(contactName)}, your private regulars pass for <strong>${escapeHtml(workspaceName)}</strong> is open with zero password needed. Share a favorite photo, give quick feedback, or gift a friend a welcome pass to unlock up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in store perks and credits.`,
      ecommerce_dtc: `Hi ${escapeHtml(contactName)}, your VIP Insider Pass for <strong>${escapeHtml(workspaceName)}</strong> is ready (no password required). Share an unboxing shot, drop feedback, or text a friend a welcome pass to unlock Shopify discount codes and up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in rewards.`,
      smb_services: `Hi ${escapeHtml(contactName)}, your VIP Client Portal for <strong>${escapeHtml(workspaceName)}</strong> is open with zero password needed. Share a before/after photo, refer a neighbor, or send quick feedback to earn tracked invoice credit notes toward your next project.`,
      saas: `Hi ${escapeHtml(contactName)}, your Customer Advisory Portal for <strong>${escapeHtml(workspaceName)}</strong> is ready (no password required). Earn up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in tracked renewal credit notes through peer intros, customer spotlights, and advisory sessions.`
    };
    const key = subjects[businessType] ? businessType : 'brick_and_mortar';
    return sendEmail({
      to,
      subject: subjects[key],
      html: wrapEmail(
        headings[key],
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${intros[key]}</p>
         <a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:11px 18px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open My Pass</a>`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, open your ${workspaceName} pass (no password needed): ${portalUrl}`,
      tags: ['customer_magic_link']
    });
  }

  async function sendSubmissionApprovalEmail({ to, workspaceName, customerName, bountyTitle, rewardLabel, quotePreview, approveUrl }) {
    return sendEmail({
      to,
      subject: `[1-Click Approve] ${customerName} submitted "${bountyTitle}"`,
      html: wrapEmail(
        'New member drop ready to approve',
        `<p style="margin:0 0 10px;font-size:15px;"><strong>${escapeHtml(customerName)}</strong> stepped up for <strong>${escapeHtml(bountyTitle)}</strong> (${escapeHtml(rewardLabel)}).</p>
         <p style="margin:0 0 16px;font-size:14px;padding:12px;background:#F5F0E5;border-left:3px solid #0D7A52;">"${escapeHtml(quotePreview)}"</p>
         <a href="${escapeHtml(approveUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">1-Click Approve &amp; Issue Reward</a>`
      ),
      text: `${customerName} completed "${bountyTitle}" (${rewardLabel}) for ${workspaceName}. Preview: "${quotePreview}". Approve in 1 click: ${approveUrl}`,
      tags: ['quick_approve_owner']
    });
  }

  async function sendReferralAlert({ to, workspaceName, referrerCompany, referrerName, prospectName, prospectCompany, prospectEmail, prospectPhone = '', context, statusLabel = 'NEW WARM LEAD' }) {
    return sendEmail({
      to,
      subject: `[${statusLabel}] ${referrerName} referred ${prospectName}`,
      html: wrapEmail(
        `New customer referral from ${referrerName}`,
        `<p style="margin:0 0 10px;font-size:15px;"><strong>Referrer:</strong> ${escapeHtml(referrerName)} (${escapeHtml(referrerCompany)})</p>
         <p style="margin:0 0 10px;font-size:15px;"><strong>Referred Contact:</strong> ${escapeHtml(prospectName)} at ${escapeHtml(prospectCompany)} (${escapeHtml(prospectEmail)}${prospectPhone ? ` | ${escapeHtml(prospectPhone)}` : ''})</p>
         <p style="margin:0 0 14px;font-size:14px;color:#485A52;"><strong>Context:</strong> ${escapeHtml(context)}</p>`
      ),
      text: `[${statusLabel}] New referral for ${workspaceName}: ${referrerName} referred ${prospectName} (${prospectEmail}${prospectPhone ? `, ${prospectPhone}` : ''}). Context: ${context}`,
      tags: ['sales_referral_alert']
    });
  }

  async function sendRewardApprovedEmail({ to, contactName, workspaceName, bountyTitle, rewardLabel, code = '', brand = {} }) {
    const codeBlock = code
      ? `<p style="margin:0 0 14px;padding:12px 14px;background:#F5F0E5;border:1.5px dashed #11211B;font-family:monospace;font-size:16px;font-weight:700;letter-spacing:0.06em;">CODE: ${escapeHtml(code)}</p>`
      : '';
    return sendEmail({
      to,
      subject: `Your reward dropped: ${rewardLabel} from ${workspaceName}`,
      html: wrapEmail(
        'Your reward has dropped',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thank you for stepping up on <strong>${escapeHtml(bountyTitle)}</strong>. Your reward is ready: <strong>${escapeHtml(rewardLabel)}</strong>.</p>${codeBlock}<p style="margin:14px 0 0;font-size:13.5px;color:#485A52;">Know a friend who would love ${escapeHtml(workspaceName)}? Open your pass anytime to share a welcome perk.</p>`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, thank you for completing ${bountyTitle}. Your reward from ${workspaceName} is ready: ${rewardLabel}${code ? ` (Code: ${code})` : ''}`,
      tags: ['reward_approved']
    });
  }

  async function sendSubmissionRejectedEmail({ to, contactName, workspaceName, bountyTitle, reason, portalUrl = '', brand = {} }) {
    const cleanReason = reason || 'We need a little more detail before issuing this reward.';
    const cta = portalUrl
      ? `<p style="margin:14px 0 0;"><a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:10px 16px;background:#11211B;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open My Pass to Resubmit</a></p>`
      : '';
    return sendEmail({
      to,
      subject: `Quick update on your ${workspaceName} submission`,
      html: wrapEmail(
        'Quick note on your submission',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thanks for submitting <strong>${escapeHtml(bountyTitle)}</strong>. We could not approve this one just yet:</p>
         <p style="margin:0 0 14px;padding:12px;background:#F5F0E5;border-left:3px solid #D4941A;font-size:14px;">${escapeHtml(cleanReason)}</p>
         <p style="margin:0;font-size:14px;color:#485A52;">You are welcome to resubmit anytime from your member pass.</p>${cta}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, update on "${bountyTitle}" at ${workspaceName}: ${cleanReason}${portalUrl ? ` Resubmit at ${portalUrl}` : ''}`,
      tags: ['submission_rejected']
    });
  }

  async function sendExpiryReminderEmail({ to, contactName, workspaceName, code, remainingDollars, expiresDate, portalUrl = '', brand = {} }) {
    const accent = brand.brandColor && /^#[0-9a-fA-F]{6}$/.test(brand.brandColor) ? brand.brandColor : '#0D7A52';
    const cta = portalUrl
      ? `<p style="margin:14px 0 0;"><a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:11px 18px;background:${accent};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open My Pass</a></p>`
      : '';
    return sendEmail({
      to,
      subject: `Heads up: your $${remainingDollars} credit at ${workspaceName} expires on ${expiresDate}`,
      html: wrapEmail(
        `Your $${remainingDollars} credit expires soon`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, quick reminder that you still have <strong>$${escapeHtml(remainingDollars)}</strong> waiting in your <strong>${escapeHtml(workspaceName)}</strong> pass.</p>
         <p style="margin:0 0 14px;padding:12px 14px;background:#F5F0E5;border:1.5px dashed #11211B;font-family:monospace;font-size:16px;font-weight:700;">CODE: ${escapeHtml(code)} (expires ${escapeHtml(expiresDate)})</p>
         <p style="margin:0;font-size:14px;color:#485A52;">Use it before ${escapeHtml(expiresDate)} so it does not go to waste. Already stocked up? Share your invite link to bank fresh credit.</p>${cta}`,
        { ...brand, workspaceName }
      ),
      text: `Hi ${contactName}, your $${remainingDollars} credit (${code}) at ${workspaceName} expires on ${expiresDate}. Open your pass: ${portalUrl}`,
      tags: ['expiry_reminder']
    });
  }

  async function sendTeamInviteEmail({ to, name, workspaceName, workspaceRole, inviterName, loginUrl, inviteUrl = '' }) {
    const ctaUrl = inviteUrl || loginUrl;
    const ctaLabel = inviteUrl ? 'Set Password & Join Team' : 'Sign In to VouchDrop';
    const note = inviteUrl
      ? 'This secure setup link expires in 72 hours and can only be used once.'
      : 'Sign in with the email and password provided by your workspace owner.';
    return sendEmail({
      to,
      subject: `${inviterName} invited you to ${workspaceName} on VouchDrop`,
      html: wrapEmail(
        `You have been invited to ${workspaceName}`,
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name)}, <strong>${escapeHtml(inviterName)}</strong> added you to the <strong>${escapeHtml(workspaceName)}</strong> team as <strong>${escapeHtml(workspaceRole)}</strong>.</p>
         <p style="margin:0 0 16px;font-size:14px;color:#485A52;">${escapeHtml(note)}</p>
         <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(ctaLabel)}</a>`
      ),
      text: `Hi ${name}, ${inviterName} added you to ${workspaceName} (${workspaceRole}) on VouchDrop. ${ctaLabel}: ${ctaUrl}`,
      tags: ['team_invite']
    });
  }

  async function sendPasswordResetEmail({ to, name, workspaceName, resetUrl }) {
    return sendEmail({
      to,
      subject: `Reset your VouchDrop password`,
      html: wrapEmail(
        'Reset your password',
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name || 'there')}, we received a request to reset the password for your <strong>${escapeHtml(workspaceName || 'VouchDrop')}</strong> account.</p>
         <p style="margin:0 0 16px;font-size:14px;color:#485A52;">This single-use link expires in 60 minutes. If you did not request a reset, you can safely ignore this email.</p>
         <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:11px 18px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Choose a New Password</a>`
      ),
      text: `Hi ${name || 'there'}, reset your VouchDrop password (valid 60 minutes): ${resetUrl}`,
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
         <p style="margin:0;font-size:13px;color:#485A52;">Manage alert thresholds in your VouchDrop Alerts Center.</p>`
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
    sendSubmissionApprovalEmail,
    sendReferralAlert,
    sendRewardApprovedEmail,
    sendSubmissionRejectedEmail,
    sendExpiryReminderEmail,
    sendTeamInviteEmail,
    sendPasswordResetEmail,
    sendMerchantAlertEmail
  };
}

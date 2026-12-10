function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmail(title, bodyHtml) {
  return `<!doctype html>
<html>
<body style="margin:0;padding:32px;background:#F8F9F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0D1F1A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1.5px solid #0D1F1A;">
    <tr>
      <td style="padding:22px 26px;border-bottom:2px solid #0D1F1A;">
        <span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:#0F9D68;margin-right:8px;vertical-align:middle;"></span>
        <strong style="font-size:16px;letter-spacing:-0.02em;vertical-align:middle;">VouchDrop</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:26px;">
        <h1 style="margin:0 0 14px;font-size:21px;line-height:1.25;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 26px;border-top:1px solid #E2E8E5;font-size:12px;color:#4B5E57;">
        VouchDrop: Customers step up, complete 60-second tasks, and unlock real perks.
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
        'Your VouchDrop task board is live',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name)}, <strong>${escapeHtml(workspaceName)}</strong> is preloaded with 6 proactive customer tasks and a self-serve QR join link.</p>
         <a href="${escapeHtml(url)}" style="display:inline-block;padding:11px 18px;background:#0F9D68;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open VouchDrop Studio</a>`
      ),
      text: `Welcome to VouchDrop, ${name}. Manage ${workspaceName} at ${url}`,
      tags: ['welcome']
    });
  }

  async function sendCustomerMagicLink({ to, contactName, workspaceName, portalUrl, renewalTargetDollars }) {
    return sendEmail({
      to,
      subject: `${workspaceName}: Step up & unlock up to $${renewalTargetDollars} in perks`,
      html: wrapEmail(
        `Unlock rewards with ${workspaceName}`,
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, pick any quick task (bring a friend, test something new, or share a customer spotlight) to unlock up to <strong>$${escapeHtml(renewalTargetDollars)}</strong> in store vouchers or bill credits.</p>
         <a href="${escapeHtml(portalUrl)}" style="display:inline-block;padding:11px 18px;background:#0D1F1A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Open Your VouchDrop Board</a>`
      ),
      text: `Hi ${contactName}, unlock up to $${renewalTargetDollars} in perks with ${workspaceName}: ${portalUrl}`,
      tags: ['customer_magic_link']
    });
  }

  async function sendSubmissionApprovalEmail({ to, workspaceName, customerName, bountyTitle, rewardLabel, quotePreview, approveUrl }) {
    return sendEmail({
      to,
      subject: `[1-Click Approve] ${customerName} completed "${bountyTitle}"`,
      html: wrapEmail(
        `New VouchDrop task ready to approve`,
        `<p style="margin:0 0 10px;font-size:15px;"><strong>${escapeHtml(customerName)}</strong> stepped up for <strong>${escapeHtml(bountyTitle)}</strong> (${escapeHtml(rewardLabel)}).</p>
         <p style="margin:0 0 16px;font-size:14px;padding:12px;background:#F8F9F7;border-left:3px solid #0F9D68;">"${escapeHtml(quotePreview)}"</p>
         <a href="${escapeHtml(approveUrl)}" style="display:inline-block;padding:11px 18px;background:#0F9D68;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">1-Click Approve &amp; Issue Drop</a>`
      ),
      text: `${customerName} completed "${bountyTitle}" (${rewardLabel}) for ${workspaceName}. Preview: "${quotePreview}". Approve in 1 click: ${approveUrl}`,
      tags: ['quick_approve_owner']
    });
  }

  async function sendReferralAlert({ to, workspaceName, referrerCompany, referrerName, prospectName, prospectCompany, prospectEmail, context }) {
    return sendEmail({
      to,
      subject: `[Warm Referral] ${referrerName} referred ${prospectName}`,
      html: wrapEmail(
        `New customer referral from ${referrerName}`,
        `<p style="margin:0 0 10px;font-size:15px;"><strong>Referrer:</strong> ${escapeHtml(referrerName)} (${escapeHtml(referrerCompany)})</p>
         <p style="margin:0 0 10px;font-size:15px;"><strong>Referred Peer:</strong> ${escapeHtml(prospectName)} at ${escapeHtml(prospectCompany)} (${escapeHtml(prospectEmail)})</p>
         <p style="margin:0 0 14px;font-size:14px;color:#4B5E57;"><strong>Context:</strong> ${escapeHtml(context)}</p>`
      ),
      text: `New referral for ${workspaceName}: ${referrerName} referred ${prospectName} (${prospectEmail}). Context: ${context}`,
      tags: ['sales_referral_alert']
    });
  }

  async function sendRewardApprovedEmail({ to, contactName, workspaceName, bountyTitle, rewardLabel }) {
    return sendEmail({
      to,
      subject: `Your VouchDrop is ready: ${rewardLabel} from ${workspaceName}`,
      html: wrapEmail(
        'Your reward has dropped',
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(contactName)}, thank you for stepping up on <strong>${escapeHtml(bountyTitle)}</strong>. Your reward is ready: <strong>${escapeHtml(rewardLabel)}</strong>.</p>`
      ),
      text: `Hi ${contactName}, thank you for completing ${bountyTitle}. Your reward from ${workspaceName} is ready: ${rewardLabel}`,
      tags: ['reward_approved']
    });
  }

  return {
    outbox,
    sendEmail,
    sendWelcomeEmail,
    sendCustomerMagicLink,
    sendSubmissionApprovalEmail,
    sendReferralAlert,
    sendRewardApprovedEmail
  };
}

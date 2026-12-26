import express from 'express';
import { getPlan, sanitizeWorkspace } from '../data/plans.js';
import { hashPassword, signJwt, verifyPasswordWithTimingGuard } from '../services/authCrypto.js';

function sanitizeUser(u) {
  return { id: u.id, workspaceId: u.workspaceId, email: u.email, name: u.name, roleTitle: u.roleTitle, workspaceRole: u.workspaceRole };
}

function setCookie(res, token, config) {
  const parts = [`ed_token=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${config.jwtTtlSeconds}`];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearCookie(res, config) {
  const parts = ['ed_token=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createAuthRouter({ config, store, emailService, requireAuth, authRateLimiter }) {
  const router = express.Router();

  router.post('/signup', authRateLimiter, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const workspaceName = String(req.body?.workspaceName || '').trim() || `${name || 'My'} Company`;
      const businessType = String(req.body?.businessType || 'saas').trim();

      if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be 2 to 80 characters.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Provide a valid email address.' });
      if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

      const passwordHash = await hashPassword(password);
      const { workspace, user } = await store.createWorkspaceWithOwner({
        workspaceName: workspaceName.slice(0, 80),
        businessType,
        name,
        email,
        roleTitle: String(req.body?.roleTitle || 'Owner').slice(0, 60),
        passwordHash
      });

      const signed = signJwt(
        { userId: user.id, workspaceId: workspace.id, tokenVersion: user.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      if (!email.endsWith('@sharedterm.sandbox')) {
        emailService
          .sendWelcomeEmail({ to: user.email, name: user.name, workspaceName: workspace.name })
          .catch(() => {});
      } else {
        // Seed deterministic, reconciled B2B demo activity so Accounts, Portal, VoC, and Renewals are immediately rich and interactive
        try {
          const codeSuffix = String(workspace.id || Date.now()).replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
          const [initialCustomers, bounties] = await Promise.all([
            store.listCustomers(workspace.id),
            store.listBounties(workspace.id)
          ]);
          // Add a 4th B2B account so the 2-column Accounts grid is balanced (2x2, zero orphan hole)
          let fourth = initialCustomers[3] || null;
          if (!fourth) {
            fourth = await store.createCustomer({
              workspaceId: workspace.id,
              companyName: 'Meridian Data Systems',
              contactName: 'Marcus Chen',
              contactEmail: 'marcus@meridiandata.io',
              acvCents: 4200000,
              renewalTargetCents: 210000,
              renewalDate: new Date(Date.now() + 72 * 86400 * 1000).toISOString().slice(0, 10),
              tier: 'VIP',
              tags: ['Enterprise', 'Multi-Year']
            });
          }
          const customers = [...initialCustomers, ...(initialCustomers.length < 4 && fourth ? [fourth] : [])];
          const primary = customers[0];
          const second = customers[1] || primary;
          const third = customers[2] || primary;
          const firstBounty = bounties[0];
          const secondBounty = bounties[1] || firstBounty;
          const expiresIso = new Date(Date.now() + 240 * 86400 * 1000).toISOString();

          // Reconcile earned dollar balances, advocacy credits, and tracked Credit Notes across all 4 accounts
          const demoCredits = [
            { cust: primary, cents: 75000, code: `CN-2026-${codeSuffix}1`, inv: 'INV-2026-4410', note: 'Earned from Executive Reference Call (applied to renewal or product upgrades)' },
            { cust: second, cents: 15000, code: `CN-2026-${codeSuffix}2`, inv: 'INV-2026-4418', note: 'Earned from Onboarding Milestone Pulse' },
            { cust: third, cents: 60000, code: `CN-2026-${codeSuffix}3`, inv: 'INV-2026-4425', note: 'Earned from Quantified ROI Case Study' },
            { cust: fourth, cents: 35000, code: `CN-2026-${codeSuffix}4`, inv: 'INV-2026-4431', note: 'Earned from Verified G2 Peer Review' }
          ];
          for (const item of demoCredits) {
            if (!item.cust) continue;
            await store.createInstrument({
              workspaceId: workspace.id,
              customerId: item.cust.id,
              submissionId: null,
              instrumentType: 'credit_note',
              code: item.code,
              amountCents: item.cents,
              remainingCents: item.cents,
              discountPct: 0,
              invoiceRef: item.inv,
              memo: item.note,
              expiresAt: expiresIso
            });
            await store.updateCustomer(workspace.id, item.cust.id, {
              creditsEarnedCents: item.cents,
              pointsBalance: Math.round(item.cents / 100)
            });
          }

          if (primary && firstBounty) {
            await store.createRenewalOffer({
              workspaceId: workspace.id,
              customerId: primary.id,
              title: 'Shared-Term Renewal Offer',
              contractValueCents: Number(primary.acvCents || 3600000),
              maxDiscountCents: Number(primary.renewalTargetCents || 360000),
              renewalDate: primary.renewalDate || '',
              personalNote:
                'Choose a 1, 2, or 3-year shared term and apply your $750 earned credit or trade it for zero-COGS seat upgrades.',
              selectedBountyIds: bounties.slice(0, 3).map((b) => b.id),
              createdBy: user.name
            });
            await store.createReferenceCall({
              workspaceId: workspace.id,
              customerId: primary.id,
              prospectCompany: 'Northstar Freight Corp.',
              influencedArrCents: 4800000,
              notes: '15-min VP RevOps peer reference call ahead of enterprise procurement sign-off.'
            });
          }
          if (second && secondBounty) {
            await store.createSubmission({
              workspaceId: workspace.id,
              customerId: second.id,
              bountyId: secondBounty.id,
              bountyType: secondBounty.bountyType || 'case_study',
              rewardRail: secondBounty.rewardRail || 'credit_note',
              rewardAmountCents: Number(secondBounty.rewardAmountCents || 35000),
              pointsAwarded: Number(secondBounty.pointsValue || 350),
              discountPct: Number(secondBounty.discountPct || 0),
              rewardLabel: secondBounty.rewardLabel || '$350 Invoice Credit Note',
              publishConsent: true,
              payload: {
                notes: 'SharedTerm cut our Q4 renewal discounting in half while generating 4 enterprise reference calls.',
                outcome: 'Cut renewal concessions by 52% in Q4',
                socialUrl: 'https://g2.com/products/acme-cloud/reviews/demo-991'
              },
              status: 'pending'
            });
          }
          // Seed 1 pending zero-COGS upgrade request so Renewals Provisioning Queue is active
          const upgradeItem = Array.isArray(workspace.upgradeCatalog) ? workspace.upgradeCatalog[1] || workspace.upgradeCatalog[0] : null;
          if (fourth && upgradeItem && typeof store.createUpgradeClaim === 'function') {
            await store.createUpgradeClaim({
              workspaceId: workspace.id,
              customerId: fourth.id,
              upgradeId: upgradeItem.id,
              title: upgradeItem.title,
              category: upgradeItem.category || 'usage',
              creditCostCents: Number(upgradeItem.creditCostCents || 25000),
              retailValueCents: Number(upgradeItem.retailValueCents || 90000),
              status: 'requested',
              requestedBy: fourth.contactName,
              fulfillmentNote: 'Requested via Client Portal for Q2 automation rollout'
            });
          }
          // Seed 2 Promoters + 1 Detractor (+33 Live Account NPS) so VoC Radar is rich and realistic
          if (primary) {
            await store.createVocFeedback({
              workspaceId: workspace.id,
              customerId: primary.id,
              contactName: primary.contactName,
              contactEmail: primary.contactEmail,
              npsScore: 10,
              sentiment: 'promoter',
              theme: 'praise',
              urgency: 'low',
              title: 'Zero-password portal saved our procurement team 3 weeks',
              body: 'Finance AP loved the printable credit memo and clear 2-year renewal math.',
              arrImpactCents: Number(primary.acvCents || 3600000)
            });
          }
          if (fourth) {
            await store.createVocFeedback({
              workspaceId: workspace.id,
              customerId: fourth.id,
              contactName: fourth.contactName,
              contactEmail: fourth.contactEmail,
              npsScore: 9,
              sentiment: 'promoter',
              theme: 'product_gap',
              urgency: 'medium',
              title: 'Add Slack renewal alerts for account executives 60 days out',
              body: 'Our CS team loves the 90-day sweep and wants an automated AE ping at 60 days.',
              arrImpactCents: Number(fourth.acvCents || 4200000)
            });
          }
          if (third) {
            const riskVoc = await store.createVocFeedback({
              workspaceId: workspace.id,
              customerId: third.id,
              contactName: third.contactName,
              contactEmail: third.contactEmail,
              npsScore: 5,
              sentiment: 'detractor',
              theme: 'integration',
              urgency: 'renewal_risk',
              title: 'Need Okta SCIM automated deprovisioning before Q2 security review',
              body: 'InfoSec requires automated SCIM deprovisioning to sign off on our multi-year renewal.',
              arrImpactCents: Number(third.acvCents || 6000000)
            });
            await store.createAlert({
              workspaceId: workspace.id,
              alertType: 'voc_renewal_risk',
              severity: 'critical',
              title: `Renewal Risk VoC: ${third.companyName} (NPS 5/10)`,
              message: `"${riskVoc.title}" - $${Math.round((third.acvCents || 6000000) / 100).toLocaleString()} ARR flagged for executive CS outreach.`,
              metadata: { vocId: riskVoc.id, customerId: third.id, npsScore: 5 }
            });
          }
        } catch {
          // Demo enrichment is best-effort
        }
      }

      return res.status(201).json({
        token: signed.token,
        user: sanitizeUser(user),
        workspace: sanitizeWorkspace(workspace),
        plan: getPlan(workspace.plan)
      });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') return res.status(409).json({ error: err.message, code: 'EMAIL_EXISTS' });
      return next(err);
    }
  });

  router.post('/login', authRateLimiter, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

      const user = await store.findUserByEmail(email);
      const ok = await verifyPasswordWithTimingGuard(password, user ? user.passwordHash : null);
      if (!user || !ok) return res.status(401).json({ error: 'Invalid email or password.', code: 'INVALID_CREDENTIALS' });

      const workspace = await store.getWorkspace(user.workspaceId);
      const signed = signJwt(
        { userId: user.id, workspaceId: workspace.id, tokenVersion: user.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({ token: signed.token, user: sanitizeUser(user), workspace: sanitizeWorkspace(workspace), plan: getPlan(workspace.plan) });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', requireAuth, async (req, res, next) => {
    try {
      await store.revokeToken(req.auth.jti, req.auth.user.id, new Date(req.auth.exp * 1000).toISOString());
      clearCookie(res, config);
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout-all', requireAuth, async (req, res, next) => {
    try {
      await store.revokeToken(req.auth.jti, req.auth.user.id, new Date(req.auth.exp * 1000).toISOString());
      const tv = await store.incrementTokenVersion(req.auth.user.id);
      clearCookie(res, config);
      return res.json({ ok: true, tokenVersion: tv });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/change-password', requireAuth, authRateLimiter, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Current password and new password are required.' });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be 8 to 128 characters.' });
      }
      if (newPassword === currentPassword) {
        return res.status(400).json({ error: 'New password must be different from your current password.' });
      }

      const freshUser = await store.findUserById(req.auth.user.id);
      const ok = await verifyPasswordWithTimingGuard(currentPassword, freshUser ? freshUser.passwordHash : null);
      if (!freshUser || !ok) {
        return res.status(401).json({ error: 'Current password is incorrect.', code: 'INVALID_CURRENT_PASSWORD' });
      }

      const nextHash = await hashPassword(newPassword);
      const nextTokenVersion = Number(freshUser.tokenVersion || 1) + 1;
      const updatedUser = await store.updateUser(req.auth.workspace.id, freshUser.id, {
        passwordHash: nextHash,
        tokenVersion: nextTokenVersion
      });
      await store.revokeToken(req.auth.jti, freshUser.id, new Date(req.auth.exp * 1000).toISOString());

      const signed = signJwt(
        { userId: updatedUser.id, workspaceId: req.auth.workspace.id, tokenVersion: updatedUser.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({
        ok: true,
        token: signed.token,
        user: sanitizeUser(updatedUser),
        message: 'Password updated and other active sessions signed out.'
      });
    } catch (err) {
      return next(err);
    }
  });

  // Self-serve password reset request (anti-enumeration: always returns generic 200)
  router.post('/forgot-password', authRateLimiter, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Provide a valid email address.' });
      }
      const user = await store.findUserByEmail(email);
      if (user) {
        const workspace = await store.getWorkspace(user.workspaceId);
        await store.invalidateAuthActionTokens(user.id, 'password_reset');
        const { rawToken } = await store.createAuthActionToken({
          userId: user.id,
          workspaceId: user.workspaceId,
          purpose: 'password_reset',
          ttlSeconds: 3600
        });
        const resetUrl = `${config.appUrl}/#reset-password/${rawToken}`;
        if (emailService) {
          emailService
            .sendPasswordResetEmail({
              to: user.email,
              name: user.name,
              workspaceName: workspace?.name || 'SharedTerm',
              resetUrl
            })
            .catch(() => {});
        }
      }
      return res.json({
        ok: true,
        message: 'If an account matches that email, we sent a single-use password reset link.'
      });
    } catch (err) {
      return next(err);
    }
  });

  // Complete password reset or accept a token-based team invite
  router.post('/reset-password', authRateLimiter, async (req, res, next) => {
    try {
      const token = String(req.body?.token || '').trim();
      const newPassword = String(req.body?.newPassword || '');
      if (!token || token.length < 16) {
        return res.status(400).json({ error: 'Valid reset or invite token is required.', code: 'INVALID_ACTION_TOKEN' });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be 8 to 128 characters.' });
      }

      const consumed = await store.consumeAuthActionToken(token, ['password_reset', 'team_invite']);
      if (!consumed) {
        return res.status(400).json({
          error: 'This link is invalid, expired, or has already been used. Request a fresh link.',
          code: 'INVALID_ACTION_TOKEN'
        });
      }

      const user = await store.findUserById(consumed.userId);
      const workspace = user ? await store.getWorkspace(user.workspaceId) : null;
      if (!user || !workspace) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      const nextHash = await hashPassword(newPassword);
      const nextTokenVersion = Number(user.tokenVersion || 1) + 1;
      const updatedUser = await store.updateUser(workspace.id, user.id, {
        passwordHash: nextHash,
        tokenVersion: nextTokenVersion
      });
      await store.invalidateAuthActionTokens(user.id, consumed.purpose);

      const signed = signJwt(
        { userId: updatedUser.id, workspaceId: workspace.id, tokenVersion: updatedUser.tokenVersion },
        config.jwtSecret,
        config.jwtTtlSeconds
      );
      setCookie(res, signed.token, config);

      return res.json({
        ok: true,
        purpose: consumed.purpose,
        token: signed.token,
        user: sanitizeUser(updatedUser),
        workspace: sanitizeWorkspace(workspace),
        plan: getPlan(workspace.plan),
        message:
          consumed.purpose === 'team_invite'
            ? 'Password set! You are now signed in to your team workspace.'
            : 'Password reset complete. All older sessions were signed out.'
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const { user, workspace } = req.auth;
      const [bounties, customers, submissions, assets, teamUsers] = await Promise.all([
        store.listBounties(workspace.id),
        store.listCustomers(workspace.id),
        store.listSubmissions(workspace.id),
        store.listCustomerAssets(workspace.id),
        store.listUsersByWorkspace(workspace.id)
      ]);
      const plan = getPlan(workspace.plan);
      return res.json({
        user: sanitizeUser(user),
        workspace: sanitizeWorkspace(workspace),
        plan,
        usage: {
          bountiesUsed: bounties.length,
          bountyLimit: plan.bountyLimit,
          customersUsed: customers.length,
          customerLimit: plan.customerLimit,
          seatsUsed: teamUsers.length,
          seatLimit: plan.seatLimit || 1,
          assetsUsed: assets.length,
          pendingSubmissions: submissions.filter((s) => s.status === 'pending').length
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

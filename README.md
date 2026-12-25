# SharedTerm

**Stop giving one-way renewal discounts. Renew on shared terms.**

SharedTerm is a single-container Node 22 + Express + PostgreSQL + Stripe + Resend B2B renewal, reciprocal partner credit, non-tangible upgrade, customer advocacy, and Voice of the Customer (VoC) platform built for **B2B SaaS**, **Agencies & Consultancies**, and **B2B Services** teams.

Instead of conceding 15% to 20% in one-way renewal negotiations, customer teams publish a customized a la carte menu of reciprocal growth and feedback activities (warm peer intros, case studies, reference calls, product feedback, quarterly testimonials, or multi-year commitments). Customers unlock tracked **AP/AR Credit Notes (`CN-YYYY-XXXXXX`)**, **Stripe Invoice Credits**, or trade their partner credits for high-margin **Non-Tangible Upgrades** (additional seats, API/usage packs, add-on modules, SLA tiers, or executive advisory hours).

## Core Capabilities

- **3 B2B Vertical Modes**: B2B SaaS, Agencies & Consultancies, and B2B Services with tailored Program Playbooks, margin-safe credit caps, and an AI/heuristic Website Scanner Recommendation Engine.
- **1-Click Multi-Year Renewal Offers (`/o/<token>`)**: Send champions a personalized renewal offer link with interactive **1-Year, 2-Year, and 3-Year** term comparison cards (lock-in discount %, credit multiplier, and bonus perks) plus instant partner-credit application.
- **Customizable Non-Tangible Upgrades Catalog**: Configure zero-COGS upgrades (extra seats, usage/API quotas, add-on modules, priority SLA, advisory workshops) that clients claim directly with partner credits, backed by a CS/RevOps Provisioning Queue.
- **Multi-Contact Accounts & Printable AP/AR Credit Memos**: Attach `champion`, `executive`, `finance_ap`, and `technical` stakeholders under one company ARR cap, auto-CC `finance_ap` when Credit Notes are issued, and generate print/PDF-ready AP/AR Credit Memos (`GET /api/instruments/:code/memo`).
- **Embedded Voice of the Customer (VoC) Hub**: Auto-captures structured VoC records from client product feedback submissions and Client Portal NPS 0-10 Pulse responses, ranks themes by **ARR Impact**, fires critical `voc_renewal_risk` detractor alerts, tracks roadmap stages (`new` -> `under_review` -> `planned` -> `shipped`), and sends 1-click closed-loop "Ship & Notify Client" emails.
- **Sales-Ready Outcome Proof Wall & White-Label on Every Paid Plan**: Embeddable Outcome Proof widget (`public/proof-embed.js`) with `Copy for Sales Deck / RFP` helpers, plus Company Logo, full White-Label branding, DNS-verified Custom Brand Domains (`portal.sharedterm.com`), Team Seats (RBAC), and Webhooks unlocked on every paid tier (Agency `$99/$79`, Growth `$249/$199`, Scale `$499/$399`).
- **FTC & Review-Site TOS Guardrails**: Blocks coerced 5-star review wording and incentivized third-party review-site asks while routing verified customer stories to your Sales-Ready Outcome Proof Wall.

## Security & Reliability Hardening

- **Fail-Fast Production Config**: Boots only when `JWT_SECRET` is a strong, non-placeholder 32+ character secret in `NODE_ENV=production`.
- **AES-256-GCM Secrets Encryption at Rest**: Encrypts workspace integration tokens and webhook signing secrets before persisting to PostgreSQL or memory.
- **Auth & RBAC**: Async scrypt with timing guard, JWT `jti` + `tokenVersion` revocation, self-serve single-use password reset (`/api/auth/forgot-password`, `/api/auth/reset-password`), token-based 72-hour team invites, and `Origin`/`Referer` CSRF verification for cookie-authenticated mutations.
- **Hardened Webhooks & SSRF Guard**: Route-level raw-body HMAC verification for Stripe (5-min replay + multi-`v1` secret rotation + `event.id` idempotency), signed outbound webhooks (`X-SharedTerm-Signature`), and manual-hop IPv4/IPv6 SSRF protection on website scanning and outbound webhooks.
- **Scale & Automation**: SQL-paginated account search/filtering (`GET /api/customers?page=&limit=&search=&tier=`), 500-row CSV account import, CAS-atomic credit redemption/undo/revoke, exact-cent formula-safe CSV/JSON export, and automated credit expiry sweeps (`POST /api/cron/expiry-sweep`).

## Local Development

```bash
cp .env.example .env
npm install
npm test
npm run dev
```

## Production Deployment (Railway / Render / Docker)

The repository includes `Dockerfile` (auto-runs idempotent `db/schema.sql` migrations on boot, runs as non-root, exposes `/health`), `railway.json`, and `render.yaml`. Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `SECRETS_ENCRYPTION_KEY`, `CRON_SECRET`, `APP_URL`, Stripe keys, and `RESEND_API_KEY` before deploying.

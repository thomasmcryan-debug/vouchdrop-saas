# VouchDrop

**Turn your happiest customers into your secret sales team.**

VouchDrop is a single-container Node 22 + Express + PostgreSQL + Stripe + Resend + Shopify customer bounty and regulars-club SaaS for Brick & Mortar shops, Ecommerce/DTC Shopify brands, SMB & Local Services, and B2B SaaS teams.

Customers scan a counter QR standee or open a passwordless Member Pass, complete a la carte brand tasks (referrals, product/service photos, feedback, verified spotlights, or peer calls), and earn tracked rewards: Store Vouchers (`VD-XXXX-XXXX`), Shopify Discount Codes (`VD-SHOP-XXXXXX`), Tracked Credit Notes (`CN-YYYY-XXXXXX`), or spendable Points Shop perks.

## Core Capabilities

- **4 Built-In Verticals**: Brick & Mortar, Ecommerce / Shopify Brand, SMB & Local Services, and SaaS & Subscriptions with tailored program playbooks, margin-safe reward curves, and adaptive brand tone.
- **White-Label on Any Paid Plan**: Store Logo, full White-Label branding, DNS-verified Custom Brand Domains (CNAME/TXT verification + `Host`-header routing to `/j/<slug>`), Team Seats (RBAC), and Shopify Admin GraphQL sync unlock on every paid tier (`$49/$39`, `$149/$122`, `$399/$329`).
- **Scannable Walk-In QR & 5x7 Counter Standee**: Zero-dependency ISO Model 2 ECC-M SVG QR generator (`public/qrcode.js`) with print-ready standee layout and shared-Wi-Fi-safe rate limiting.
- **Two-Sided Referral Engine**: Instant `?ref=CLUB-*` friend welcome codes, phone-only or email neighbor referrals, immediate lead alerts emailed to owners + manager seats, and K-factor tracking.
- **Shopify Two-Way Sync & Revenue Attribution**: Creates single-use Shopify discount codes with anti-stacking (`combinesWith`) and minimum order subtotal (`minimumRequirement`), automatically marks codes redeemed on `orders/paid` webhooks, and attributes order totals to the ROI ledger and CSV export.
- **Tracked Ledger, Counter Tools & Alerts**: Safe pre-burn counter lookup, CAS-atomic redemption/undo/revoke (with 10-minute grace window for `staff` seats and 7-day window for `owner`/`manager`/`finance`), exact-cent formula-safe CSV/JSON export, exposure threshold alerts + snooze, and automated voucher expiry sweeps.
- **FTC & Review-Site TOS Guardrails**: Blocks coerced 5-star review wording and incentivized Google/Yelp/Nextdoor/Angi/Thumbtack/TripAdvisor/Trustpilot/Facebook reviews while routing safe verified stories to an embeddable Proof Wall (`public/proof-embed.js`).

## Security & Reliability Hardening

- **Fail-Fast Production Config**: Boots only when `JWT_SECRET` is a strong, non-placeholder 32+ character secret in `NODE_ENV=production`.
- **AES-256-GCM Secrets Encryption at Rest**: Encrypts merchant `shopify_admin_token`, `shopify_webhook_secret`, and `usage_webhook_secret` before persisting to PostgreSQL or memory.
- **Auth & RBAC**: Async scrypt with timing guard, JWT `jti` + `tokenVersion` revocation, self-serve single-use password reset (`/api/auth/forgot-password`, `/api/auth/reset-password`), token-based 72-hour team invites, and `Origin`/`Referer` CSRF verification for cookie-authenticated mutations.
- **Hardened Webhooks & SSRF Guard**: Route-level raw-body HMAC verification for Stripe (5-min replay + multi-`v1` secret rotation + `event.id` idempotency) and Shopify (`X-Shopify-Webhook-Id` + SHA-256 payload fallback dedupe), plus manual-hop IPv4/IPv6 SSRF protection on website scanning and outbound webhooks.
- **Scale & Automation**: SQL-paginated member search/filtering (`GET /api/customers?page=&limit=&search=&tier=`), 500-row CSV member import, and automated expiry sweeps via both background interval and `POST /api/cron/expiry-sweep` (`CRON_SECRET`).

## Local Development

```bash
cp .env.example .env
npm install
npm test
npm run dev
```

## Production Deployment (Railway / Render / Docker)

The repository includes `Dockerfile` (auto-runs idempotent `db/schema.sql` migrations on boot, runs as non-root, exposes `/health`), `railway.json`, and `render.yaml`. Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `SECRETS_ENCRYPTION_KEY`, `CRON_SECRET`, `APP_URL`, Stripe keys, and `RESEND_API_KEY` before deploying.

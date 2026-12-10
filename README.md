# VouchDrop

**Turn your happiest customers into an active referral, feedback, and word-of-mouth engine.**

VouchDrop lets Brick & Mortar shops, SMB service firms, and SaaS teams invite loyal customers to scan a QR code or tap a link, complete 60-second tasks (bring a friend, test a new item, share a verified spotlight, or join a peer call), and unlock real drops: store vouchers (`VD-XXXX-XXXX`), Stripe invoice credits, renewal discounts, usage grants, or custom perks.

> **1-Line ROI**: One referred customer pays for the entire year. Every customer story, honest insight, and saved discount after that is pure upside.

## Key Launch Capabilities

- **Self-Serve Walk-In QR Join (`/api/portal/join/:slug`)**: Customers scan a counter QR standee or receipt link, enter their name and email in 5 seconds, and jump straight into their live VouchDrop Task Board.
- **1-Click Signed Approval Links (`/api/submissions/quick-approve/:token`)**: Owners get an HMAC-signed 1-tap approval button right inside their notification email so they can verify and drop rewards from their phone without opening a dashboard.
- **1-Click Counter Voucher Redemption (`/api/submissions/redeem-voucher`)**: Issues unique single-use `VD-XXXX-XXXX` voucher codes redeemable once at the register or on an invoice.
- **FTC + Google/Yelp TOS Compliance Guardrails**: Blocks coerced 5-star review wording AND protects local businesses from Google/Yelp suspension by preventing paid vouchers on Google/Yelp reviews while promoting 100% TOS-safe Verified Proof Wall Spotlights and disclosed B2B G2/Capterra reviews.
- **3 Built-In Industry Presets**: Brick & Mortar (`$49/mo`), SMB Services (`$49 to $149/mo`), and SaaS (`$149 to $399/mo`), plus Free Forever (`$0/mo`).
- **Single-Container Production Stack**: Node 22 + Express + dual-mode PostgreSQL/in-memory [db/store.js](db/store.js) + Stripe Checkout/Portal/Hardened Webhooks + Zero-Dependency Resend + SSRF-hardened outbound webhooks.

## Local Development

```bash
cp .env.example .env
npm install
npm test
npm run dev
```

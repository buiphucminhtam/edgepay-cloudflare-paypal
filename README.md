# EdgePay Starter Kit: Cloudflare Workers + D1 + PayPal Business v2

Accept USD payments globally on $0/mo Cloudflare Workers + D1 without needing Stripe.

- Live product & checkout demo: https://edgepay.feedmycode.com
- Live production SaaS powered by the same stack: https://shipcheck.feedmycode.com

## Why This Exists

Most SaaS boilerplates cost $199 to $349 and hard-wire Stripe, which is unavailable to solo founders in Vietnam, India, Indonesia, the Philippines, much of LATAM, and 140+ other countries.

EdgePay Starter Kit packages the exact Cloudflare Workers + Hono + D1 + PayPal Orders API v2 architecture running in production on FeedMyCode into a minimal TypeScript codebase.

## Architecture Overview

| Layer | Implementation |
|---|---|
| Runtime | Cloudflare Workers (free tier: 100,000 requests/day) |
| Framework | Hono + TypeScript (zero heavy runtime dependencies) |
| Database | Cloudflare D1 (`orders`, `events`, license tokens, raw capture audit JSON) |
| Payments | PayPal Business Orders API v2 (server-side OAuth2, server-authoritative pricing, strict `COMPLETED` + exact USD capture verification) |
| Security | PayPal-compatible `Content-Security-Policy`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, SHA-256 timing-safe token verification |
| Tests | Vitest unit tests covering capture validation and token comparison |

## Free Open-Source Reference Snippets

Even if you are rolling your own PayPal integration from scratch on Cloudflare Workers, grab these two standalone references from `examples/`:

- [`examples/paypal-safe-csp.ts`](./examples/paypal-safe-csp.ts): Drop-in Cloudflare Workers CSP and security headers helper tuned so PayPal Smart Buttons and guest card iframes never break silently.
- [`examples/verify-capture-checklist.md`](./examples/verify-capture-checklist.md): Production checklist and TypeScript validation snippet for PayPal Orders API v2 server-side capture verification, `NO_SHIPPING` digital goods flags, idempotent retries, and non-Stripe country testing quirks.

## What Is Included in the Full Starter ZIP ($19 One-Time)

```text
edgepay-starter-v1.0/
├── package.json         # Hono + TypeScript + Vitest + Wrangler
├── wrangler.jsonc       # D1 binding, observability logs/traces, sandbox/live toggle
├── schema.sql           # D1 schema for orders, tokens, and funnel events
├── src/
│   ├── index.ts         # Checkout UI, /api/paypal/create-order, /api/paypal/capture-order, /api/admin/stats
│   ├── paypal.ts        # PayPal OAuth2, order creation, strict amount/currency capture validation
│   └── security.ts      # Security headers middleware tuned for PayPal Smart Buttons
├── tests/
│   └── paypal.test.ts   # Unit tests for capture validation and timing-safe comparison
└── README.md            # Step-by-step 5-minute Cloudflare deploy guide
```

## Quick Start (After Downloading the ZIP)

```bash
npm install
npx wrangler d1 create edgepay-db
npx wrangler d1 execute edgepay-db --remote --file=./schema.sql
npx wrangler secret put PAYPAL_CLIENT_ID
npx wrangler secret put PAYPAL_CLIENT_SECRET
npx wrangler secret put ADMIN_TOKEN
npm test
npx wrangler deploy
```

## Get the Source ZIP

Download instantly via PayPal or Debit/Credit Card ($19 USD one-time, commercial license for unlimited personal and client projects, 7-day refund policy):

https://edgepay.feedmycode.com

## Related Tools by FeedMyCode

- [ShipCheck](https://shipcheck.feedmycode.com): Free 5-second pre-launch scanner for Security Headers, `/llms.txt` (AI Search), live OpenGraph cards, and Technical SEO.
- [ShipCheck CLI](https://github.com/buiphucminhtam/shipcheck-cli): Companion CLI wrapper to inspect URLs from terminal or CI.

# PayPal Orders API v2 Server-Side Capture Validation Checklist

Most broken or exploitable PayPal integrations fail in one of four places: trusting client-supplied prices, skipping nested capture status checks, failing to handle duplicate capture retries, or asking digital buyers for a shipping address.

Use this checklist before turning on PayPal Business Live credentials on Cloudflare Workers, Node, or any serverless backend.

## 1. Keep Pricing 100% Server-Authoritative

- Never accept `amount` or `currency` from the browser in `POST /api/paypal/create-order`.
- Accept only a SKU or plan identifier (or derive the fixed product price directly from server env/config).
- Insert a local order record (`status = 'CREATED'`, `paypal_order_id`, `expected_amount_usd`, `expected_currency`) in your database (such as Cloudflare D1) immediately after PayPal returns the new order ID.

## 2. Set Digital Goods Context on Order Creation

When selling software, SaaS access, or ZIP downloads, always configure `application_context` when calling `POST /v2/checkout/orders`:

```json
{
  "intent": "CAPTURE",
  "purchase_units": [
    {
      "reference_id": "starter_v1",
      "description": "EdgePay Starter Kit",
      "amount": {
        "currency_code": "USD",
        "value": "19.00"
      }
    }
  ],
  "application_context": {
    "brand_name": "YourBrand",
    "shipping_preference": "NO_SHIPPING",
    "user_action": "PAY_NOW"
  }
}
```

Why both flags matter:

- `shipping_preference: "NO_SHIPPING"` removes the shipping address form from PayPal checkout. Asking for a physical address on a digital tool adds unnecessary drop-off.
- `user_action: "PAY_NOW"` changes the checkout CTA from "Continue" to "Pay Now", making it clear the payment completes immediately.

## 3. Validate Both the Order Status and the Nested Capture

Do not unlock a purchase just because `POST /v2/checkout/orders/{id}/capture` returned HTTP 200 or top-level `status === "COMPLETED"`. A capture inside `purchase_units[0].payments.captures[0]` can still be `PENDING` (for example, an eCheck or manual compliance review) or `DECLINED`.

Check all four invariants before granting access:

1. Top-level `order.status === "COMPLETED"`
2. Nested `capture.status === "COMPLETED"`
3. Exact `capture.amount.currency_code === expectedCurrency` (e.g. `"USD"`)
4. Exact `capture.amount.value` matches the server-stored expected amount from step 1

Minimal TypeScript validation snippet:

```ts
export interface PaypalCapturePayload {
  status?: string;
  purchase_units?: Array<{
    payments?: {
      captures?: Array<{
        status?: string;
        amount?: { value?: string; currency_code?: string };
      }>;
    };
  }>;
}

export function isVerifiedUsdCapture(
  payload: PaypalCapturePayload,
  expectedUsd: string
): boolean {
  const capture = payload.purchase_units?.[0]?.payments?.captures?.[0];
  const paidNum = Number(capture?.amount?.value);
  const expectedNum = Number(expectedUsd);

  return (
    payload.status === 'COMPLETED' &&
    capture?.status === 'COMPLETED' &&
    capture?.amount?.currency_code === 'USD' &&
    Number.isFinite(expectedNum) &&
    Number.isFinite(paidNum) &&
    Math.abs(expectedNum - paidNum) < 0.01
  );
}
```

## 4. Handle Idempotent Retries Safely

Buyers double-click buttons, lose Wi-Fi mid-redirect, or refresh the thank-you page.

- Look up the order row by `paypal_order_id` before calling PayPal `/capture`.
- Reject unknown order IDs with HTTP 404 (never capture an order your server did not create).
- If your local DB row is already `COMPLETED`, short-circuit and return the existing fulfillment/download URL instead of calling `/capture` a second time (which PayPal rejects with `ORDER_ALREADY_CAPTURED`).

## 5. Persist an Audit Trail Without Leaking Secrets

- Store the raw PayPal capture JSON on your order row for both `COMPLETED` and `FAILED` states. If a buyer emails support or disputes a charge, you have the exact PayPal capture ID and payer metadata.
- Never write `PAYPAL_CLIENT_SECRET`, OAuth2 `access_token`, or `Authorization` headers to logs or database tables.

## 6. Lock Down Post-Payment Digital Delivery

- Generate download or license tokens with Web Crypto CSPRNG (`crypto.getRandomValues(new Uint8Array(24))` -> 48 hex chars).
- Compare user-provided tokens against stored tokens using a constant-time comparison (on Cloudflare Workers, SHA-256 hash both inputs with `crypto.subtle.digest` and XOR every byte).
- Serve paid downloads with `Cache-Control: private, no-store` so edge caches never store private assets.

## 7. Account for Cross-Border PayPal Testing Quirks

If you operate from a non-Stripe country (such as Vietnam, India, Indonesia, or the Philippines), note that PayPal blocks domestic wallet transfers between two accounts registered in the same country in several markets.

- Always test end-to-end flows in **PayPal Sandbox** using a separate US personal buyer test account.
- Keep **Debit or Credit Card** funding enabled in the PayPal JS SDK (`currency=USD&intent=capture`) so buyers who prefer card checkout or hit local wallet restrictions can still complete payment.

---

Want the complete, tested Cloudflare Workers + Hono + D1 + PayPal Business v2 codebase (including `schema.sql`, `wrangler.jsonc`, checkout UI, bearer-protected `/api/admin/stats`, and Vitest unit tests)?

- Full starter kit ($19 one-time): https://edgepay.feedmycode.com
- Check your live site's security headers and CSP before launch (free): https://shipcheck.feedmycode.com

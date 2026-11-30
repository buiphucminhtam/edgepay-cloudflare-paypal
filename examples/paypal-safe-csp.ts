/**
 * PayPal-safe Content-Security-Policy (CSP) and security headers for Cloudflare Workers.
 *
 * Why this exists:
 * A strict `default-src 'self'` CSP silently breaks PayPal JS SDK scripts, Smart Buttons,
 * inline Debit/Credit Card iframes, and checkout popups. This helper builds a tight CSP
 * that keeps clickjacking protection (`frame-ancestors 'none'`) and HSTS while allowing
 * PayPal Checkout v2 to load and render cleanly.
 *
 * Full Cloudflare Workers + D1 + PayPal Business v2 starter kit ($19):
 * https://edgepay.feedmycode.com
 *
 * Test your live CSP and security headers in 5 seconds (free):
 * https://shipcheck.feedmycode.com
 */

export interface PaypalCspOptions {
  /** Include sandbox.paypal.com origins for staging/dev environments. Defaults to true. */
  includeSandbox?: boolean;
  /** Allow Cloudflare Web Analytics beacons. Defaults to false. */
  includeCloudflareInsights?: boolean;
  /** Additional script-src origins (for example, analytics or Turnstile). */
  extraScriptSrc?: string[];
  /** Additional style-src origins (for example, https://fonts.googleapis.com). */
  extraStyleSrc?: string[];
  /** Additional font-src origins (for example, https://fonts.gstatic.com). */
  extraFontSrc?: string[];
  /** Additional connect-src origins (for example, an external API host). */
  extraConnectSrc?: string[];
}

export function buildPaypalSafeCsp(options: PaypalCspOptions = {}): string {
  const {
    includeSandbox = true,
    includeCloudflareInsights = false,
    extraScriptSrc = [],
    extraStyleSrc = [],
    extraFontSrc = [],
    extraConnectSrc = [],
  } = options;

  const paypalOrigins = includeSandbox
    ? ['https://www.paypal.com', 'https://www.sandbox.paypal.com', 'https://*.paypal.com']
    : ['https://www.paypal.com', 'https://*.paypal.com'];

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...paypalOrigins,
    'https://*.paypalobjects.com',
    ...(includeCloudflareInsights ? ['https://static.cloudflareinsights.com'] : []),
    ...extraScriptSrc,
  ];

  // PayPal Smart Buttons and guest card fields inject inline styles and load PayPal fonts.
  const styleSrc = [
    "'self'",
    "'unsafe-inline'",
    'https://*.paypal.com',
    'https://*.paypalobjects.com',
    ...extraStyleSrc,
  ];

  const fontSrc = ["'self'", 'https://*.paypalobjects.com', 'data:', ...extraFontSrc];

  const imgSrc = [
    "'self'",
    'https://www.paypalobjects.com',
    'https://*.paypalobjects.com',
    'https://*.paypal.com',
    'data:',
  ];

  // Include cardinalcommerce.com for 3-D Secure (3DS) guest Debit/Credit Card verification.
  const connectSrc = [
    "'self'",
    ...paypalOrigins,
    'https://*.paypalobjects.com',
    'https://*.cardinalcommerce.com',
    ...(includeCloudflareInsights ? ['https://cloudflareinsights.com'] : []),
    ...extraConnectSrc,
  ];

  // Required for Smart Buttons, expanded guest Debit/Credit Card fields, and 3DS challenges.
  const frameSrc = [...paypalOrigins, 'https://*.paypalobjects.com', 'https://*.cardinalcommerce.com'];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    `style-src ${styleSrc.join(' ')}`,
    `font-src ${fontSrc.join(' ')}`,
    `img-src ${imgSrc.join(' ')}`,
    `connect-src ${connectSrc.join(' ')}`,
    `frame-src ${frameSrc.join(' ')}`,
    `child-src ${frameSrc.join(' ')}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
  ].join('; ') + ';';
}

/**
 * Wrap any Cloudflare Workers Response with production security headers.
 * Only attaches the HTML Content-Security-Policy on text/html responses.
 */
export function withPaypalSecurityHeaders(
  response: Response,
  options: PaypalCspOptions = {}
): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const contentType = headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    headers.set('Content-Security-Policy', buildPaypalSafeCsp(options));
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Minimal Cloudflare Workers usage example:
 *
 * export default {
 *   async fetch(request: Request): Promise<Response> {
 *     const html = '<!doctype html><html><body><div id="paypal-buttons"></div></body></html>';
 *     const res = new Response(html, {
 *       headers: { 'content-type': 'text/html; charset=utf-8' },
 *     });
 *     return withPaypalSecurityHeaders(res, {
 *       includeSandbox: false,
 *       includeCloudflareInsights: true,
 *     });
 *   },
 * };
 */

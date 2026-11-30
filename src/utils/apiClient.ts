/**
 * Centralized Frontend API & Razorpay Test Mode Checkout Client.
 *
 * Reads `VITE_API_BASE_URL` at build time so a static Embarko frontend can
 * communicate directly with a deployed Render backend without localhost dependencies.
 */

const DEFAULT_PRODUCTION_API_URL = 'https://veridex-frb1.onrender.com';

const isLocalDevHost =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname);

const rawBaseUrl: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL) ||
  '';

export const API_BASE_URL: string = (
  rawBaseUrl.trim() || (isLocalDevHost ? '' : DEFAULT_PRODUCTION_API_URL)
).replace(/\/$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function formatCurrencySubunits(
  cents: number | null | undefined,
  _currency: string = 'INR'
): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) {
    return '—';
  }
  return `₹${(cents / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface RazorpayCheckoutConfig {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  notes?: Record<string, string>;
  prefill?: {
    name?: string;
    email?: string;
  };
}

export interface RazorpayCheckoutSuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/**
 * Dynamically ensures `https://checkout.razorpay.com/v1/checkout.js` is loaded,
 * opens the genuine Razorpay Test Mode Checkout modal, and resolves with the
 * cryptographic callback signature payload (`razorpay_order_id`, `razorpay_payment_id`,
 * `razorpay_signature`) for server-side verification.
 */
async function ensureRazorpayScriptLoaded(): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('Razorpay Checkout is only available in a browser environment.');
  }
  if (window.Razorpay) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      if (window.Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Razorpay Checkout SDK.')),
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay Checkout SDK.'));
    document.head.appendChild(script);
  });
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK loaded but window.Razorpay is unavailable.');
  }
}

export async function openRazorpayCheckout(
  config: RazorpayCheckoutConfig
): Promise<RazorpayCheckoutSuccess> {
  await ensureRazorpayScriptLoaded();

  return new Promise<RazorpayCheckoutSuccess>((resolve, reject) => {
    let settled = false;
    const RazorpayCtor = window.Razorpay!;
    const rzp = new RazorpayCtor({
      key: config.keyId,
      amount: config.amount,
      currency: config.currency,
      name: config.name,
      description: config.description,
      order_id: config.orderId,
      notes: config.notes ?? {},
      prefill: config.prefill ?? {},
      theme: { color: '#146C4E' },
      handler: (response: RazorpayCheckoutSuccess) => {
        if (settled) return;
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          reject(new Error('Razorpay Checkout was cancelled before payment authorization completed.'));
        },
      },
    });

    rzp.on('payment.failed', (failure) => {
      if (settled) return;
      settled = true;
      const reason =
        failure?.error?.description || 'Razorpay Test Mode payment authorization failed.';
      reject(new Error(reason));
    });

    rzp.open();
  });
}

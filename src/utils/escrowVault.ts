/**
 * Fixed Veridex Escrow Vault & UPI Deep-Link / UTR Validation Utilities.
 *
 * The Platform Escrow Vault UPI ID is permanent and non-editable across the app.
 * Clients and Developers remain dynamic per contract.
 */

export const VERIDEX_ESCROW_VAULT_UPI = 'veridex.sandbox@razorpay' as const;
export const VERIDEX_DEFAULT_COUNTERPARTY_UPI = 'developer.sandbox@razorpay' as const;
export const VERIDEX_ESCROW_VAULT_NAME = 'Veridex Test Mode Payment Hold' as const;
export const VERIDEX_ESCROW_VAULT_BANK = '00000000000000' as const;
export const VERIDEX_ESCROW_VAULT_IFSC = 'TEST0000001' as const;

export const UTR_REGEX = /^\d{12}$/;
export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/;

/**
 * Strips any non-digit characters and caps to 12 digits for controlled UTR inputs.
 */
export function normalizeUtrInput(raw: string): string {
  return String(raw || '')
    .replace(/\D/g, '')
    .slice(0, 12);
}

/**
 * Validates that a UTR / UPI Reference Number is strictly 12 numeric digits (^\d{12}$).
 * Returns null if valid, or a clear user-facing error message if invalid.
 */
export function validateUtrNumber(raw: string): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) {
    return 'Enter the 12-digit UPI UTR / Reference Number from your payment app.';
  }
  if (!UTR_REGEX.test(cleaned)) {
    return 'UTR must be exactly 12 numeric digits (e.g., 429810374512).';
  }
  return null;
}

/**
 * Validates a UPI VPA (e.g., name@okhdfcbank).
 */
export function isValidUpiVpa(raw: string): boolean {
  return UPI_ID_REGEX.test(String(raw || '').trim());
}

/**
 * Generates a valid 12-digit numeric UTR for Demo Mode / automated walkthroughs.
 */
export function generateSimulatedUtr(prefixDigit: '4' | '5' = '4'): string {
  const tsPart = String(Date.now()).slice(-7);
  const randPart = String(Math.floor(1000 + Math.random() * 9000));
  const candidate = `${prefixDigit}${tsPart}${randPart}`.slice(0, 12);
  return candidate.padEnd(12, '0');
}

/**
 * Formats an INR amount (in rupees, e.g., 1 or 5200 or 12.5) for UPI `am=` query param.
 */
export function formatUpiAmount(amountInr: number): string {
  const safe = Number.isFinite(amountInr) && amountInr > 0 ? amountInr : 1;
  return safe.toFixed(2);
}

/**
 * Builds a strict `upi://pay?...` deep link safe for GPay, PhonePe, Paytm, and BHIM QR scanners.
 */
export function buildUpiPaymentUri(params: {
  pa: string;
  pn: string;
  amountInr: number;
  tn: string;
}): string {
  const cleanPa = String(params.pa || '').trim();
  const safePa = isValidUpiVpa(cleanPa) ? cleanPa : VERIDEX_ESCROW_VAULT_UPI;
  const encodedPa = encodeURIComponent(safePa).replace(/%40/g, '@');
  const encodedPn = encodeURIComponent(String(params.pn || VERIDEX_ESCROW_VAULT_NAME).trim());
  const am = formatUpiAmount(params.amountInr);
  const encodedTn = encodeURIComponent(String(params.tn || 'VeridexEscrow').trim());

  return `upi://pay?pa=${encodedPa}&pn=${encodedPn}&am=${am}&cu=INR&tn=${encodedTn}`;
}

/**
 * Builds a Veridex Escrow Vault UPI URI with optional note and transaction reference.
 */
export function buildVeridexVaultUpiUri(params?: {
  amountInr?: string;
  transactionNote?: string;
  transactionRef?: string;
}): string {
  const amount = params?.amountInr ?? '1.00';
  const note = encodeURIComponent(
    params?.transactionNote ?? 'Veridex 29-Day Non-Custodial Escrow Hold'
  );
  const tr = encodeURIComponent(params?.transactionRef ?? 'VRDXHOLD01');
  const pn = encodeURIComponent(VERIDEX_ESCROW_VAULT_NAME);
  return `upi://pay?pa=${VERIDEX_ESCROW_VAULT_UPI}&pn=${pn}&am=${amount}&cu=INR&tn=${note}&tr=${tr}`;
}

/**
 * Step 1 — Client Freezes ₹ into the permanent, non-editable Veridex Escrow Vault.
 */
export function buildVaultHoldUpiUri(amountInr: number): string {
  return buildUpiPaymentUri({
    pa: VERIDEX_ESCROW_VAULT_UPI,
    pn: VERIDEX_ESCROW_VAULT_NAME,
    amountInr,
    tn: 'VeridexEscrowHold',
  });
}

/**
 * Step 3 — Client-Controlled Release from Veridex Vault to the Developer's registered UPI.
 */
export function buildDeveloperReleaseUpiUri(
  developerUpiId: string,
  developerName: string,
  amountInr: number
): string {
  const safeDevUpi = isValidUpiVpa(developerUpiId)
    ? developerUpiId.trim()
    : VERIDEX_ESCROW_VAULT_UPI;
  const safeDevName = developerName.trim() || 'Veridex Developer';

  return buildUpiPaymentUri({
    pa: safeDevUpi,
    pn: safeDevName,
    amountInr,
    tn: 'VeridexEscrowRelease',
  });
}

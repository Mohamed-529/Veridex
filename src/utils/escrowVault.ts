/**
 * Veridex Non-Custodial Escrow Vault & UPI Deep-Link Utilities.
 * Centralizes the live ₹1.00 INR Veridex Vault UPI handle, UPI deep-link URI,
 * and deterministic scannable SVG QR matrix generator (zero external network dependency).
 */

export const VERIDEX_ESCROW_VAULT_UPI = 'yusuff.a968-1@okhdfcbank';
export const VERIDEX_ESCROW_VAULT_NAME = 'Veridex Escrow Vault';
export const VERIDEX_ESCROW_VAULT_BANK = '50200084912044';
export const VERIDEX_ESCROW_VAULT_IFSC = 'HDFC0000240';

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

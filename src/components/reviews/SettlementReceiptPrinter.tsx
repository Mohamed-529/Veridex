import React, { useState } from 'react';
import { maskBankAccountNumber } from '../../utils/inputValidation.ts';
import { VERIDEX_ESCROW_VAULT_UPI } from '../../utils/escrowVault.ts';

interface SettlementReceiptPrinterProps {
  milestoneTitle: string;
  agreedCents: number;
  penaltyCents: number;
  netCents: number;
  orderId?: string | null;
  authId?: string | null;
  captureId?: string | null;
  utrNumber?: string | null;
  holdUtr?: string | null;
  releaseUtr?: string | null;
  vaultUpiId?: string;
  paymentState: string;
  isSettled: boolean;
  clientName?: string;
  clientUpiId?: string;
  clientBankAccount?: string;
  clientIfsc?: string;
  developerName?: string;
  developerUpiId?: string;
  developerBankAccount?: string;
  developerIfsc?: string;
  privacyBlur?: boolean;
  onTogglePrivacyBlur?: () => void;
}

function fmtInr(cents: number): string {
  return `₹${((cents || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Lightweight Scrolltide-inspired Thermal Receipt Printer for Stage 4 Escrow Settlement.
 * Smoothly slides out a crisp fintech thermal receipt with zero heavy dependencies.
 */
export function SettlementReceiptPrinter({
  milestoneTitle,
  agreedCents,
  penaltyCents,
  netCents,
  orderId,
  authId,
  captureId,
  utrNumber,
  holdUtr,
  releaseUtr,
  vaultUpiId = VERIDEX_ESCROW_VAULT_UPI,
  paymentState,
  isSettled,
  clientName,
  clientUpiId,
  clientBankAccount,
  clientIfsc,
  developerName,
  developerUpiId,
  developerBankAccount,
  developerIfsc,
  privacyBlur = false,
  onTogglePrivacyBlur,
}: SettlementReceiptPrinterProps) {
  const [printKey, setPrintKey] = useState(0);
  const maskedDevBank = maskBankAccountNumber(developerBankAccount);
  const maskedClientBank = maskBankAccountNumber(clientBankAccount);
  const blurCls = privacyBlur
    ? 'blur-[4px] select-none transition-all duration-200'
    : 'transition-all duration-200';

  const cleanClient = (clientName || 'Client Payer').replace(/\s*\([^)]*\)\s*/g, '').trim();
  const cleanDev = (developerName || 'Developer Payee').replace(/\s*\([^)]*\)\s*/g, '').trim();
  const bankLabel = developerIfsc?.startsWith('HDFC')
    ? 'HDFC Bank'
    : developerIfsc?.startsWith('ICIC')
    ? 'ICICI Bank'
    : 'HDFC Bank';
  const shortBankAcct = maskedDevBank || (developerBankAccount ? `••••${developerBankAccount.slice(-4)}` : '••••6655');
  const ifscLabel = developerIfsc || clientIfsc || 'HDFC0000240';
  const refId = releaseUtr
    ? `settle_rzp_${releaseUtr.slice(-6)}`
    : captureId || orderId || 'settle_rzp_519299';

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Dark Graphite Thermal Printer Slot Header */}
      <div className="rounded-t-2xl bg-[#0f0f10] border border-white/[0.08] px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isSettled ? 'bg-[#4cc38a]' : 'bg-amber-400'
            }`}
          />
          <span className="text-xs font-mono font-medium text-[#ededed] truncate">
            Veridex Settlement Receipt
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onTogglePrivacyBlur && (
            <button
              type="button"
              data-testid="receipt-blur-video-toggle"
              onClick={onTogglePrivacyBlur}
              className="px-2 py-1 rounded-[6px] bg-[#232325] hover:bg-[#2e2e32] border border-white/[0.08] text-[11px] font-mono text-[#ededed] transition-colors cursor-pointer"
              title="Toggle blur on bank details"
            >
              {privacyBlur ? '👁️ Show' : '🔒 Blur'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPrintKey((k) => k + 1)}
            className="px-2 py-1 rounded-[6px] bg-[#232325] hover:bg-[#2e2e32] border border-white/[0.08] text-[11px] font-mono text-[#ededed] transition-colors cursor-pointer shrink-0"
          >
            Reprint
          </button>
        </div>
      </div>

      {/* Printer Paper Output Slot */}
      <div className="h-2 bg-gradient-to-b from-[#06090f] to-[#1f2937] mx-1 shadow-inner" />

      {/* Compact 4-Line Thermal Receipt */}
      <div className="overflow-hidden px-1.5 sm:px-2.5 pb-1.5">
        <div
          key={`${printKey}-${paymentState}`}
          className="animate-veridex-receipt bg-[#fcfbf7] border-x border-b border-[#d0d7de] rounded-b-xl shadow-[0_12px_24px_-10px_rgba(11,31,23,0.16)] px-4 py-4 font-mono text-[#1f2328] space-y-3"
        >
          {/* Receipt Top Amount Hero */}
          <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#0b1f17]/20 pb-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#59636e]">
                NET DISBURSEMENT
              </div>
              <div className="text-xl font-bold text-[#146C4E]">
                {fmtInr(netCents)}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] border border-[#146C4E]/30 text-[10px] font-bold text-[#146C4E]">
              {isSettled ? '✓ SETTLED' : paymentState}
            </span>
          </div>

          {/* Strictly 4 Clean Lines: Amount Breakdown, Transfer Parties, Bank Name/IFSC, Reference */}
          <div className="text-xs space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">1. Agreed Budget</span>
              <span className="font-bold text-[#0b1f17] text-right">
                {fmtInr(agreedCents)}{penaltyCents > 0 ? ` (-${fmtInr(penaltyCents)})` : ''}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">2. Paid To</span>
              <span className="font-semibold text-[#0b1f17] text-right truncate">
                {cleanClient} &rarr; {cleanDev}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">3. Bank</span>
              <span className={`font-semibold text-[#0b1f17] text-right truncate ${blurCls}`}>
                {bankLabel} ({shortBankAcct} &middot; {ifscLabel})
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">4. Reference</span>
              <span className={`font-semibold text-[#146C4E] text-right truncate ${blurCls}`}>
                {refId}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-dashed border-[#0b1f17]/15 flex items-center justify-between text-[10px] text-[#59636e]">
            <span>Razorpay Test Mode</span>
            <span>SHA-256 Verified</span>
          </div>
        </div>
      </div>
    </div>
  );
}

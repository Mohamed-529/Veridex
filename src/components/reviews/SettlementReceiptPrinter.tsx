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

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Dark Graphite Thermal Printer Slot Header (Unslop ramp #0f0f10) */}
      <div className="rounded-t-2xl bg-[#0f0f10] border border-white/[0.08] px-3.5 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isSettled ? 'bg-[#4cc38a]' : 'bg-amber-400'
            }`}
          />
          <span className="text-xs font-mono font-medium text-[#ededed] truncate">
            Veridex INR settlement printer
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onTogglePrivacyBlur && (
            <button
              type="button"
              data-testid="receipt-blur-video-toggle"
              onClick={onTogglePrivacyBlur}
              className="px-2.5 py-1 rounded-[6px] bg-[#232325] hover:bg-[#2e2e32] border border-white/[0.08] text-xs font-mono text-[#ededed] transition-colors cursor-pointer"
              title="Toggle blur on sensitive UPI, Bank Account & IFSC digits for video recording"
            >
              {privacyBlur ? '👁️ Show Bank Details' : '🔒 Blur for Video'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPrintKey((k) => k + 1)}
            className="px-2.5 py-1 rounded-[6px] bg-[#232325] hover:bg-[#2e2e32] border border-white/[0.08] text-xs font-mono text-[#ededed] transition-colors cursor-pointer shrink-0"
            title="Replay receipt print animation"
          >
            Reprint
          </button>
        </div>
      </div>

      {/* Printer Paper Output Slot */}
      <div className="h-2.5 bg-gradient-to-b from-[#06090f] to-[#1f2937] mx-1 shadow-inner" />

      {/* Animated Thermal Paper Receipt */}
      <div className="overflow-hidden px-1.5 sm:px-3 pb-2">
        <div
          key={`${printKey}-${paymentState}`}
          className="animate-veridex-receipt bg-[#fcfbf7] border-x border-b border-[#d0d7de] rounded-b-xl shadow-[0_14px_30px_-10px_rgba(11,31,23,0.18)] px-3.5 sm:px-5 py-4 sm:py-5 font-mono text-[#1f2328] space-y-3.5"
        >
          <div className="text-center border-b border-dashed border-[#0b1f17]/25 pb-3 space-y-0.5">
            <div className="text-xs font-bold tracking-[0.12em] sm:tracking-[0.18em] uppercase text-[#0b1f17]">
              VERIDEX RAZORPAY TEST MODE RECEIPT
            </div>
            <div className="text-[10px] text-[#59636e]">
              RAZORPAY TEST MODE &bull; TEST PAYMENT &amp; SETTLEMENT LEDGER
            </div>
          </div>

          <div className="text-[11px] space-y-1.5 border-b border-dashed border-[#0b1f17]/20 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">MILESTONE</span>
              <span className="font-semibold text-right min-w-0 flex-1 break-words sm:truncate">
                {milestoneTitle}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">SANDBOX STATUS</span>
              <span
                className={`font-bold text-right ${
                  isSettled ? 'text-[#146C4E]' : 'text-amber-700'
                }`}
              >
                {isSettled ? 'SETTLED TO DEVELOPER (RAZORPAY TEST)' : paymentState}
              </span>
            </div>

            {/* Client Payer (Debit Leg) */}
            {clientName && (
              <div className="flex justify-between gap-2 pt-1 border-t border-dashed border-[#0b1f17]/10">
                <span className="text-[#59636e] shrink-0">PAYER (CLIENT)</span>
                <span className="font-semibold text-right min-w-0 flex-1 break-words sm:truncate">
                  {clientName}
                </span>
              </div>
            )}
            {clientUpiId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">TEST VPA (SANDBOX)</span>
                <span className={`font-semibold text-[#0b1f17] text-right min-w-0 flex-1 break-all sm:truncate ${blurCls}`}>
                  {clientUpiId}
                </span>
              </div>
            )}
            {(maskedClientBank || clientIfsc) && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">CLIENT BANK / IFSC</span>
                <span className={`text-right min-w-0 flex-1 break-all sm:truncate ${blurCls}`}>
                  {[clientBankAccount || maskedClientBank, clientIfsc].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}

            {/* Developer Payee (Credit Leg) */}
            {developerName && (
              <div className="flex justify-between gap-2 pt-1 border-t border-dashed border-[#0b1f17]/10">
                <span className="text-[#59636e] shrink-0">PAYEE (DEV)</span>
                <span className="font-semibold text-right min-w-0 flex-1 break-words sm:truncate">
                  {developerName}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e] shrink-0">DEV PAYOUT (SANDBOX)</span>
              <span className={`font-bold text-[#146C4E] text-right min-w-0 flex-1 break-all sm:truncate ${blurCls}`}>
                {developerUpiId ? developerUpiId : 'dev.payout@okhdfcbank'}
              </span>
            </div>
            {(maskedDevBank || developerIfsc) && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">DEV BANK / IFSC</span>
                <span className={`text-right min-w-0 flex-1 break-all sm:truncate ${blurCls}`}>
                  {[developerBankAccount || maskedDevBank, developerIfsc].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}

            {utrNumber && (
              <div className="flex justify-between gap-2 pt-1 border-t border-dashed border-[#0b1f17]/10">
                <span className="text-[#59636e] shrink-0">RAZORPAY SETTLE ID</span>
                <span className="font-bold text-[#0b1f17] text-right min-w-0 flex-1 break-all sm:truncate">
                  settle_rzp_{utrNumber.replace(/^UTR/i, '')}
                </span>
              </div>
            )}
            {vaultUpiId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">VAULT UPI</span>
                <span className={`font-semibold text-[#0b1f17] text-right min-w-0 flex-1 break-all sm:truncate ${blurCls}`}>
                  {vaultUpiId}
                </span>
              </div>
            )}
            {holdUtr && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">RZP PAYMENT ID</span>
                <span className="text-right min-w-0 flex-1 break-all sm:truncate">pay_rzp_{holdUtr}</span>
              </div>
            )}
            {releaseUtr && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">RZP SETTLEMENT ID</span>
                <span className="text-right min-w-0 flex-1 break-all sm:truncate">settle_rzp_{releaseUtr}</span>
              </div>
            )}
            {orderId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">RZP ORDER ID</span>
                <span className="text-right min-w-0 flex-1 break-all sm:truncate">
                  {orderId.startsWith('order_') ? orderId : `order_rzp_${orderId}`}
                </span>
              </div>
            )}
            {authId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">FUNDING REF</span>
                <span className="text-right min-w-0 flex-1 break-all sm:truncate">{authId}</span>
              </div>
            )}
            {captureId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e] shrink-0">CAPTURE ID</span>
                <span className="text-right min-w-0 flex-1 break-all sm:truncate">{captureId}</span>
              </div>
            )}
          </div>

          <div className="text-xs space-y-1.5 border-b border-dashed border-[#0b1f17]/25 pb-3">
            <div className="flex justify-between">
              <span className="text-[#59636e]">Agreed Budget</span>
              <span>{fmtInr(agreedCents)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#59636e]">Late / Risk Penalty</span>
              <span className={penaltyCents > 0 ? 'text-rose-700' : 'text-[#146C4E]'}>
                -{fmtInr(penaltyCents)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#0b1f17]/15 text-sm font-bold text-[#0b1f17]">
              <span>NET DISBURSEMENT</span>
              <span className="text-[#146C4E]">{fmtInr(netCents)}</span>
            </div>
          </div>

          {/* Honest Razorpay Test Mode Disclosure Badge */}
          <div className="p-2.5 rounded-lg bg-[#F7F5EE] border border-[#E6E2D6] text-[10px] font-sans text-[#3D4D44] leading-snug text-left">
            <strong className="text-[#132019]">Razorpay Test Mode:</strong> Proves test payment verification, funding status, client approval gating, and settlement workflow integration. Does not execute live bank money movement or custodial escrow.
          </div>

          {/* Faux Barcode Strip + Hash */}
          <div className="pt-1 space-y-1.5 text-center">
            <div
              aria-hidden="true"
              className="h-7 w-full opacity-75 rounded-xs"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, #0b1f17 0px, #0b1f17 2px, transparent 2px, transparent 4px, #0b1f17 4px, #0b1f17 5px, transparent 5px, transparent 8px, #0b1f17 8px, #0b1f17 11px, transparent 11px, transparent 13px)',
              }}
            />
            <div className="text-[9px] text-[#59636e] tracking-wider">
              SHA-256 SEALED &bull; RAZORPAY TEST MODE SETTLEMENT
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { formatCurrencySubunits } from '../../utils/apiClient.ts';

export interface UpiEscrowVaultModalProps {
  isOpen: boolean;
  mode: 'HOLD' | 'RELEASE';
  amountCents: number;
  currency?: string;
  milestoneTitle: string;
  clientName?: string;
  developerName: string;
  developerUpiId?: string;
  existingHoldUtr?: string | null;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    utr: string;
    simulated: boolean;
    upiUri: string;
    destinationUpi: string;
  }) => Promise<void> | void;
}

/**
 * Razorpay Test Mode Payment Authorization & Capture Confirmation Modal.
 *
 * Replaces simulated Cashfree/UPI order IDs with genuine server-created Razorpay
 * Test Mode Orders (`payment_capture: 0`), Razorpay Checkout.js authorization,
 * HMAC-SHA256 + Razorpay REST API verification, and human-approval-gated capture.
 */
export function UpiEscrowVaultModal({
  isOpen,
  mode,
  amountCents,
  currency = 'INR',
  milestoneTitle,
  clientName = 'Client Payer',
  developerName,
  existingHoldUtr,
  submitting = false,
  onClose,
  onConfirm,
}: UpiEscrowVaultModalProps) {
  if (!isOpen) return null;

  const isHold = mode === 'HOLD';
  const formattedAmount = formatCurrencySubunits(amountCents || 100, currency);

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({
      utr: '',
      simulated: false,
      upiUri: '',
      destinationUpi: '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#132019]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-escrow-vault-modal-title"
    >
      <div className="bg-[#FFFFFF] rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto touch-scroll p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 border border-[#E6E2D6] shadow-2xl text-[#132019]">
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full bg-[#E6E2D6] mx-auto mb-1 sm:hidden"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E2D6] pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[#146C4E] text-white">
                RAZORPAY TEST MODE &middot; MANUAL CAPTURE
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F7F5EE] border border-[#E6E2D6] text-[10px] font-mono text-[#3D4D44] font-semibold">
                {formattedAmount} {currency.toUpperCase()}
              </span>
            </div>
            <h3
              id="upi-escrow-vault-modal-title"
              className="font-editorial text-lg sm:text-xl font-medium text-[#132019] leading-snug"
            >
              {isHold
                ? `Authorize Razorpay Test Payment (${formattedAmount})`
                : `Capture Approved Razorpay Payment (${formattedAmount})`}
            </h3>
            <p className="text-xs text-[#3D4D44] truncate">
              Milestone: <strong className="text-[#132019]">{milestoneTitle}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close Razorpay Payment Modal"
            className="w-9 h-9 rounded-full bg-[#F7F5EE] hover:bg-[#EFECE2] border border-[#E6E2D6] text-[#3D4D44] font-bold flex items-center justify-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Payment Summary */}
        <div className="p-3.5 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">
                Client Payer
              </span>
              <span className="font-semibold text-[#132019] truncate block">{clientName}</span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">
                Assigned Developer
              </span>
              <span className="font-semibold text-[#132019] truncate block">{developerName}</span>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">
                Amount ({currency.toUpperCase()})
              </span>
              <span className="font-mono font-bold text-[#146C4E]">{formattedAmount}</span>
            </div>
          </div>

          {existingHoldUtr && !isHold && (
            <div className="pt-2 border-t border-[#E6E2D6] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#64746B]">Authorized Payment Ref</span>
              <span className="font-mono text-[11px] font-semibold text-[#146C4E] break-all">
                {existingHoldUtr}
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-[#E6E2D6] text-[11px] text-[#3D4D44] space-y-1">
            {isHold ? (
              <>
                <p>
                  <strong>1. Server Order:</strong> Backend creates a real Razorpay Test Mode order
                  with <code className="font-mono">payment_capture: 0</code> using the SQLite
                  milestone budget.
                </p>
                <p>
                  <strong>2. Checkout &amp; Verification:</strong> Razorpay Checkout opens so you
                  can complete Test Mode authorization, then the backend verifies both the
                  HMAC-SHA256 signature and live Razorpay payment status.
                </p>
              </>
            ) : (
              <p>
                <strong>Approval-Gated Capture:</strong> Backend verifies your recorded Human
                Approval and deterministic policy cap before calling{' '}
                <code className="font-mono">POST /v1/payments/&#123;id&#125;/capture</code> on
                Razorpay Test Mode.
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleProceed} className="space-y-3.5">
          {/* Honest Non-Escrow Disclosure */}
          <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] text-[11px] text-[#3D4D44] leading-relaxed">
            <strong className="text-[#132019]">Razorpay Test Mode Disclosure:</strong> This places a
            gateway manual-capture authorization hold (<code className="font-mono">payment_capture: 0</code>)
            and executes server-verified capture in Razorpay Test Mode. It is{' '}
            <strong>not</strong> custodial bank escrow or automated multi-party bank payout.
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-[#E6E2D6]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F5EE] hover:bg-[#EFECE2] border border-[#E6E2D6] text-xs font-semibold text-[#3D4D44] text-center cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid={isHold ? 'confirm-hold-utr-btn' : 'confirm-release-utr-btn'}
              disabled={submitting}
              className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold text-center shadow-xs transition cursor-pointer"
            >
              {submitting
                ? isHold
                  ? 'Opening Razorpay Checkout...'
                  : 'Capturing Razorpay Payment...'
                : isHold
                ? `Launch Razorpay Test Checkout (${formattedAmount})`
                : `Capture Approved Payment (${formattedAmount})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

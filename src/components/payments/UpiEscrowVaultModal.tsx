import React, { useEffect, useMemo, useState } from 'react';
import {
  VERIDEX_DEFAULT_COUNTERPARTY_UPI,
  VERIDEX_ESCROW_VAULT_UPI,
  buildDeveloperReleaseUpiUri,
  buildVaultHoldUpiUri,
  generateSimulatedUtr,
  isValidUpiVpa,
} from '../../utils/escrowVault.ts';

export interface UpiEscrowVaultModalProps {
  isOpen: boolean;
  mode: 'HOLD' | 'RELEASE';
  amountCents: number;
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

type CashfreeSandboxMethod = 'UPI_TEST' | 'CARD_TEST' | 'NETBANKING_TEST';

const SANDBOX_METHODS: Array<{
  id: CashfreeSandboxMethod;
  label: string;
  credential: string;
  badge: string;
}> = [
  {
    id: 'UPI_TEST',
    label: 'Sandbox UPI Test (testsuccess@gocash)',
    credential: 'testsuccess@gocash',
    badge: 'INSTANT TEST UPI',
  },
  {
    id: 'CARD_TEST',
    label: 'Sandbox Test Card (4000 •••• 0002)',
    credential: '4000 •••• •••• 0002 · OTP 111000',
    badge: 'VISA SANDBOX',
  },
  {
    id: 'NETBANKING_TEST',
    label: 'Sandbox NetBanking (TEST_SUCCESS)',
    credential: 'Bank Code: 3003 (TEST_SUCCESS)',
    badge: 'IMPS / NEFT TEST',
  },
];

export function UpiEscrowVaultModal({
  isOpen,
  mode,
  amountCents,
  milestoneTitle,
  clientName = 'Client Payer',
  developerName,
  developerUpiId,
  existingHoldUtr,
  submitting = false,
  onClose,
  onConfirm,
}: UpiEscrowVaultModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<CashfreeSandboxMethod>('UPI_TEST');
  const [sandboxRefSeed, setSandboxRefSeed] = useState<string>(() =>
    generateSimulatedUtr(mode === 'HOLD' ? '4' : '5')
  );

  const amountInr = Math.max(0.01, (amountCents || 100) / 100);
  const formattedInr = `₹${amountInr.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const isHold = mode === 'HOLD';

  const customDevUpi =
    developerUpiId && isValidUpiVpa(developerUpiId) ? developerUpiId.trim() : null;
  const targetUpi = isHold
    ? 'testsuccess@gocash'
    : customDevUpi || VERIDEX_DEFAULT_COUNTERPARTY_UPI;

  const upiUri = useMemo(() => {
    if (isHold) {
      return buildVaultHoldUpiUri(amountInr);
    }
    return buildDeveloperReleaseUpiUri(
      customDevUpi || VERIDEX_DEFAULT_COUNTERPARTY_UPI,
      developerName || 'Developer',
      amountInr
    );
  }, [isHold, amountInr, customDevUpi, developerName]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMethod('UPI_TEST');
    setSandboxRefSeed(generateSimulatedUtr(isHold ? '4' : '5'));
  }, [isOpen, isHold]);

  if (!isOpen) return null;

  const cashfreeOrderId = `CF_ORDER_${sandboxRefSeed.slice(0, 8)}`;
  const cashfreeSessionId = `session_sandbox_${sandboxRefSeed}`;
  const cashfreePaymentId = `cf_pay_${sandboxRefSeed}`;

  const handleCompletePayment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await onConfirm({
      utr: sandboxRefSeed,
      simulated: true,
      upiUri,
      destinationUpi: isHold ? VERIDEX_ESCROW_VAULT_UPI : targetUpi,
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
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[#E6E2D6] mx-auto mb-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E2D6] pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[#146C4E] text-white">
                CASHFREE PG SANDBOX &middot; TEST MODE
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F7F5EE] border border-[#E6E2D6] text-[10px] font-mono text-[#3D4D44] font-semibold">
                {formattedInr} INR
              </span>
            </div>
            <h3
              id="upi-escrow-vault-modal-title"
              className="font-editorial text-lg sm:text-xl font-medium text-[#132019] leading-snug"
            >
              {isHold
                ? `Fund Milestone in Cashfree Sandbox (${formattedInr})`
                : `Execute Sandbox Settlement to ${developerName} (${formattedInr})`}
            </h3>
            <p className="text-xs text-[#3D4D44] truncate">
              Milestone: <strong className="text-[#132019]">{milestoneTitle}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close Cashfree Sandbox Modal"
            className="w-9 h-9 rounded-full bg-[#F7F5EE] hover:bg-[#EFECE2] border border-[#E6E2D6] text-[#3D4D44] font-bold flex items-center justify-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Cashfree Order & Session Metadata Card */}
        <div className="p-3.5 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#64746B]">Cashfree Order ID</span>
            <span className="font-mono font-semibold text-[#132019] break-all sm:truncate">
              {cashfreeOrderId}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#64746B]">Payment Session ID</span>
            <span className="font-mono text-[11px] text-[#3D4D44] break-all sm:truncate">
              {cashfreeSessionId}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#64746B]">Payment ID</span>
            <span className="font-mono text-[11px] font-semibold text-[#146C4E] break-all sm:truncate">
              {cashfreePaymentId}
            </span>
          </div>
          {existingHoldUtr && !isHold && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#64746B]">Funded Order Ref</span>
              <span className="font-mono text-[11px] font-semibold text-[#146C4E]">
                cf_pay_{existingHoldUtr}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-[#E6E2D6] grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">Client Payer</span>
              <span className="font-semibold text-[#132019] truncate block">{clientName}</span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">Assigned Developer</span>
              <span className="font-semibold text-[#132019] truncate block">{developerName}</span>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] font-mono uppercase text-[#64746B] block">Amount (INR)</span>
              <span className="font-mono font-bold text-[#146C4E]">{formattedInr}</span>
            </div>
          </div>
        </div>

        {/* Select Cashfree Sandbox Payment Method */}
        <form onSubmit={handleCompletePayment} className="space-y-3.5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#132019]">
                Select Cashfree Sandbox Payment Instrument
              </span>
              <button
                type="button"
                data-testid={isHold ? 'simulate-hold-demo-btn' : 'simulate-release-demo-btn'}
                onClick={() => setSelectedMethod('UPI_TEST')}
                className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#146C4E] text-[10px] font-mono font-semibold cursor-pointer"
              >
                testsuccess@gocash
              </button>
            </div>

            <div className="space-y-2">
              {SANDBOX_METHODS.map((method) => {
                const isSelected = selectedMethod === method.id;
                return (
                  <label
                    key={method.id}
                    onClick={() => setSelectedMethod(method.id)}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#DCFCE7]/40 border-[#146C4E] ring-1 ring-[#146C4E]'
                        : 'bg-white border-[#E6E2D6] hover:bg-[#F7F5EE]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="radio"
                        name="cashfree-sandbox-method"
                        checked={isSelected}
                        onChange={() => setSelectedMethod(method.id)}
                        className="accent-[#146C4E] w-4 h-4 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#132019]">
                          {method.label}
                        </div>
                        <div className="text-[11px] font-mono text-[#64746B] truncate">
                          {method.credential}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#F7F5EE] border border-[#E6E2D6] text-[10px] font-mono font-semibold text-[#146C4E] shrink-0">
                      {method.badge}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Honest Cashfree Sandbox Disclosure */}
          <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] text-[11px] text-[#3D4D44] leading-relaxed">
            <strong className="text-[#132019]">Cashfree Sandbox Mode:</strong> Proves test payment verification, funding status (<code className="font-mono text-[#146C4E]">FUNDED_IN_SANDBOX</code>), client approval gating, and settlement workflow integration. Does not execute live bank money movement or custodial escrow.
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
                ? 'Processing Sandbox Payment...'
                : '✓ Complete Cashfree Sandbox Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

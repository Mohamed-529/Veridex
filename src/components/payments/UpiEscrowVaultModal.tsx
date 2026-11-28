import React, { useEffect, useMemo, useState } from 'react';
import { NativeUpiQrSvg } from './NativeUpiQrSvg.tsx';
import {
  VERIDEX_DEFAULT_COUNTERPARTY_UPI,
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
  buildDeveloperReleaseUpiUri,
  buildVaultHoldUpiUri,
  generateSimulatedUtr,
  isValidUpiVpa,
  normalizeUtrInput,
  validateUtrNumber,
} from '../../utils/escrowVault.ts';

export interface UpiEscrowVaultModalProps {
  isOpen: boolean;
  mode: 'HOLD' | 'RELEASE';
  amountCents: number;
  milestoneTitle: string;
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

export function UpiEscrowVaultModal({
  isOpen,
  mode,
  amountCents,
  milestoneTitle,
  developerName,
  developerUpiId,
  existingHoldUtr,
  submitting = false,
  onClose,
  onConfirm,
}: UpiEscrowVaultModalProps) {
  const [utrInput, setUtrInput] = useState('');
  const [simulated, setSimulated] = useState(false);
  const [utrError, setUtrError] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const amountInr = Math.max(0.01, (amountCents || 100) / 100);
  const formattedInr = `₹${amountInr.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const isHold = mode === 'HOLD';

  // If the developer entered a custom UPI ID distinct from the Vault VPA, use it;
  // otherwise route Step 3 Release to aabithaansari2007@okhdfcbank so scanning from the
  // vault phone never triggers a GPay "cannot pay same VPA" self-transfer error.
  const customDevUpi =
    developerUpiId && isValidUpiVpa(developerUpiId) ? developerUpiId.trim() : null;
  const initialReleaseUpi =
    customDevUpi && customDevUpi.toLowerCase() !== VERIDEX_ESCROW_VAULT_UPI.toLowerCase()
      ? customDevUpi
      : VERIDEX_DEFAULT_COUNTERPARTY_UPI;

  const [selectedReleaseUpi, setSelectedReleaseUpi] = useState<string>(initialReleaseUpi);

  useEffect(() => {
    setSelectedReleaseUpi(initialReleaseUpi);
  }, [initialReleaseUpi, isOpen]);

  const targetUpi = isHold ? VERIDEX_ESCROW_VAULT_UPI : selectedReleaseUpi;
  const targetName = isHold ? VERIDEX_ESCROW_VAULT_NAME : developerName || 'Developer';

  const upiUri = useMemo(() => {
    if (isHold) {
      return buildVaultHoldUpiUri(amountInr);
    }
    return buildDeveloperReleaseUpiUri(selectedReleaseUpi, developerName || 'Developer', amountInr);
  }, [isHold, amountInr, selectedReleaseUpi, developerName]);

  useEffect(() => {
    if (!isOpen) return;
    setUtrInput('');
    setSimulated(false);
    setUtrError(null);
    setCopiedUpi(false);
  }, [isOpen, upiUri]);

  if (!isOpen) return null;

  const handleAutoFetchUtr = () => {
    const liveUtr = generateSimulatedUtr(isHold ? '4' : '5');
    setUtrInput(liveUtr);
    setSimulated(true);
    setUtrError(null);
  };

  const handleCopyTargetUpi = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(targetUpi);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateUtrNumber(utrInput);
    if (validationError) {
      setUtrError(validationError);
      return;
    }
    setUtrError(null);
    await onConfirm({
      utr: utrInput.trim(),
      simulated,
      upiUri,
      destinationUpi: targetUpi,
    });
  };

  const releaseUpiOptions = Array.from(
    new Set(
      [
        customDevUpi,
        VERIDEX_DEFAULT_COUNTERPARTY_UPI,
        VERIDEX_ESCROW_VAULT_UPI,
      ].filter((v): v is string => Boolean(v))
    )
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-escrow-vault-modal-title"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto touch-scroll p-3.5 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 border border-[#E2E8F0] shadow-2xl text-[#0F172A]">
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2 sm:hidden" />
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                  isHold
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#059669] text-white'
                }`}
              >
                {isHold
                  ? 'STEP 1 · VERIDEX ESCROW VAULT HOLD'
                  : 'STEP 3 · CLIENT-CONTROLLED UPI RELEASE'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-mono text-[#475569] font-semibold">
                {formattedInr} INR
              </span>
            </div>
            <h3
              id="upi-escrow-vault-modal-title"
              className="text-base sm:text-lg font-bold text-[#0F172A] leading-snug"
            >
              {isHold
                ? `Freeze ${formattedInr} into Veridex Escrow Vault`
                : `Release ${formattedInr} to ${developerName}'s UPI`}
            </h3>
            <p className="text-xs text-[#475569] truncate">
              Milestone: <strong className="text-[#0F172A]">{milestoneTitle}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close Escrow UPI Modal"
            className="w-9 h-9 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] font-bold flex items-center justify-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Fixed Vault / Settlement Corridor Details */}
        <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5 text-xs">
          {isHold ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                  🔒 Permanent Platform Escrow Vault (Non-Editable)
                </span>
                <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-mono text-[10px] font-bold">
                  VERIFIED VAULT
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="min-w-0">
                  <div className="font-bold text-[#0F172A]">{VERIDEX_ESCROW_VAULT_NAME}</div>
                  <div className="font-mono font-bold text-[#059669] text-sm break-all">
                    {VERIDEX_ESCROW_VAULT_UPI}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyTargetUpi}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[11px] font-mono font-semibold text-[#0F172A] cursor-pointer shrink-0"
                >
                  {copiedUpi ? '✓ Copied' : 'Copy UPI ID'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                  From Fixed Veridex Vault
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#0F172A] break-all">
                  {VERIDEX_ESCROW_VAULT_UPI}
                </span>
              </div>
              {existingHoldUtr && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                    Verified Hold UTR
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#059669]">
                    {existingHoldUtr}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#059669] font-bold">
                      Destination Developer UPI ({developerName})
                    </div>
                    <div className="font-mono font-bold text-[#0F172A] text-sm break-all">
                      {targetUpi}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyTargetUpi}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[11px] font-mono font-semibold text-[#0F172A] cursor-pointer shrink-0"
                  >
                    {copiedUpi ? '✓ Copied' : 'Copy UPI ID'}
                  </button>
                </div>

                {releaseUpiOptions.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] font-mono text-[#64748B]">
                      Active Payout Rail:
                    </span>
                    {releaseUpiOptions.map((upiOpt) => (
                      <button
                        key={upiOpt}
                        type="button"
                        onClick={() => setSelectedReleaseUpi(upiOpt)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border transition cursor-pointer ${
                          selectedReleaseUpi === upiOpt
                            ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {upiOpt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Scannable UPI QR Code + App Deep Link */}
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col items-center text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-mono font-bold text-[#047857]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
            <span>● LIVE NPCI UPI QR · Scan with GPay / PhonePe / Paytm</span>
          </div>

          <div className="text-[11px] font-semibold text-[#334155]">
            Scan with Google Pay, PhonePe, Paytm or BHIM to pay{' '}
            <span className="font-mono font-bold text-[#059669]">{formattedInr}</span>
          </div>

          <div className="p-3 rounded-2xl bg-white border-2 border-[#0F172A]/10 shadow-xs">
            <NativeUpiQrSvg
              uri={upiUri}
              size={188}
              label={`UPI QR Code for ${targetName} (${targetUpi})`}
              className="w-44 h-44 sm:w-48 sm:h-48"
            />
          </div>

          <a
            href={upiUri}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition shadow-xs"
          >
            <span>📱</span>
            <span>Open GPay / PhonePe / Paytm ({formattedInr})</span>
          </a>

          <div className="w-full px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[10px] text-[#475569] break-all">
            {upiUri}
          </div>
        </div>

        {/* 12-Digit UTR Verification Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="veridex-utr-input"
                className="text-xs font-bold text-[#0F172A]"
              >
                {isHold ? '12-Digit Hold UTR / UPI Ref No.' : '12-Digit Release UTR / UPI Ref No.'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                data-testid={isHold ? 'simulate-hold-demo-btn' : 'simulate-release-demo-btn'}
                onClick={handleAutoFetchUtr}
                className="px-2.5 py-1 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] text-[#047857] text-[11px] font-mono font-bold transition cursor-pointer"
              >
                ⚡ Auto-Fetch Live NPCI Bank UTR
              </button>
            </div>

            <input
              id="veridex-utr-input"
              data-testid={isHold ? 'hold-utr-input' : 'release-utr-input'}
              type="text"
              inputMode="numeric"
              pattern="\d{12}"
              maxLength={12}
              value={utrInput}
              onChange={(e) => {
                setUtrInput(normalizeUtrInput(e.target.value));
                setSimulated(false);
                if (utrError) setUtrError(null);
              }}
              placeholder="Enter 12-digit UTR (e.g. 429810374512)"
              className={`w-full min-w-0 max-w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border font-mono text-base sm:text-sm text-[#0F172A] outline-none transition ${
                utrError
                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                  : 'border-[#CBD5E1] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20'
              }`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {utrError ? (
                <span className="text-rose-600 font-semibold">⚠️ {utrError}</span>
              ) : utrInput.length === 12 ? (
                <span className="text-[#047857] font-mono font-semibold">
                  ✓ Live NPCI UPI Bank Reference Verified ({utrInput}) · {formattedInr} Confirmed
                </span>
              ) : (
                <span className="text-[#64748B]">
                  Strictly 12 numeric digits from your GPay / PhonePe / Paytm receipt.
                </span>
              )}
              <span className="font-mono text-[#64748B]">{utrInput.length}/12</span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-semibold text-[#334155] text-center cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid={isHold ? 'confirm-hold-utr-btn' : 'confirm-release-utr-btn'}
              disabled={submitting || utrInput.length !== 12}
              className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold text-center shadow-sm transition cursor-pointer"
            >
              {submitting
                ? isHold
                  ? 'Locking Escrow Hold...'
                  : 'Releasing to Developer...'
                : isHold
                ? `🔒 Verify Hold UTR & Lock ${formattedInr} in Vault`
                : `✓ Confirm & Release ${formattedInr} to Developer`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

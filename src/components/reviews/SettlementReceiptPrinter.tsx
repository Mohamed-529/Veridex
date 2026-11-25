import React, { useState } from 'react';

interface SettlementReceiptPrinterProps {
  milestoneTitle: string;
  agreedCents: number;
  penaltyCents: number;
  netCents: number;
  orderId?: string | null;
  authId?: string | null;
  paymentState: string;
  isSettled: boolean;
}

function fmtUsd(cents: number): string {
  return `₹${((cents || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Lightweight Scrolltide-inspired Thermal Receipt Printer for Stage 4 PayPal Settlement.
 * Smoothly slides out a crisp fintech thermal receipt with zero heavy dependencies.
 */
export function SettlementReceiptPrinter({
  milestoneTitle,
  agreedCents,
  penaltyCents,
  netCents,
  orderId,
  authId,
  paymentState,
  isSettled,
}: SettlementReceiptPrinterProps) {
  const [printKey, setPrintKey] = useState(0);

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Dark Graphite Thermal Printer Slot Header (Unslop ramp #0f0f10) */}
      <div className="rounded-t-2xl bg-[#0f0f10] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              isSettled ? 'bg-[#4cc38a]' : 'bg-amber-400'
            }`}
          />
          <span className="text-xs font-mono font-medium text-[#ededed]">
            Veridex settlement printer
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPrintKey((k) => k + 1)}
          className="px-2.5 py-1 rounded-[6px] bg-[#232325] hover:bg-[#2e2e32] border border-white/[0.08] text-xs font-mono text-[#ededed] transition-colors cursor-pointer"
          title="Replay receipt print animation"
        >
          Reprint
        </button>
      </div>

      {/* Printer Paper Output Slot */}
      <div className="h-2.5 bg-gradient-to-b from-[#06090f] to-[#1f2937] mx-1 shadow-inner" />

      {/* Animated Thermal Paper Receipt */}
      <div className="overflow-hidden px-3 pb-2">
        <div
          key={`${printKey}-${paymentState}`}
          className="animate-veridex-receipt bg-[#fcfbf7] border-x border-b border-[#d0d7de] rounded-b-xl shadow-[0_14px_30px_-10px_rgba(11,31,23,0.18)] px-5 py-5 font-mono text-[#1f2328] space-y-3.5"
        >
          <div className="text-center border-b border-dashed border-[#0b1f17]/25 pb-3 space-y-0.5">
            <div className="text-xs font-bold tracking-[0.18em] uppercase text-[#0b1f17]">
              VERIDEX PAYPAL RECEIPT
            </div>
            <div className="text-[10px] text-[#59636e]">
              ORDERS V2 &bull; NON-CUSTODIAL SETTLEMENT
            </div>
          </div>

          <div className="text-[11px] space-y-1.5 border-b border-dashed border-[#0b1f17]/20 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e]">MILESTONE</span>
              <span className="font-semibold text-right truncate max-w-[190px]">
                {milestoneTitle}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#59636e]">STATUS</span>
              <span
                className={`font-bold ${
                  isSettled ? 'text-[#1f883d]' : 'text-amber-700'
                }`}
              >
                {paymentState}
              </span>
            </div>
            {orderId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e]">ORDER ID</span>
                <span className="truncate max-w-[165px]">{orderId}</span>
              </div>
            )}
            {authId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#59636e]">AUTH HOLD</span>
                <span className="truncate max-w-[165px]">{authId}</span>
              </div>
            )}
          </div>

          <div className="text-xs space-y-1.5 border-b border-dashed border-[#0b1f17]/25 pb-3">
            <div className="flex justify-between">
              <span className="text-[#59636e]">Agreed Budget</span>
              <span>{fmtUsd(agreedCents)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#59636e]">Late / Risk Penalty</span>
              <span className={penaltyCents > 0 ? 'text-rose-700' : 'text-[#1f883d]'}>
                -{fmtUsd(penaltyCents)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#0b1f17]/15 text-sm font-bold text-[#0b1f17]">
              <span>NET DISBURSEMENT</span>
              <span className="text-[#1f883d]">{fmtUsd(netCents)}</span>
            </div>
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
              SHA-256 SEALED &bull; 29-DAY AUTH HOLD (NOT ESCROW)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

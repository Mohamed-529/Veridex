import React from 'react';
import { VeridexLogo } from './VeridexLogo.tsx';

interface EagleLostRoutePageProps {
  invalidPath: string;
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

/**
 * Innovative Veridex Flying Eagle Wrong-Endpoint Page (replaces boring 404s).
 */
export function EagleLostRoutePage({
  invalidPath,
  isAuthenticated,
  onNavigate,
}: EagleLostRoutePageProps) {
  return (
    <div className="min-h-[75vh] w-full flex items-center justify-center px-4 py-12 bg-[#F8FAFC] font-sans">
      <div className="w-full max-w-xl rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_12px_40px_-16px_rgba(15,23,42,0.12)] overflow-hidden text-center">
        {/* Animated Sky Flight Banner */}
        <div className="relative h-44 bg-gradient-to-b from-[#0b1f17] via-[#123326] to-[#1a4735] flex items-center justify-center overflow-hidden px-6">
          {/* Subtle sky stars / trail dots */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'radial-gradient(1.5px 1.5px at 18% 28%, rgba(255,255,255,0.7) 50%, transparent 100%), radial-gradient(1px 1px at 74% 22%, rgba(200,245,66,0.7) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 52% 72%, rgba(255,255,255,0.5) 50%, transparent 100%), radial-gradient(1px 1px at 86% 68%, rgba(255,255,255,0.6) 50%, transparent 100%)',
            }}
          />

          {/* Horizontal flight path guide */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-1/2 h-px border-t border-dashed border-white/20"
          />

          {/* Continuously Soaring Veridex Eagle */}
          <div className="relative z-10 animate-eagle-soar">
            <VeridexLogo size="lg" theme="dark" />
          </div>

          <span className="absolute bottom-3 right-4 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono text-[#c8f542]">
            ROUTE CHECK
          </span>
        </div>

        {/* Friendly Plain-English Guidance */}
        <div className="p-7 sm:p-9 space-y-5">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-mono font-semibold">
              Off-Course Endpoint
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              I think you&apos;re in the wrong place!
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-md mx-auto">
              Our Veridex eagle scouted the skies and couldn&apos;t find{' '}
              <code className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-mono">
                {invalidPath}
              </code>
              . Please check the endpoint URL or fly right back to a valid page below.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
            >
              Fly Back Home &rarr;
            </button>

            {isAuthenticated && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold transition cursor-pointer"
                >
                  Contracts Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/marketplace')}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold transition cursor-pointer"
                >
                  Developer Directory
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/reviews')}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold transition cursor-pointer"
                >
                  Escrow &amp; Payouts
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

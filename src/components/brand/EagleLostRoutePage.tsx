import React from 'react';
import { VeridexLogo } from './VeridexLogo.tsx';

interface EagleLostRoutePageProps {
  invalidPath: string;
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

/**
 * Full-Bleed Borderless Veridex Flying Eagle Wrong-Endpoint Page (Zero Card Box).
 */
export function EagleLostRoutePage({
  invalidPath,
  isAuthenticated,
  onNavigate,
}: EagleLostRoutePageProps) {
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#F8FAFC] flex flex-col font-sans">
      {/* Full-Width Open Sky Flight Stage (No Box, No Borders) */}
      <div className="relative w-full h-[38vh] min-h-[240px] sm:min-h-[300px] bg-gradient-to-b from-[#0b1f17] via-[#123326] to-[#1a4735] flex items-center justify-center overflow-hidden px-6">
        {/* Subtle sky starfield */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              'radial-gradient(1.5px 1.5px at 14% 28%, rgba(255,255,255,0.75) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 78% 22%, rgba(200,245,66,0.75) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 48% 72%, rgba(255,255,255,0.55) 50%, transparent 100%), radial-gradient(1px 1px at 88% 68%, rgba(255,255,255,0.65) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 30% 60%, rgba(52,211,153,0.65) 50%, transparent 100%)',
          }}
        />

        {/* Open Horizon Flight Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px border-t border-dashed border-white/15"
        />

        {/* Large Continuously Soaring Veridex Eagle */}
        <div className="relative z-10 animate-eagle-soar">
          <VeridexLogo size="lg" theme="dark" className="scale-[1.7] sm:scale-[2.2]" />
        </div>
      </div>

      {/* Open Borderless Content Area (No Box!) */}
      <div className="flex-1 w-full max-w-3xl mx-auto px-6 py-12 sm:py-16 flex flex-col items-center justify-center text-center space-y-6">
        <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-semibold">
          Off-Course Endpoint
        </span>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-tight">
          I think you&apos;re in the wrong place!
        </h1>

        <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl">
          Our Veridex eagle scouted the skies and couldn&apos;t find{' '}
          <code className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[#0F172A] text-xs sm:text-sm font-mono font-semibold">
            {invalidPath}
          </code>
          . Please check the endpoint URL or fly right back to a verified Veridex destination below.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-6 py-3 min-h-[46px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            Fly Back Home &rarr;
          </button>

          {isAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="px-5 py-3 min-h-[46px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold transition cursor-pointer"
              >
                Contracts Dashboard
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="px-5 py-3 min-h-[46px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold transition cursor-pointer"
              >
                Developer Directory
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/reviews')}
                className="px-5 py-3 min-h-[46px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold transition cursor-pointer"
              >
                Escrow &amp; Payouts
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

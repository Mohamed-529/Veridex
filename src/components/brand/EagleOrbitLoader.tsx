import React from 'react';
import { VeridexLogo } from './VeridexLogo.tsx';

interface EagleOrbitLoaderProps {
  label?: string;
}

/**
 * Full-Screen Veridex 4-Direction Flying Eagle Loader
 * Covers the viewport cleanly (no footer peeking underneath) and renders a large,
 * unmistakable Veridex Eagle flying sequentially:
 *   1. Right -> Left
 *   2. Top -> Bottom
 *   3. Left -> Right
 *   4. Bottom -> Top
 */
export function EagleOrbitLoader({
  label = 'Loading Veridex...',
}: EagleOrbitLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] bg-[#F8FAFC] flex flex-col items-center justify-center gap-6 select-none px-4"
    >
      {/* Large Open Borderless Flight Arena */}
      <div className="relative w-[320px] h-[250px] sm:w-[460px] sm:h-[310px] flex items-center justify-center overflow-hidden">
        {/* Subtle atmospheric flight cross-lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-1/2 h-px bg-gradient-to-r from-transparent via-[#059669]/30 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-4 left-1/2 w-px bg-gradient-to-b from-transparent via-[#059669]/30 to-transparent"
        />

        {/* Large 4-Direction Flying Veridex Eagle */}
        <div className="animate-eagle-4way">
          <VeridexLogo size="lg" theme="light" className="scale-[1.7] sm:scale-[2.1]" />
        </div>
      </div>

      <div className="text-center space-y-1.5">
        <div className="text-sm sm:text-base font-semibold text-[#0F172A] tracking-tight">
          {label}
        </div>
        <div className="text-[11px] font-mono text-[#64748B] uppercase tracking-[0.2em]">
          Veridex Autonomous Engine
        </div>
      </div>
    </div>
  );
}

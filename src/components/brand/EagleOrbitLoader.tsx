import React from 'react';
import { VeridexLogo } from './VeridexLogo.tsx';

interface EagleOrbitLoaderProps {
  label?: string;
  compact?: boolean;
}

/**
 * Veridex 4-Direction Flying Eagle Loader
 * Flies sequentially one-by-one:
 *   1. Right -> Left
 *   2. Top -> Bottom
 *   3. Left -> Right
 *   4. Bottom -> Top
 */
export function EagleOrbitLoader({
  label = 'Loading Veridex workspace...',
  compact = false,
}: EagleOrbitLoaderProps) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center gap-4 select-none ${
        compact ? 'min-h-[40vh] py-10' : 'min-h-[65vh] py-16'
      }`}
    >
      {/* Flight Stage */}
      <div className="relative w-48 h-40 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.05)] flex items-center justify-center overflow-hidden">
        {/* Subtle crosshair flight guides */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-1/2 h-px bg-gradient-to-r from-transparent via-[#059669]/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-5 left-1/2 w-px bg-gradient-to-b from-transparent via-[#059669]/25 to-transparent"
        />

        {/* Animated 4-Direction Flying Veridex Eagle */}
        <div className="animate-eagle-4way">
          <VeridexLogo size="lg" theme="light" />
        </div>
      </div>

      <div className="text-center space-y-1">
        <div className="text-xs font-semibold text-[#0F172A] tracking-tight">{label}</div>
        <div className="text-[10px] font-mono text-[#64748B] uppercase tracking-widest">
          Veridex Autonomous Engine
        </div>
      </div>
    </div>
  );
}

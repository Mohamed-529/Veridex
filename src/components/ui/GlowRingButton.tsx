import React from 'react';

interface GlowRingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'emerald' | 'obsidian';
  fullWidth?: boolean;
  children: React.ReactNode;
}

/**
 * Lightweight Scrolltide-inspired Glow Ring Button.
 * Uses pure GPU CSS conic-gradient rotation with zero JS timers or extra libraries.
 */
export function GlowRingButton({
  variant = 'emerald',
  fullWidth = false,
  className = '',
  disabled = false,
  children,
  ...rest
}: GlowRingButtonProps) {
  const innerBg =
    variant === 'emerald'
      ? 'bg-[#1f883d] hover:bg-[#1a7f37] text-white'
      : 'bg-[#0b1f17] hover:bg-[#153528] text-white';

  const glowConic =
    variant === 'emerald'
      ? 'conic-gradient(from 0deg, transparent 0deg, #c8f542 70deg, #34d399 140deg, transparent 220deg, transparent 360deg)'
      : 'conic-gradient(from 0deg, transparent 0deg, #3fb950 80deg, #c8f542 150deg, transparent 230deg, transparent 360deg)';

  return (
    <button
      disabled={disabled}
      className={`ios-clip-fix group relative inline-flex items-center justify-center rounded-xl p-[2px] overflow-hidden shadow-md transition-transform active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {/* Rotating Glow Ring Layer */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[100%] animate-veridex-glow opacity-85 group-hover:opacity-100 transition-opacity"
        style={{ background: glowConic }}
      />

      {/* Crisp Inner Surface */}
      <span
        className={`relative z-10 w-full h-full px-5 py-3 min-h-[44px] rounded-[10px] text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${innerBg}`}
      >
        {children}
      </span>
    </button>
  );
}

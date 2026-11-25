import React from 'react';

interface GlowRingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'emerald' | 'obsidian';
  fullWidth?: boolean;
  children: React.ReactNode;
}

/**
 * Unslop Tactile Primary Action Button (replaces rotating conic-gradient glow ring).
 * Uses solid surface fill, subtle top specular hairline (inset 0 1px 0 rgba(255,255,255,0.14)),
 * 10px control radius, and cubic-bezier(0.22, 1, 0.36, 1) press feedback.
 */
export function GlowRingButton({
  variant = 'emerald',
  fullWidth = false,
  className = '',
  disabled = false,
  children,
  ...rest
}: GlowRingButtonProps) {
  const surfaceClasses =
    variant === 'emerald'
      ? 'bg-[#16a34a] hover:bg-[#15803d] text-white border border-[#15803d]'
      : 'bg-[#171717] hover:bg-[#262626] text-white border border-[#171717]';

  return (
    <button
      disabled={disabled}
      style={{
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 1px 2px rgba(0,0,0,0.08)',
      }}
      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-[10px] text-sm font-medium transition-colors duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${
        fullWidth ? 'w-full' : ''
      } ${surfaceClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

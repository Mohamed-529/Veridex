import React, { useId } from 'react';

interface VeridexLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  theme?: 'light' | 'dark';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-5 h-5', text: 'text-xs' },
  sm: { box: 'w-7 h-7', text: 'text-sm' },
  md: { box: 'w-9 h-9', text: 'text-base' },
  lg: { box: 'w-12 h-12', text: 'text-xl' },
} as const;

/**
 * Veridex Falcon V-Wing Brand Emblem
 * Adapts gradient colors seamlessly to Veridex's light (#0b1f17 -> #1f883d -> #10b981)
 * and dark (#38bdf8 -> #3fb950 -> #c8f542) surfaces.
 */
export function VeridexLogo({
  size = 'md',
  theme = 'light',
  showWordmark = false,
  className = '',
}: VeridexLogoProps) {
  const uid = useId().replace(/:/g, '');
  const wingGradId = `vxWing_${uid}`;
  const headGradId = `vxHead_${uid}`;
  const innerGradId = `vxInner_${uid}`;

  const dims = SIZE_MAP[size];

  // Color stops adapted to Veridex light & dark surfaces
  const stops =
    theme === 'dark'
      ? {
          leftStart: '#1e3a5f',
          mid: '#22c55e',
          rightEnd: '#c8f542',
          headDark: '#0f766e',
          headLight: '#4ade80',
          inner: '#34d399',
          wordmark: 'text-white',
        }
      : {
          leftStart: '#0b1f17',
          mid: '#1f883d',
          rightEnd: '#10b981',
          headDark: '#0b1f17',
          headLight: '#2f7a50',
          inner: '#1f883d',
          wordmark: 'text-[#0b1f17]',
        };

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        viewBox="0 0 120 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dims.box} shrink-0`}
        aria-label="Veridex Logo"
      >
        <defs>
          <linearGradient id={wingGradId} x1="8" y1="18" x2="112" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={stops.leftStart} />
            <stop offset="52%" stopColor={stops.mid} />
            <stop offset="100%" stopColor={stops.rightEnd} />
          </linearGradient>
          <linearGradient id={headGradId} x1="48" y1="22" x2="72" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={stops.headDark} />
            <stop offset="100%" stopColor={stops.headLight} />
          </linearGradient>
          <linearGradient id={innerGradId} x1="34" y1="32" x2="86" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={stops.headDark} />
            <stop offset="100%" stopColor={stops.inner} />
          </linearGradient>
        </defs>

        {/* Left Wing — 3 layered sweeping feathers forming left arm of V */}
        <path
          d="M10 14 C14 30, 26 42, 42 52 L58 88 L60 72 L46 44 C32 34, 20 24, 10 14 Z"
          fill={`url(#${wingGradId})`}
        />
        <path
          d="M12 31 C17 44, 29 53, 44 60 L54 78 L51 64 C35 55, 22 45, 12 31 Z"
          fill={`url(#${wingGradId})`}
          opacity="0.92"
        />
        <path
          d="M20 49 C26 58, 36 65, 48 69 L54 81 L48 73 C36 67, 26 60, 20 49 Z"
          fill={`url(#${wingGradId})`}
          opacity="0.82"
        />

        {/* Right Wing — 3 layered sweeping feathers forming right arm of V */}
        <path
          d="M110 14 C106 30, 94 42, 78 52 L60 88 L60 72 L74 44 C88 34, 100 24, 110 14 Z"
          fill={`url(#${wingGradId})`}
        />
        <path
          d="M108 31 C103 44, 91 53, 76 60 L66 78 L69 64 C85 55, 98 45, 108 31 Z"
          fill={`url(#${wingGradId})`}
          opacity="0.92"
        />
        <path
          d="M100 49 C94 58, 84 65, 72 69 L66 81 L72 73 C84 67, 94 60, 100 49 Z"
          fill={`url(#${wingGradId})`}
          opacity="0.82"
        />

        {/* Inner V Chevron Accent */}
        <path
          d="M42 46 L60 76 L78 46 L72 43 L60 64 L48 43 Z"
          fill={`url(#${innerGradId})`}
          opacity="0.9"
        />

        {/* Central Falcon / Eagle Head facing right inside V notch */}
        <path
          d="M52 24 C57 22, 65 22, 69 26 C72 28, 74 31, 73 34 C71 33, 69 32, 67 33 C65 34, 65 37, 67 40 L60 55 L50 38 C51 33, 53 29, 55 27 L50 26 Z"
          fill={`url(#${headGradId})`}
        />
      </svg>

      {showWordmark && (
        <span className={`font-bold tracking-[0.06em] uppercase leading-none ${dims.text} ${stops.wordmark}`}>
          VERIDEX
        </span>
      )}
    </span>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';

export interface WaveIconDockIconProps {
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}

export interface WaveIconDockItem {
  id: string;
  label: string;
  icon: React.ComponentType<WaveIconDockIconProps>;
  ariaLabel?: string;
}

export interface WaveIconDockProps {
  items?: WaveIconDockItem[];
  activeIndex?: number | null;
  onSelect?: (index: number, item: WaveIconDockItem) => void;
  className?: string;
}

/* ============================================================================
   MINIMALIST MONOCHROME TECH-STACK & BACKEND STROKE ICONS (Veridex Stack)
   ============================================================================ */

function ReactIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="12" rx="9.5" ry="3.8" />
      <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)" />
    </svg>
  );
}

function TypeScriptIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M7.5 11.5h4.5M9.75 11.5v5.5" />
      <path d="M16.7 12.1c-.4-.4-1-.6-1.6-.6-1 0-1.7.5-1.7 1.3 0 1.8 3.4 1.1 3.4 2.9 0 .9-.8 1.5-1.9 1.5-.8 0-1.5-.3-2-.8" />
    </svg>
  );
}

function TailwindIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M7 10.5c1-2.7 3-4 5.5-4 3 0 3.7 2.2 5 2.5 1 .3 2-.1 2.8-1-.8 2.6-2.7 4-5.2 4-3 0-3.7-2.2-5-2.5-1-.3-2 .1-3.1 1Z" />
      <path d="M3.7 16c1-2.7 3-4 5.5-4 3 0 3.7 2.2 5 2.5 1 .3 2-.1 2.8-1-.8 2.6-2.7 4-5.2 4-3 0-3.7-2.2-5-2.5-1-.3-2 .1-3.1 1Z" />
    </svg>
  );
}

function NodeExpressIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M12 2.8 19.8 7.3v9.4L12 21.2l-7.8-4.5V7.3L12 2.8Z" />
      <path d="M9 14.8V9.2l4.2 5.6V9.2" />
      <path d="M15.8 9.2v5.6" />
    </svg>
  );
}

function DatabaseStackIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v6.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V5.5" />
      <path d="M4.5 12v6.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V12" />
    </svg>
  );
}

function GeminiAiIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M12 2.5c1.1 5.1 4.4 8.4 9.5 9.5-5.1 1.1-8.4 4.4-9.5 9.5-1.1-5.1-4.4-8.4-9.5-9.5 5.1-1.1 8.4-4.4 9.5-9.5Z" />
    </svg>
  );
}

function GitHubIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
      <path d="M9 18.5c-3 1-4-1.5-5-2" />
    </svg>
  );
}

function RazorpayUpiIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M7.5 5.5h8.5" />
      <path d="M7.5 9.5h8.5" />
      <path d="M10.5 5.5c2.5 0 4 1.5 4 3.7s-1.7 3.8-4.5 3.8H7.5l6.5 6.5" />
      <path d="M18.2 4.5 15.8 11" />
    </svg>
  );
}

function AgGridIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      <path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" />
    </svg>
  );
}

function BryntumGanttIcon({ className = '', strokeWidth = 1.5, ...rest }: WaveIconDockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <path d="M4 5v14h16" />
      <rect x="7" y="6.5" width="7" height="2.6" rx="1.3" />
      <rect x="10.5" y="11" width="8.5" height="2.6" rx="1.3" />
      <rect x="8.5" y="15.5" width="6" height="2.6" rx="1.3" />
    </svg>
  );
}

export const DEFAULT_WAVE_DOCK_ITEMS: WaveIconDockItem[] = [
  { id: 'react', label: 'React 19', icon: ReactIcon },
  { id: 'typescript', label: 'TypeScript', icon: TypeScriptIcon },
  { id: 'tailwind', label: 'Tailwind CSS', icon: TailwindIcon },
  { id: 'node-express', label: 'Node.js & Express', icon: NodeExpressIcon },
  { id: 'sqlite-mongo', label: 'SQLite & MongoDB', icon: DatabaseStackIcon },
  { id: 'gemini', label: 'Google Gemini AI', icon: GeminiAiIcon },
  { id: 'github', label: 'GitHub API', icon: GitHubIcon },
  { id: 'razorpay', label: 'Razorpay / UPI', icon: RazorpayUpiIcon },
  { id: 'ag-grid', label: 'AG Grid Ledger', icon: AgGridIcon },
  { id: 'bryntum', label: 'Bryntum Gantt', icon: BryntumGanttIcon },
];

const PROXIMITY_RADIUS_PX = 165;
const HOVER_LIFT_PX = -14;
const HOVER_SCALE_BOOST = 0.08;
const SINE_ARCH_HEIGHT_PX = 24;
const AMBIENT_AMPLITUDE_PX = 6.5;
const AMBIENT_SPEED_RAD_PER_MS = 0.0028;
const WAVE_PHASE_STEP = 0.65;

interface WaveDockCircleProps {
  item: WaveIconDockItem;
  index: number;
  total: number;
  isActive: boolean;
  mouseX: MotionValue<number | null>;
  phase: MotionValue<number>;
  prefersReducedMotion: boolean;
  onSelect: (index: number, item: WaveIconDockItem) => void;
}

function WaveDockCircle({
  item,
  index,
  total,
  isActive,
  mouseX,
  phase,
  prefersReducedMotion,
  onSelect,
}: WaveDockCircleProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const Icon = item.icon;

  // Gentle vertical sine-wave arc: outer circles rest near baseline, center circles rise smoothly
  const normalizedPos = total > 1 ? index / (total - 1) : 0.5;
  const baseArchY = -Math.sin(normalizedPos * Math.PI) * SINE_ARCH_HEIGHT_PX;

  // Target proximity factor [0..1] derived from pointer X relative to this circle's center
  const rawProximity = useMotionValue(0);
  const smoothProximity = useSpring(rawProximity, {
    stiffness: 300,
    damping: 24,
    mass: 0.65,
  });

  // Update proximity without causing React re-renders whenever pointer X updates
  useEffect(() => {
    const unsubscribe = mouseX.on('change', (pointerX) => {
      if (pointerX === null || prefersReducedMotion || !buttonRef.current) {
        rawProximity.set(0);
        return;
      }
      const rect = buttonRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(pointerX - centerX);

      if (dist >= PROXIMITY_RADIUS_PX) {
        rawProximity.set(0);
      } else {
        // Smooth raised-cosine falloff across adjacent circles
        const factor = 0.5 * (1 + Math.cos((Math.PI * dist) / PROXIMITY_RADIUS_PX));
        rawProximity.set(factor);
      }
    });

    return unsubscribe;
  }, [mouseX, prefersReducedMotion, rawProximity]);

  // Combine static sine arch + continuous left-to-right ambient wave + spring pointer lift
  const y = useTransform(
    [phase, smoothProximity],
    ([latestPhase, proximity]: number[]) => {
      const ambientY = prefersReducedMotion
        ? 0
        : Math.sin(latestPhase - index * WAVE_PHASE_STEP) * AMBIENT_AMPLITUDE_PX;
      const pointerLiftY = proximity * HOVER_LIFT_PX;
      return baseArchY + ambientY + pointerLiftY;
    }
  );

  const scale = useTransform(
    smoothProximity,
    (proximity) => 1 + proximity * HOVER_SCALE_BOOST
  );

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      onClick={() => onSelect(index, item)}
      aria-label={item.ariaLabel ?? item.label}
      aria-pressed={isActive}
      title={item.label}
      style={{ y, scale }}
      whileTap={{ scale: 0.96 }}
      className={`group relative shrink-0 w-16 h-16 sm:w-20 sm:h-20 xl:w-24 xl:h-24 rounded-full bg-[#F4F5F7] border border-black/[0.04] shadow-sm flex items-center justify-center cursor-pointer select-none will-change-transform transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800/35 ${
        isActive
          ? 'bg-white ring-2 ring-slate-900/15 shadow-md'
          : 'hover:bg-white/95 hover:shadow-md'
      }`}
    >
      <Icon
        strokeWidth={1.5}
        className={`w-6 h-6 sm:w-7 sm:h-7 xl:w-8 xl:h-8 transition-colors duration-200 ${
          isActive ? 'text-slate-950' : 'text-slate-800 group-hover:text-slate-950'
        }`}
        aria-hidden={true}
      />
      <span
        className={`pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 text-[11px] font-medium text-slate-600 whitespace-nowrap transition-opacity duration-150 ${
          isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
        }`}
      >
        {item.label}
      </span>
    </motion.button>
  );
}

export function WaveIconDock({
  items = DEFAULT_WAVE_DOCK_ITEMS,
  activeIndex,
  onSelect,
  className = '',
}: WaveIconDockProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const mouseX = useMotionValue<number | null>(null);
  const phase = useMotionValue(0);

  const [internalActive, setInternalActive] = useState<number | null>(null);
  const resolvedActiveIndex = activeIndex !== undefined ? activeIndex : internalActive;

  // Lightweight 60fps continuous ambient sine-wave phase driver (zero React state updates)
  useAnimationFrame((time) => {
    if (prefersReducedMotion) return;
    phase.set(time * AMBIENT_SPEED_RAD_PER_MS);
  });

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === 'touch') return;
      mouseX.set(event.clientX);
    },
    [mouseX]
  );

  const handlePointerLeave = useCallback(() => {
    mouseX.set(null);
  }, [mouseX]);

  const handleSelectItem = useCallback(
    (idx: number, item: WaveIconDockItem) => {
      if (activeIndex === undefined) {
        setInternalActive((prev) => (prev === idx ? null : idx));
      }
      onSelect?.(idx, item);
    },
    [activeIndex, onSelect]
  );

  return (
    <div
      className={`w-full overflow-x-clip ${className}`}
      aria-label="Developer workflow icon dock"
    >
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="w-full max-w-7xl mx-auto overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex items-center justify-start lg:justify-center gap-3 sm:gap-4 px-4 sm:px-6 pt-16 pb-12 min-w-max lg:min-w-0">
          {items.map((item, idx) => (
            <WaveDockCircle
              key={item.id}
              item={item}
              index={idx}
              total={items.length}
              isActive={resolvedActiveIndex === idx}
              mouseX={mouseX}
              phase={phase}
              prefersReducedMotion={prefersReducedMotion}
              onSelect={handleSelectItem}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default WaveIconDock;

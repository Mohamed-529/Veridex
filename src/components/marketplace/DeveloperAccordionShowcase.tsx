import React, { useEffect, useRef, useState } from 'react';
import type { DeveloperShowcaseProfile } from '../../utils/developerProfiles.ts';

interface DeveloperAccordionShowcaseProps {
  developers: DeveloperShowcaseProfile[];
  selectedDeveloperId: string;
  onSelectDeveloper: (dev: DeveloperShowcaseProfile) => void;
  onOpenFullProfile: (dev: DeveloperShowcaseProfile) => void;
}

interface CardTheme {
  bg: string;
  text: string;
  muted: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  divider: string;
  avatarBg: string;
}

// Strong, bold, high-contrast card palette so every developer tab pops cleanly
const CARD_THEMES: CardTheme[] = [
  {
    bg: 'bg-gradient-to-b from-[#1d4ed8] to-[#1e3a8a]',
    text: 'text-white',
    muted: 'text-blue-100/90',
    border: 'border-blue-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#0f172a] text-white',
  },
  {
    bg: 'bg-gradient-to-b from-[#047857] to-[#064e3b]',
    text: 'text-white',
    muted: 'text-emerald-100/90',
    border: 'border-emerald-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#022c22] text-emerald-200',
  },
  {
    bg: 'bg-gradient-to-b from-[#6d28d9] to-[#4c1d95]',
    text: 'text-white',
    muted: 'text-violet-100/90',
    border: 'border-violet-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#2e1065] text-violet-100',
  },
  {
    bg: 'bg-gradient-to-b from-[#be123c] to-[#881337]',
    text: 'text-white',
    muted: 'text-rose-100/90',
    border: 'border-rose-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#4c0519] text-rose-100',
  },
  {
    bg: 'bg-gradient-to-b from-[#b45309] to-[#78350f]',
    text: 'text-white',
    muted: 'text-amber-100/90',
    border: 'border-amber-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#451a03] text-amber-100',
  },
  {
    bg: 'bg-gradient-to-b from-[#0f766e] to-[#115e59]',
    text: 'text-white',
    muted: 'text-teal-100/90',
    border: 'border-teal-300/25',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    divider: 'border-white/20',
    avatarBg: 'bg-[#042f2e] text-teal-100',
  },
];

const COLLAPSED_TAB_PX = 68;

export function DeveloperAccordionShowcase({
  developers,
  selectedDeveloperId,
  onSelectDeveloper,
  onOpenFullProfile,
}: DeveloperAccordionShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Anti-jitter refs: hover-intent debounce + transition lock prevents boundary oscillation
  const hoverIntentTimerRef = useRef<number | null>(null);
  const transitionLockUntilRef = useRef<number>(0);

  // Keep activeIndex in bounds when developer list changes
  useEffect(() => {
    if (activeIndex >= developers.length) {
      setActiveIndex(0);
    }
  }, [developers.length, activeIndex]);

  // Clean up any pending hover timer on unmount
  useEffect(() => {
    return () => {
      if (hoverIntentTimerRef.current !== null) {
        window.clearTimeout(hoverIntentTimerRef.current);
      }
    };
  }, []);

  // Subtle auto-advance every 6s when idle (pauses on hover/touch)
  useEffect(() => {
    if (isHovered || developers.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % developers.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isHovered, developers.length]);

  const cancelPendingHover = () => {
    if (hoverIntentTimerRef.current !== null) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
  };

  const activateWithLock = (idx: number) => {
    cancelPendingHover();
    if (idx === activeIndex) return;
    transitionLockUntilRef.current = performance.now() + 380;
    setActiveIndex(idx);
  };

  const handleTabHoverEnter = (idx: number) => {
    if (idx === activeIndex) {
      cancelPendingHover();
      return;
    }
    cancelPendingHover();
    const now = performance.now();
    // If a slide transition is actively moving tabs under the pointer, ignore boundary bounce
    const remainingLock = Math.max(0, transitionLockUntilRef.current - now);
    const delayMs = remainingLock > 0 ? remainingLock + 40 : 85;

    hoverIntentTimerRef.current = window.setTimeout(() => {
      transitionLockUntilRef.current = performance.now() + 380;
      setActiveIndex(idx);
      hoverIntentTimerRef.current = null;
    }, delayMs);
  };

  if (developers.length === 0) return null;

  const totalStr = String(developers.length).padStart(2, '0');

  return (
    <div
      className="w-full"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        cancelPendingHover();
      }}
      onTouchStart={() => setIsHovered(true)}
    >
      {/* ═══════════════════════════════════════════════════════════════════
          DESKTOP / LAPTOP (md+): Zero-Jitter Swelling Colored Tabs Accordion
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:flex items-stretch gap-2.5 h-[410px] w-full select-none overflow-hidden">
        {developers.map((dev, idx) => {
          const isOpen = idx === activeIndex;
          const isMatched = dev.userId === selectedDeveloperId;
          const theme = CARD_THEMES[idx % CARD_THEMES.length];
          const idxStr = String(idx + 1).padStart(2, '0');

          return (
            <div
              key={dev.userId}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onMouseEnter={() => handleTabHoverEnter(idx)}
              onClick={() => {
                if (isOpen) {
                  onOpenFullProfile(dev);
                } else {
                  activateWithLock(idx);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isOpen) onOpenFullProfile(dev);
                  else activateWithLock(idx);
                }
              }}
              style={{
                flexGrow: isOpen ? 1 : 0,
                flexShrink: isOpen ? 1 : 0,
                flexBasis: isOpen ? '0%' : `${COLLAPSED_TAB_PX}px`,
                contain: 'layout paint',
              }}
              className={`relative rounded-[26px] border overflow-hidden cursor-pointer transition-[flex-grow,flex-basis] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-lg will-change-[flex-grow,flex-basis] ${theme.bg} ${theme.border}`}
            >
              {/* COLLAPSED SLIM TAB LAYER (Always mounted; crossfades cleanly without reflow) */}
              <div
                aria-hidden={isOpen}
                className={`absolute inset-0 w-[68px] py-5 px-2 flex flex-col items-center justify-between transition-opacity duration-200 ${
                  isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <span className={`text-[10px] font-mono opacity-75 ${theme.text}`}>
                    {idxStr}
                  </span>
                  <span
                    className={`text-xs font-semibold tracking-wide whitespace-nowrap ${theme.text}`}
                    style={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                    }}
                  >
                    {dev.name}
                  </span>
                </div>

                <div
                  className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center shadow-md ring-2 ring-white/25 ${theme.avatarBg}`}
                  title={dev.name}
                >
                  {dev.avatar}
                </div>
              </div>

              {/* EXPANDED FULL CARD LAYER (Fixed min-width prevents text reflow jiggle during expansion!) */}
              <div
                aria-hidden={!isOpen}
                className={`h-full w-full min-w-[440px] lg:min-w-[520px] p-7 flex flex-col justify-between gap-4 transition-opacity duration-300 ${
                  isOpen ? 'opacity-100 delay-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                {/* Top Bar: Emblem + Counter + Status */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`text-2xl leading-none font-serif opacity-80 ${theme.text}`}>
                      ◈
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider whitespace-nowrap ${theme.badgeBg} ${theme.badgeText}`}
                    >
                      {dev.isRegisteredUser ? 'NEW MEMBER' : 'VETTED ENGINEER'} &middot;{' '}
                      {dev.availability}
                    </span>
                  </div>

                  <span className={`text-xs font-mono opacity-80 shrink-0 ${theme.text}`}>
                    {idxStr} / {totalStr}
                  </span>
                </div>

                {/* Center Story: Headline, Bio & Skills */}
                <div className="space-y-3.5 my-auto min-w-0">
                  <h3
                    className={`text-2xl lg:text-[26px] font-bold tracking-tight leading-snug line-clamp-2 ${theme.text}`}
                  >
                    {dev.headline || 'Full-Stack Software Engineer'}
                  </h3>
                  <p className={`text-sm leading-relaxed line-clamp-3 ${theme.muted}`}>
                    {dev.bio ||
                      'Verified developer on Veridex ready to ship milestone-protected software with full portfolio transparency.'}
                  </p>

                  {/* Skills + Project Count Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${theme.badgeBg} ${theme.badgeText}`}
                    >
                      🚀 {dev.projects.length} {dev.projects.length === 1 ? 'Project' : 'Projects'}
                    </span>
                    {dev.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-mono ${theme.badgeBg} ${theme.badgeText}`}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom Byline Bar */}
                <div
                  className={`pt-4 border-t ${theme.divider} flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full font-bold text-xs flex items-center justify-center shadow-md ring-2 ring-white/25 shrink-0 ${theme.avatarBg}`}
                    >
                      {dev.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-bold truncate ${theme.text}`}>{dev.name}</div>
                      <div className={`text-xs truncate ${theme.muted}`}>
                        {dev.hourlyRate || 'Flexible Rate'}
                        {dev.location ? ` · ${dev.location}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDeveloper(dev);
                      }}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                        isMatched
                          ? 'bg-[#c8f542] text-[#0b1f17] shadow-sm'
                          : `${theme.badgeBg} ${theme.badgeText} hover:brightness-110`
                      }`}
                    >
                      {isMatched ? '✓ Matched' : 'Select'}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenFullProfile(dev);
                      }}
                      className="px-4 py-2 rounded-full bg-[#0d1117] hover:bg-[#1f2937] text-white text-xs font-semibold shadow-md transition cursor-pointer"
                    >
                      Full Profile &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          MOBILE (< md): Smooth Animated Colored Accordion (iOS Safari Native Feel!)
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="md:hidden flex flex-col gap-3 w-full">
        {/* Quick-Tap Developer Avatar Rail (mirrors laptop tabs on iPhone) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
          {developers.map((dev, idx) => {
            const isOpen = idx === activeIndex;
            const theme = CARD_THEMES[idx % CARD_THEMES.length];
            return (
              <button
                key={`pill-${dev.userId}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`shrink-0 flex items-center gap-2 px-3 py-1.5 min-h-[40px] rounded-full border text-xs font-semibold transition-all duration-300 cursor-pointer ${
                  isOpen
                    ? `${theme.bg} ${theme.text} ${theme.border} shadow-md scale-[1.03]`
                    : 'bg-white text-[#475569] border-[#E2E8F0]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    isOpen ? theme.avatarBg : 'bg-[#F1F5F9] text-[#0F172A]'
                  }`}
                >
                  {dev.avatar}
                </span>
                <span className="whitespace-nowrap">{dev.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Smoothly Expanding Colored Cards (CSS Grid-Row Transition + iOS Clip Fix) */}
        <div className="flex flex-col gap-2.5 w-full">
          {developers.map((dev, idx) => {
            const isOpen = idx === activeIndex;
            const isMatched = dev.userId === selectedDeveloperId;
            const theme = CARD_THEMES[idx % CARD_THEMES.length];
            const idxStr = String(idx + 1).padStart(2, '0');

            return (
              <div
                key={dev.userId}
                className={`ios-clip-fix rounded-[22px] border overflow-hidden transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-md ${theme.bg} ${theme.border} ${
                  isOpen ? 'shadow-lg' : 'opacity-95'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setActiveIndex(idx)}
                  className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-90 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center shadow-sm ring-2 ring-white/25 shrink-0 transition-transform duration-300 ${theme.avatarBg} ${
                        isOpen ? 'scale-105' : 'scale-100'
                      }`}
                    >
                      {dev.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-bold truncate ${theme.text}`}>{dev.name}</div>
                      <div className={`text-[11px] truncate ${theme.muted}`}>
                        {dev.hourlyRate || 'Flexible Rate'} &middot; {dev.projects.length}{' '}
                        {dev.projects.length === 1 ? 'Project' : 'Projects'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[11px] font-mono opacity-85 ${theme.text}`}>
                      {idxStr}/{totalStr}
                    </span>
                    <span
                      className={`w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-xs transition-transform duration-300 ${theme.text} ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      ▾
                    </span>
                  </div>
                </button>

                {/* Always-Mounted Animated Expandable Container (Zero Snap on iOS Safari!) */}
                <div
                  className={`grid transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div
                      className={`px-4 pb-4 pt-3 border-t ${theme.divider} space-y-3.5 transition-transform duration-400 ${
                        isOpen ? 'translate-y-0' : '-translate-y-2'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold ${theme.badgeBg} ${theme.badgeText}`}
                        >
                          {dev.isRegisteredUser ? 'NEW MEMBER' : 'VETTED'} &middot;{' '}
                          {dev.availability}
                        </span>
                        <h3 className={`text-lg font-bold leading-snug ${theme.text}`}>
                          {dev.headline || 'Full-Stack Software Engineer'}
                        </h3>
                        <p className={`text-xs leading-relaxed ${theme.muted}`}>
                          {dev.bio || 'Tap Full Profile to view complete details and past projects.'}
                        </p>
                      </div>

                      {dev.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {dev.skills.slice(0, 4).map((skill) => (
                            <span
                              key={skill}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono ${theme.badgeBg} ${theme.badgeText}`}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => onSelectDeveloper(dev)}
                          className={`py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition active:scale-[0.98] cursor-pointer ${
                            isMatched
                              ? 'bg-[#c8f542] text-[#0b1f17] shadow-sm'
                              : `${theme.badgeBg} ${theme.badgeText}`
                          }`}
                        >
                          {isMatched ? '✓ Matched' : 'Select'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFullProfile(dev)}
                          className="py-2.5 min-h-[44px] rounded-xl bg-[#0d1117] text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition cursor-pointer"
                        >
                          Full Profile &rarr;
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

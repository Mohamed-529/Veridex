import React, { useEffect, useRef, useState } from 'react';
import {
  Cpu,
  FileCheck2,
  GitBranch,
  Play,
} from 'lucide-react';

interface VeridexShowcasePlayerProps {
  onGetStarted: () => void;
  onLaunchJuryDemo?: () => void;
}

type ScreenIndex = 0 | 1 | 2;

const SHOWCASE_CHAPTERS: ReadonlyArray<{
  id: ScreenIndex;
  step: string;
  label: string;
  startSec: number;
  endSec: number;
}> = [
  {
    id: 0,
    step: '01',
    label: '1. Delivery Telemetry',
    startSec: 0,
    endSec: 2.95,
  },
  {
    id: 1,
    step: '02',
    label: '2. Tri-Agent Inspector',
    startSec: 3.0,
    endSec: 8.9,
  },
  {
    id: 2,
    step: '03',
    label: '3. Settlement Proof',
    startSec: 8.95,
    endSec: 15.0,
  },
];

const CLEAN_VIDEO_SRC = '/assets/aistudio/veridex-showcase-full.mp4?v=clean2';
const POSTER_IMAGE_SRC = '/assets/aistudio/veridex-showcase-poster.jpg?v=clean2';

export function VeridexShowcasePlayer({
  onGetStarted: _onGetStarted,
  onLaunchJuryDemo: _onLaunchJuryDemo,
}: VeridexShowcasePlayerProps) {
  const [activeScreen, setActiveScreen] = useState<ScreenIndex>(0);
  const [hasEnded, setHasEnded] = useState<boolean>(false);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const hasStartedOnScrollRef = useRef<boolean>(false);
  const wantPlayingRef = useRef<boolean>(false);

  // On every refresh, start playing from 00:00 as soon as the user scrolls 1 scroll to reach this section
  useEffect(() => {
    const v = mainVideoRef.current;
    const container = stageContainerRef.current;
    if (!v || !container) return;

    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;

    const startVideoFromBeginning = () => {
      if (hasStartedOnScrollRef.current) return;
      hasStartedOnScrollRef.current = true;
      wantPlayingRef.current = true;
      setHasEnded(false);
      setActiveScreen(0);
      try {
        v.currentTime = 0;
      } catch {
        // ignore if metadata not yet loaded
      }
      const playPromise = v.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {});
      }
    };

    const checkScrollAndVisibility = () => {
      const scrolledDown = window.scrollY >= 30;
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const inView = rect.top < vh * 0.85 && rect.bottom > 120;

      if (scrolledDown && inView) {
        if (!hasStartedOnScrollRef.current) {
          startVideoFromBeginning();
        } else if (wantPlayingRef.current && v.paused) {
          v.play().catch(() => {});
        }
      }
    };

    // Check immediately in case page was refreshed while already scrolled down to Section 2
    checkScrollAndVisibility();

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.35 && window.scrollY >= 20) {
              if (!hasStartedOnScrollRef.current) {
                startVideoFromBeginning();
              } else if (wantPlayingRef.current && v.paused) {
                v.play().catch(() => {});
              }
            } else if (!entry.isIntersecting && !v.paused) {
              v.pause();
            }
          }
        },
        { threshold: [0, 0.35, 0.6] }
      );
      observer.observe(container);
    }

    window.addEventListener('scroll', checkScrollAndVisibility, { passive: true });
    window.addEventListener('wheel', checkScrollAndVisibility, { passive: true });
    window.addEventListener('touchmove', checkScrollAndVisibility, { passive: true });

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('scroll', checkScrollAndVisibility);
      window.removeEventListener('wheel', checkScrollAndVisibility);
      window.removeEventListener('touchmove', checkScrollAndVisibility);
    };
  }, []);

  const handleCanPlay = () => {
    const v = mainVideoRef.current;
    if (v && wantPlayingRef.current && v.paused) {
      v.play().catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    const v = mainVideoRef.current;
    if (!v) return;
    const t = v.currentTime;
    const nextIdx: ScreenIndex = t >= 8.95 ? 2 : t >= 3.0 ? 1 : 0;
    if (nextIdx !== activeScreen) {
      setActiveScreen(nextIdx);
    }
  };

  const handleVideoEnded = () => {
    wantPlayingRef.current = false;
    setHasEnded(true);
    if (mainVideoRef.current) {
      mainVideoRef.current.pause();
    }
  };

  const handleReplayIntro = () => {
    hasStartedOnScrollRef.current = true;
    wantPlayingRef.current = true;
    setHasEnded(false);
    setActiveScreen(0);
    const v = mainVideoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  };

  const handleSelectChapter = (idx: ScreenIndex) => {
    const targetChapter = SHOWCASE_CHAPTERS[idx];
    hasStartedOnScrollRef.current = true;
    wantPlayingRef.current = true;
    setHasEnded(false);
    setActiveScreen(idx);
    const v = mainVideoRef.current;
    if (v) {
      v.currentTime = targetChapter.startSec;
      v.play().catch(() => {});
    }
  };

  return (
    <div ref={stageContainerRef} className="w-full mx-auto">
      {/* EXPANDING DARK SHOWCASE STAGE */}
      <div className="relative rounded-[28px] sm:rounded-[36px] bg-[#0B0D10] text-white border border-slate-800/90 shadow-2xl overflow-hidden">
        {/* TOP BAR: ONLY THE THREE DOTS */}
        <div className="relative z-20 flex items-center px-5 sm:px-7 py-3.5 border-b border-white/10 bg-[#0B0D10]">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-3 h-3 rounded-full bg-[#FF5F56]" />
            <span className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
            <span className="w-3 h-3 rounded-full bg-[#27C93F]" />
          </div>
        </div>

        {/* MAIN 3D VIDEO STAGE (Watermark removed; auto-plays when scrolled into view; Play intro ONLY after finish) */}
        <div className="relative z-10 px-3 sm:px-6 lg:px-10 pt-3 sm:pt-5 pb-4 flex flex-col items-center">
          <div className="relative w-full max-w-6xl aspect-[16/9] rounded-2xl sm:rounded-3xl overflow-hidden bg-[#0B0D10]">
            <video
              ref={mainVideoRef}
              src={CLEAN_VIDEO_SRC}
              poster={POSTER_IMAGE_SRC}
              preload="auto"
              muted
              playsInline
              onCanPlay={handleCanPlay}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleVideoEnded}
              className="w-full h-full object-cover block"
            />

            {/* POST-FINISH "Play intro" PILL BUTTON (Shown ONLY after the video finishes playing) */}
            {hasEnded && (
              <div className="absolute inset-0 z-30 bg-black/45 flex items-center justify-center p-6 transition-opacity duration-200">
                <button
                  type="button"
                  onClick={handleReplayIntro}
                  className="px-7 py-3.5 rounded-full bg-white text-[#0B0D10] hover:bg-slate-100 text-sm sm:text-base font-bold shadow-lg flex items-center gap-2.5 cursor-pointer transition-transform active:scale-95"
                >
                  <Play className="w-4 h-4 fill-[#0B0D10]" />
                  <span>Play intro</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM FLOATING 3-BUTTON DOCK */}
        <div className="relative z-30 pb-5 sm:pb-6 pt-1 px-2.5 sm:px-4 flex items-center justify-center">
          <div
            role="tablist"
            aria-label="3D Verification Video Chapters"
            className="max-w-full rounded-full bg-[#131822] border border-white/15 p-1 sm:p-1.5 flex items-center justify-center gap-1 sm:gap-1.5 shadow-md"
          >
            {[
              {
                id: 0 as ScreenIndex,
                label: '1. Delivery Telemetry',
                shortLabel: '1. Telemetry',
                icon: GitBranch,
              },
              {
                id: 1 as ScreenIndex,
                label: '2. Tri-Agent Inspector',
                shortLabel: '2. Tri-Agent',
                icon: Cpu,
              },
              {
                id: 2 as ScreenIndex,
                label: '3. Settlement Proof',
                shortLabel: '3. Proof',
                icon: FileCheck2,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectChapter(item.id)}
                  className={`h-9 sm:h-10 rounded-full px-2.5 sm:px-4 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-white text-[#0B0D10] font-semibold'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#10B981] text-[#0B0D10]'
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </span>
                  <span className="sm:hidden whitespace-nowrap">{item.shortLabel}</span>
                  <span className="hidden sm:inline whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

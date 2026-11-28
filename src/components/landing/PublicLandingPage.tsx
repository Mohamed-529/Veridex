import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { VeridexShowcasePlayer } from './VeridexShowcasePlayer.tsx';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { ArchitecturalHeroBackground } from './ArchitecturalHeroBackground.tsx';
import { InteractiveEscrowPipeline3D } from './InteractiveEscrowPipeline3D.tsx';
import { ZeroLoginProofSandbox } from './ZeroLoginProofSandbox.tsx';

const HERO_TAGLINE =
  'Tri-Agent PR & Commit SHA Audit • Non-Custodial ₹ Escrow • Instant Payouts';
const HERO_TAGLINE_WORDS = (() => {
  const words = HERO_TAGLINE.split(' ');
  let offset = 0;
  return words.map((word) => {
    const startIdx = offset;
    offset += word.length + 1;
    return { word, startIdx, chars: Array.from(word) };
  });
})();
const HERO_TAGLINE_LEN = Array.from(HERO_TAGLINE).length;

interface PublicLandingPageProps {
  onOpenAuth: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT', prefillEmail?: string) => void;
  onLaunchSandbox?: (personaId: 'client_01' | 'dev_01', targetRoute?: string) => void;
}

export function PublicLandingPage({
  onOpenAuth,
  onLaunchSandbox: _onLaunchSandbox,
}: PublicLandingPageProps) {
  const [heroEmail, setHeroEmail] = useState('');
  const [taglineSettled, setTaglineSettled] = useState(false);
  const [juryDemoOpen, setJuryDemoOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#jury-speed-demo'
  );
  const videoSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const totalMs = HERO_TAGLINE_LEN * 25 + 450;
    const timer = window.setTimeout(() => setTaglineSettled(true), totalMs);
    return () => window.clearTimeout(timer);
  }, []);

  // Predictable Android hardware Back button & iOS swipe-back handling for Jury Speed Demo
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const isJuryHash =
        window.location.hash === '#jury-speed-demo' ||
        Boolean((event.state as { veridexJuryDemo?: boolean } | null)?.veridexJuryDemo);
      setJuryDemoOpen(isJuryHash);
      if (!isJuryHash) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleHeroSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenAuth('CREATE_ACCOUNT', heroEmail.trim());
  };

  const handleOpenJuryDemo = () => {
    if (window.location.hash !== '#jury-speed-demo') {
      window.history.pushState({ veridexJuryDemo: true }, '', '#jury-speed-demo');
    }
    setJuryDemoOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseJuryDemo = () => {
    setJuryDemoOpen(false);
    if (window.location.hash === '#jury-speed-demo') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToVideo = () => {
    videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const [activeChapter, setActiveChapter] = useState<0 | 1 | 2 | 3>(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [autoAuditClean, setAutoAuditClean] = useState(false);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const scenarioTheaterRef = useRef<HTMLDivElement | null>(null);

  // Option C Bottom-Center Morphing Pill -> Elevated 4-Item Floating Capsule Navbar (Mobile < 768px)
  const [mobileNavExpanded, setMobileNavExpanded] = useState(false);
  const [mobileNavVisible, setMobileNavVisible] = useState(true);
  const [mobileScrollPct, setMobileScrollPct] = useState(25);
  const [activeLandingNav, setActiveLandingNav] = useState<'overview' | 'flow' | 'test' | 'escrow'>('overview');
  const lastScrollYRef = useRef(0);
  const mobileNavContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileNavExpanded) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        mobileNavContainerRef.current &&
        !mobileNavContainerRef.current.contains(e.target as Node)
      ) {
        setMobileNavExpanded(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [mobileNavExpanded]);

  const STORY_CHAPTERS = [
    {
      id: 0 as const,
      num: '01',
      title: 'Freeze INR Vault',
      mobileLabel: '01 Freeze Vault',
    },
    {
      id: 1 as const,
      num: '02',
      title: 'Push GitHub PR',
      mobileLabel: '02 Push Git PR',
    },
    {
      id: 2 as const,
      num: '03',
      title: '5-Layer AST Audit',
      mobileLabel: '03 AI AST Audit',
    },
    {
      id: 3 as const,
      num: '04',
      title: 'Instant UPI & ZIP Unlock',
      mobileLabel: '04 UPI & Unlock',
    },
  ];

  // Automatic 2.2s oscillation between Broken Code (Blocked ₹0) and Clean Code (100% Verified) inside Stage 03
  useEffect(() => {
    const timer = window.setInterval(() => {
      setAutoAuditClean((prev) => !prev);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  // True 60fps Cursor-style scroll progress listener across the 260vh sticky track (0.00 -> 1.00) + Mobile Pill Hide/Show
  useEffect(() => {
    let rafId: number | null = null;

    let initializedScroll = false;

    const updateScrollState = () => {
      rafId = null;
      const currentY = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const docPct = Math.min(100, Math.max(15, Math.round((currentY / maxScroll) * 100)));
      setMobileScrollPct(currentY < 24 ? 25 : docPct);

      if (!initializedScroll) {
        // On initial page entry, always show the bottom-center menu button
        initializedScroll = true;
        lastScrollYRef.current = currentY;
        setMobileNavVisible(true);
      } else {
        const delta = currentY - lastScrollYRef.current;
        if (currentY < 64) {
          setMobileNavVisible(true);
          setActiveLandingNav('overview');
        } else if (delta > 12) {
          // Only hide when actively scrolling down toward the bottom
          setMobileNavVisible(false);
          setMobileNavExpanded(false);
          lastScrollYRef.current = currentY;
        } else if (delta < -6) {
          // Show again when scrolling up
          setMobileNavVisible(true);
          lastScrollYRef.current = currentY;
        }
      }

      const track = scrollTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const scrollableDistance = Math.max(1, rect.height - viewportH);
      const scrolled = -rect.top;
      const p = Math.max(0, Math.min(1, scrolled / scrollableDistance));

      setScrollProgress(p);
      const nextChapter: 0 | 1 | 2 | 3 =
        p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3;
      setActiveChapter(nextChapter);
      if (rect.top <= viewportH * 0.45 && rect.bottom >= viewportH * 0.35) {
        setActiveLandingNav('flow');
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateScrollState);
      }
    };

    updateScrollState();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleScrollToChapter = (chapterIndex: 0 | 1 | 2 | 3) => {
    const track = scrollTrackRef.current;
    if (!track) {
      setActiveChapter(chapterIndex);
      return;
    }
    const rect = track.getBoundingClientRect();
    const trackTopDoc = window.scrollY + rect.top;
    const viewportH = window.innerHeight || 800;
    const scrollableDistance = Math.max(1, rect.height - viewportH);
    const targetProgress = chapterIndex * 0.25 + 0.08;
    window.scrollTo({
      top: trackTopDoc + scrollableDistance * targetProgress,
      behavior: 'smooth',
    });
  };

  if (juryDemoOpen) {
    return (
      <ZeroLoginProofSandbox
        onBack={handleCloseJuryDemo}
        onStartFullContract={() => {
          handleCloseJuryDemo();
          onOpenAuth('CREATE_ACCOUNT');
        }}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] max-w-[100vw] bg-[#F7F5EE] text-[#132019] flex flex-col selection:bg-[#146C4E] selection:text-white font-sans">
      {/* EDITORIAL NAVIGATION: Veridex: Contracts & Escrow + section links + Sign in & Start Escrow */}
      <header className="sticky top-0 z-40 w-full bg-[#F7F5EE]/95 backdrop-blur-md border-b border-[#E6E2D6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-4 lg:gap-8 min-w-0">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2.5 cursor-pointer group shrink-0 min-w-0"
            >
              <VeridexLogo size="sm" theme="light" showWordmark={false} className="group-hover:opacity-85 transition-opacity shrink-0" />
              <span className="font-editorial text-lg sm:text-2xl font-medium text-[#132019] tracking-tight truncate">
                Veridex<span className="hidden lg:inline">: Contracts &amp; Escrow</span>
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm text-[#3D4D44] font-normal">
              <button
                type="button"
                onClick={scrollToVideo}
                className="hover:text-[#132019] transition-colors cursor-pointer whitespace-nowrap"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="hover:text-[#132019] transition-colors cursor-pointer whitespace-nowrap"
              >
                Clients
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="hover:text-[#132019] transition-colors cursor-pointer whitespace-nowrap"
              >
                Developers
              </button>
              <button
                type="button"
                onClick={scrollToVideo}
                className="hover:text-[#132019] transition-colors cursor-pointer whitespace-nowrap"
              >
                Verification
              </button>
            </nav>
          </div>

          {/* Quiet text link for Sign in + 1 Deep Forest Emerald primary button */}
          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('SIGN_IN')}
              className="text-sm font-normal text-[#3D4D44] hover:text-[#132019] transition-colors cursor-pointer whitespace-nowrap px-1 py-2"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('CREATE_ACCOUNT')}
              className="px-3.5 sm:px-4 py-2 min-h-[38px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              Start Escrow
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: ARCHITECTURAL SPLIT HERO (Left: Editorial Serif Headline, Tagline & Email CTA; Right/Mobile-Below: Live 3D Verification Node Mesh) */}
      <section className="relative w-full overflow-hidden bg-[#F7F5EE] border-b border-[#E6E2D6]">
        {/* Animated Multi-Line Diagonal Architectural SVG Background with Center Readability Mask */}
        <ArchitecturalHeroBackground />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* LEFT COLUMN (Cols 1-6): Main Headline, Letter-by-Letter Animated Tagline & Work Email CTA */}
            <div className="lg:col-span-6 space-y-6 text-left min-w-0">
              <h1 className="font-editorial text-3xl sm:text-5xl lg:text-[50px] font-medium tracking-[-0.02em] text-[#132019] leading-[1.08] text-balance">
                Get paid automatically when your code passes verification
              </h1>

              {/* Single-Line Letter-by-Letter Animated Tagline (Strictly constrained inside left column so it never overlaps 3D box) */}
              <p
                aria-label={HERO_TAGLINE}
                className="max-w-full overflow-hidden text-xs sm:text-[13px] font-medium tracking-[-0.01em] text-[#132019]/90 leading-relaxed whitespace-normal break-words"
              >
                {HERO_TAGLINE_WORDS.map((wordObj, wIdx) => (
                  <React.Fragment key={`${wordObj.word}-${wIdx}`}>
                    <span className="inline-block whitespace-nowrap" aria-hidden="true">
                      {wordObj.chars.map((char, cIdx) => {
                        const globalIdx = wordObj.startIdx + cIdx;
                        const isAccent = char === '•' || char === '₹';
                        return (
                          <motion.span
                            key={globalIdx}
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.22,
                              delay: globalIdx * 0.025,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={`inline-block ${
                              isAccent
                                ? 'text-[#146C4E] font-semibold drop-shadow-[0_0_6px_rgba(20,108,78,0.28)]'
                                : ''
                            }`}
                          >
                            {char}
                          </motion.span>
                        );
                      })}
                    </span>
                    {wIdx < HERO_TAGLINE_WORDS.length - 1 ? ' ' : null}
                  </React.Fragment>
                ))}
                {!taglineSettled && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: [1, 0.25, 1] }}
                    transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-block w-[2px] h-[0.95em] ml-0.5 align-[-0.12em] bg-[#146C4E] shadow-[0_0_8px_rgba(20,108,78,0.55)]"
                  />
                )}
              </p>

              {/* Work Email Input + Start Escrow CTA + Dedicated 45-Sec Jury Live Speed Demo Trigger */}
              <div className="pt-1 max-w-lg space-y-3">
                <form onSubmit={handleHeroSignUp}>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="email"
                      value={heroEmail}
                      onChange={(e) => setHeroEmail(e.target.value)}
                      placeholder="Work email"
                      aria-label="Work email"
                      className="w-full min-w-0 sm:flex-1 min-h-[44px] h-11 px-3.5 rounded-xl bg-white border border-[#D8D4C7] text-base sm:text-sm text-[#132019] placeholder:text-[#64746B] focus:outline-none focus:border-[#146C4E] shadow-2xs transition-colors"
                    />
                    <button
                      type="submit"
                      className="w-full sm:w-auto min-h-[44px] h-11 px-6 rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-sm font-semibold text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer shadow-[0_2px_6px_rgba(20,108,78,0.22)]"
                    >
                      Start Escrow
                    </button>
                  </div>
                </form>

                <button
                  type="button"
                  data-testid="launch-jury-speed-demo-btn"
                  onClick={handleOpenJuryDemo}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#123126] hover:bg-[#1B4636] text-white text-xs sm:text-sm font-semibold text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer shadow-sm border border-[#146C4E]/45"
                >
                  ⚡ 45-Sec Jury Live Test (Verify Code &amp; Print Payout Receipt)
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN (Cols 7-12) & COMPACT MOBILE HERO SHOWCASE: Interactive 3D Verification Node Mesh */}
            <div className="lg:col-span-6 w-full max-w-[460px] sm:max-w-[560px] lg:max-w-none mx-auto min-w-0">
              <InteractiveEscrowPipeline3D />
            </div>
          </div>

          {/* SIGNATURE VAULT SUMMARY + 2-COLUMN CONTRACT & ESCROW PREVIEW (Matches image_06a832f0.png on Laptop & Mobile) */}
          <div className="mt-10 sm:mt-12 space-y-5">
            <div className="veridex-vault-hero rounded-2xl p-5 sm:p-6 text-white">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-xs sm:text-sm font-medium text-white/90 tracking-tight">
                  Vault Summary
                </span>
                <VeridexLogo size="sm" theme="dark" showWordmark className="shrink-0" />
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                  ₹8,500
                </span>
                <span className="text-base sm:text-xl font-normal text-[#B8D8C9]">
                  Locked
                </span>
              </div>
              <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CFE6DC]">
                <span className="font-mono break-all sm:truncate">
                  UPI ID: yusuff.a968-1@okhdfcbank
                </span>
                <button
                  type="button"
                  onClick={handleOpenJuryDemo}
                  className="text-xs font-medium text-[#A7F3D0] hover:text-white underline-offset-4 hover:underline cursor-pointer"
                >
                  Verify Live Repository &rarr;
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019] leading-snug">
                      Core Payment Gateway &amp; OAuth2 Microservice Contract
                    </h2>
                    <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#146C4E] text-xs font-semibold shrink-0">
                      Active
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs sm:text-sm text-[#132019]">
                    <li className="flex items-center gap-2">
                      <span className="text-[#146C4E] font-bold">&bull;</span>
                      <span>Audit Log</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-[#146C4E] font-bold">&bull;</span>
                      <span>Contract PDF</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#E6E2D6] flex items-center justify-between gap-3">
                  <span className="text-xl sm:text-2xl font-semibold text-[#132019] tabular-nums">
                    ₹2,275.00
                  </span>
                  <div className="flex -space-x-2 overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80"
                      alt="Developer"
                      referrerPolicy="no-referrer"
                      className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    />
                    <img
                      src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=80"
                      alt="Client"
                      referrerPolicy="no-referrer"
                      className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019]">
                    Escrow &amp; Payouts
                  </h2>
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-2 text-[#3D4D44]">
                      <span>Escrow Details</span>
                      <span className="font-semibold text-[#132019] tabular-nums">₹2,500.00</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E6E2D6]">
                      <span className="text-base sm:text-lg font-semibold text-[#132019] tabular-nums">
                        ₹2,275.00
                      </span>
                      <span className="font-mono text-xs text-[#3D4D44]">yusuff.a968-1</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[#3D4D44]">
                      <span>Freeze Request</span>
                      <span className="font-semibold text-[#132019]">Veridex Vault</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                  className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold text-center shadow-xs transition-colors cursor-pointer"
                >
                  Freeze ₹2,500.00 into Veridex Vault
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: CURSOR-STYLE SCROLL-LINKED LEFT/RIGHT MORPHING STAGE (LAPTOP & MOBILE) + AUTOMATIC 3-SCENARIO VISUAL THEATER */}
      <section
        ref={videoSectionRef}
        className="w-full bg-[#F7F5EE] px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto">
          {/* PART 1: TALL SCROLL-TRACK CONTAINER (min-h-[260vh]) WITH STICKY VIEWPORT STAGE */}
          <div ref={scrollTrackRef} className="min-h-[260vh] relative">
            <div className="sticky top-14 sm:top-16 h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] flex items-center py-4 sm:py-8">
              {/* Same Scroll-Driven Split on Both Mobile (col-span-4 / col-span-8) and Laptop (lg:col-span-5 / lg:col-span-7) */}
              <div className="w-full grid grid-cols-12 gap-3 sm:gap-6 lg:gap-10 items-center">
                {/* LEFT COLUMN: Scroll-Linked Step Rail (Mobile: col-span-4 bold labels only, zero extra spans; Laptop: lg:col-span-5) */}
                <div className="col-span-4 lg:col-span-5 space-y-4 lg:space-y-7 text-left min-w-0">
                  {/* Headline visible on Laptop */}
                  <div className="hidden lg:block space-y-2">
                    <div className="text-xs font-mono uppercase tracking-widest text-[#059669]">
                      Autonomous Escrow Architecture
                    </div>
                    <h2 className="text-3xl xl:text-4xl font-bold tracking-[-0.025em] text-[#0F172A] leading-[1.12] text-balance">
                      Code verified by AI. Rupees released by math.
                    </h2>
                  </div>

                  {/* Vertical Step Rail with Continuous Scroll-Filled Emerald Progress Line */}
                  <div className="relative pl-3 sm:pl-5 space-y-2.5 sm:space-y-3.5">
                    {/* Continuous Vertical Track + Scroll-Filled Emerald Progress Line */}
                    <div className="absolute left-0 top-1 bottom-1 w-1 sm:w-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="w-full bg-[#059669] transition-all duration-75"
                        style={{ height: `${Math.round(scrollProgress * 100)}%` }}
                      />
                    </div>

                    {STORY_CHAPTERS.map((chapter) => {
                      const isActive = activeChapter === chapter.id;
                      return (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => handleScrollToChapter(chapter.id)}
                          className={`w-full min-h-[48px] sm:min-h-[60px] lg:min-h-[68px] px-2.5 sm:px-4 lg:px-5 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl text-left transition-all duration-300 cursor-pointer flex items-center ${
                            isActive
                              ? 'bg-white shadow-sm border border-slate-200/90 text-[#0F172A] scale-[1.02] opacity-100'
                              : 'bg-transparent border border-transparent text-[#0F172A] opacity-35 hover:opacity-70'
                          }`}
                        >
                          <strong className="block text-sm sm:text-lg md:text-xl lg:text-2xl xl:text-[26px] font-bold tracking-tight leading-snug break-words">
                            {chapter.num} · {chapter.title}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT COLUMN: Pinned Morphing Visual Canvas (Mobile: col-span-8, Laptop: lg:col-span-7) */}
                <div className="col-span-8 lg:col-span-7 min-w-0">
                  <div className="min-h-[300px] sm:min-h-[390px] lg:min-h-[440px] rounded-2xl sm:rounded-3xl bg-[#0F172A] p-4 sm:p-8 lg:p-10 relative overflow-hidden shadow-2xl border border-white/10 flex flex-col justify-between">
                    {/* Ambient Studio Lighting */}
                    <div
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                        activeChapter === 2 && !autoAuditClean
                          ? 'bg-[radial-gradient(circle_at_50%_50%,rgba(225,29,72,0.22),transparent_68%)]'
                          : 'bg-[radial-gradient(circle_at_50%_50%,rgba(16,185,129,0.22),transparent_68%)]'
                      }`}
                    />

                    {/* Top Minimal Stage Header (No manual toggles, no extra span clutter) */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <strong className="text-xs sm:text-sm font-mono font-bold text-[#6EE7B7]">
                        {STORY_CHAPTERS[activeChapter].num} · {STORY_CHAPTERS[activeChapter].title}
                      </strong>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        0{activeChapter + 1} / 04
                      </div>
                    </div>

                    {/* CENTER-STAGE AUTOMATICALLY MORPHING SVG SCULPTURE */}
                    <div className="relative z-10 my-auto py-4 sm:py-6 flex items-center justify-center">
                      {/* STAGE 01 (Scroll 0.00 - 0.25): Freeze INR Vault */}
                      {activeChapter === 0 && (
                        <motion.div
                          key="scroll-stage-01"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full max-w-md flex flex-col items-center gap-5"
                        >
                          <svg
                            viewBox="0 0 360 150"
                            className="w-full h-auto overflow-visible"
                            role="img"
                            aria-label="Client Rupees flowing into the Veridex INR Escrow Vault"
                          >
                            {/* Client ₹ Node */}
                            <rect
                              x="16"
                              y="43"
                              width="64"
                              height="64"
                              rx="18"
                              fill="rgba(255,255,255,0.06)"
                              stroke="rgba(255,255,255,0.2)"
                              strokeWidth="2"
                            />
                            <text
                              x="48"
                              y="83"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="26"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight="800"
                            >
                              ₹
                            </text>

                            {/* Energy Conduit Track */}
                            <line
                              x1="88"
                              y1="75"
                              x2="218"
                              y2="75"
                              stroke="rgba(255,255,255,0.14)"
                              strokeWidth="5"
                              strokeLinecap="round"
                            />
                            <motion.line
                              x1="88"
                              y1="75"
                              x2="218"
                              y2="75"
                              stroke="#10B981"
                              strokeWidth="5"
                              strokeLinecap="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: [0.15, 1, 0.15] }}
                              transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
                            />
                            {/* Streaming Rupee Orb */}
                            <motion.circle
                              r="7"
                              cy="75"
                              fill="#6EE7B7"
                              animate={{ cx: [92, 212] }}
                              transition={{ duration: 1.5, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
                            />

                            {/* Rotating Vault Ring + QR Core */}
                            <g transform="translate(285, 75)">
                              <motion.circle
                                r="56"
                                fill="none"
                                stroke="rgba(16,185,129,0.45)"
                                strokeWidth="2.5"
                                strokeDasharray="8 6"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                              />
                              <rect
                                x="-38"
                                y="-38"
                                width="76"
                                height="76"
                                rx="20"
                                fill="#064E3B"
                                stroke="#10B981"
                                strokeWidth="3"
                              />
                              {/* Vector QR Core */}
                              <path
                                d="M-18 -18h14v14h-14v-14zm4 4v6h6v-6h-6zm18 -4h14v14h-14v-14zm4 4v6h6v-6h-6zM-18 4h14v14h-14v-14zm4 4v6h6v-6h-6zm18 -4h6v6h-6v-6zm8 0h6v6h-6v-6zm-8 8h6v6h-6v-6zm8 0h6v6h-6v-6z"
                                fill="#6EE7B7"
                              />
                            </g>
                          </svg>

                          <div className="px-4 py-1.5 rounded-full bg-[#059669]/20 border border-[#10B981]/50 text-xs sm:text-sm font-mono font-bold text-[#6EE7B7]">
                            🔒 ₹25,000 Frozen
                          </div>
                        </motion.div>
                      )}

                      {/* STAGE 02 (Scroll 0.25 - 0.50): Push GitHub PR */}
                      {activeChapter === 1 && (
                        <motion.div
                          key="scroll-stage-02"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full max-w-md flex flex-col items-center gap-5"
                        >
                          <svg
                            viewBox="0 0 380 130"
                            className="w-full h-auto overflow-visible"
                            role="img"
                            aria-label="Git commit branch merging into main"
                          >
                            {/* Main Branch Track */}
                            <line
                              x1="28"
                              y1="95"
                              x2="352"
                              y2="95"
                              stroke="rgba(255,255,255,0.18)"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                            />
                            {/* Curved Feature Branch Merging into Main */}
                            <motion.path
                              d="M 68 95 C 110 95, 128 28, 190 28 C 252 28, 270 95, 312 95"
                              fill="none"
                              stroke="#10B981"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                            />
                            {/* Traveling Commit Orb */}
                            <motion.circle
                              r="7"
                              fill="#6EE7B7"
                              animate={{
                                cx: [68, 190, 312],
                                cy: [95, 28, 95],
                              }}
                              transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
                            />
                            <circle cx="68" cy="95" r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="3" />
                            <circle cx="190" cy="28" r="8" fill="#10B981" />
                            <circle cx="312" cy="95" r="9" fill="#10B981" stroke="#6EE7B7" strokeWidth="3" />
                          </svg>

                          {/* 3 Floating Glass File-Type Cubes (.tsx, .ts, .sql) */}
                          <div className="flex items-center justify-center gap-3 sm:gap-4">
                            {['.tsx', '.ts', '.sql'].map((ext) => (
                              <div
                                key={ext}
                                className="px-3.5 sm:px-4 py-2 rounded-2xl bg-white/[0.08] border border-white/15 text-xs sm:text-sm font-mono font-bold text-[#6EE7B7] shadow-lg"
                              >
                                {ext}
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* STAGE 03 (Scroll 0.50 - 0.75): 5-Layer AST Audit (Automatic Broken -> Clean Loop) */}
                      {activeChapter === 2 && (
                        <motion.div
                          key={`scroll-stage-03-${autoAuditClean ? 'clean' : 'broken'}`}
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full max-w-md flex flex-col items-center gap-5"
                        >
                          {/* Visual Vector Code Block with Automatic Sweeping Laser Beam */}
                          <div className="relative w-full max-w-[260px] sm:max-w-xs rounded-2xl bg-slate-900/90 border border-white/15 p-4 sm:p-5 space-y-3 overflow-hidden">
                            <motion.div
                              animate={{ y: ['0%', '340%', '0%'] }}
                              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                              className={`pointer-events-none absolute left-0 right-0 h-1 ${
                                autoAuditClean
                                  ? 'bg-[#10B981] shadow-[0_0_16px_#10B981]'
                                  : 'bg-rose-500 shadow-[0_0_16px_#F43F5E]'
                              }`}
                            />
                            <div className="h-2.5 w-3/4 rounded-full bg-emerald-400/40" />
                            <div className="h-2.5 w-5/6 rounded-full bg-emerald-400/40" />
                            <div
                              className={`h-3 rounded-full transition-colors duration-300 ${
                                autoAuditClean ? 'w-2/3 bg-emerald-400/60' : 'w-full bg-rose-500'
                              }`}
                            />
                            <div className="h-2.5 w-1/2 rounded-full bg-emerald-400/40" />
                          </div>

                          {/* Automatic Status Verdict Pill */}
                          <div
                            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-mono font-bold border transition-colors duration-300 ${
                              autoAuditClean
                                ? 'bg-[#059669]/20 border-[#10B981]/50 text-[#6EE7B7]'
                                : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                            }`}
                          >
                            {autoAuditClean ? '✓ 100% AST Verified' : '✕ Stub Blocked · ₹0'}
                          </div>
                        </motion.div>
                      )}

                      {/* STAGE 04 (Scroll 0.75 - 1.00): Instant UPI & ZIP Unlock */}
                      {activeChapter === 3 && (
                        <motion.div
                          key="scroll-stage-04"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full max-w-md flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6"
                        >
                          {/* Physical Thermal Receipt Card Sliding Out */}
                          <div className="w-40 sm:w-48">
                            <div className="h-2.5 rounded-t-full bg-slate-700 border border-white/15" />
                            <motion.div
                              initial={{ y: -14 }}
                              animate={{ y: 0 }}
                              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                              className="mx-1.5 p-3.5 sm:p-4 rounded-b-2xl bg-white text-[#0F172A] shadow-xl border-t-2 border-dashed border-slate-300 text-center space-y-1"
                            >
                              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                                UPI RECEIPT
                              </div>
                              <div className="text-xs sm:text-sm font-mono font-bold text-[#059669]">
                                +₹25,000 Paid ✓
                              </div>
                            </motion.div>
                          </div>

                          {/* 3D Vector .ZIP Cube Unlocked */}
                          <div className="flex flex-col items-center gap-2">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#059669] to-[#047857] border border-[#6EE7B7]/50 shadow-[0_0_30px_rgba(16,185,129,0.35)] flex flex-col items-center justify-center text-white">
                              <svg className="w-6 h-6 sm:w-7 sm:h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                              </svg>
                              <strong className="text-[10px] font-mono font-bold">.ZIP</strong>
                            </div>
                            <div className="px-3 py-1 rounded-full bg-[#059669]/20 border border-[#10B981]/50 text-xs font-mono font-bold text-[#6EE7B7]">
                              🔓 Code Unlocked
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </div>

                    {/* Bottom Scroll Progress Indicator Bar */}
                    <div className="relative z-10 flex items-center gap-2 pt-3 border-t border-white/10">
                      {STORY_CHAPTERS.map((ch) => (
                        <div
                          key={ch.id}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            activeChapter === ch.id
                              ? 'flex-1 bg-[#10B981]'
                              : 'w-3 sm:w-5 bg-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* PART 2: 100% AUTOMATIC 3-SCENARIO LOOPING VISUAL THEATER */}
          <div ref={scenarioTheaterRef} className="py-12 sm:py-16">
            <VeridexShowcasePlayer
              onGetStarted={() => onOpenAuth('CREATE_ACCOUNT')}
              onLaunchJuryDemo={handleOpenJuryDemo}
            />
          </div>
        </div>
      </section>

      {/* SECTION 3: GLOBAL UNIFIED SITE FOOTER */}
      <SiteFooter onNavigateAuth={(mode) => onOpenAuth(mode)} variant="light" />

      {/* MOBILE BOTTOM-CENTER CIRCULAR MENU BUTTON -> ELEVATED 4-ITEM FLOATING CAPSULE NAVBAR (Positioned above the bottom-left Embarko badge so neither overlaps) */}
      <div
        ref={mobileNavContainerRef}
        className={`md:hidden fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center pointer-events-none px-3 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileNavVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-32 opacity-0'
        }`}
      >
        {/* EXPANDED 4-ITEM ELEVATED FLOATING CAPSULE NAVBAR (Appears slightly above the circular bottom-center button when triggered) */}
        <div
          data-testid="landing-mobile-floating-4-navbar"
          aria-hidden={!mobileNavExpanded}
          className={`w-full max-w-[358px] mb-3 rounded-full bg-[#E5E7EB]/95 backdrop-blur-2xl border border-white/85 shadow-[0_18px_42px_rgba(15,23,42,0.22),0_4px_12px_rgba(15,23,42,0.08)] p-1.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-bottom ${
            mobileNavExpanded
              ? 'pointer-events-auto scale-100 opacity-100 translate-y-0'
              : 'pointer-events-none scale-75 opacity-0 translate-y-6 h-0 mb-0 p-0 overflow-hidden border-0'
          }`}
        >
          <div className="grid grid-cols-4 gap-1 items-center">
            {[
              {
                id: 'overview' as const,
                label: 'Overview',
                action: () => {
                  setActiveLandingNav('overview');
                  setMobileNavExpanded(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
                icon: (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M9 15l2 2 4-4" />
                  </svg>
                ),
              },
              {
                id: 'flow' as const,
                label: 'How It Works',
                action: () => {
                  setActiveLandingNav('flow');
                  setMobileNavExpanded(false);
                  scrollToVideo();
                },
                icon: (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                    <rect x="3" y="3" width="7" height="7" rx="1.75" />
                    <rect x="14" y="3" width="7" height="7" rx="1.75" />
                    <rect x="3" y="14" width="7" height="7" rx="1.75" />
                    <rect x="14" y="14" width="7" height="7" rx="1.75" />
                  </svg>
                ),
              },
              {
                id: 'test' as const,
                label: '45s Test',
                action: () => {
                  setActiveLandingNav('test');
                  setMobileNavExpanded(false);
                  handleOpenJuryDemo();
                },
                icon: (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                ),
              },
              {
                id: 'escrow' as const,
                label: 'Escrow',
                action: () => {
                  setActiveLandingNav('escrow');
                  setMobileNavExpanded(false);
                  onOpenAuth('CREATE_ACCOUNT');
                },
                icon: (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                    <circle cx="12" cy="12" r="9" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                  </svg>
                ),
              },
            ].map((item) => {
              const isActive = activeLandingNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`min-w-0 min-h-[52px] py-1.5 px-1 rounded-full flex flex-col items-center justify-center gap-0.5 transition-all duration-200 cursor-pointer active:scale-95 ${
                    isActive
                      ? 'bg-white/95 text-[#0F172A] shadow-[0_2px_10px_rgba(15,23,42,0.1)] font-bold'
                      : 'text-[#4B5563] hover:text-[#111827] font-medium'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#4B5563]'
                    }`}
                  >
                    {item.icon}
                  </div>
                  <span className="text-[10.5px] leading-tight truncate max-w-full px-1">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SOFT TACTILE CIRCULAR 2x2 GRID BUTTON AT BOTTOM-CENTER (Matches image_20a90cae.png) */}
        <button
          type="button"
          data-testid="landing-mobile-morphing-nav-pill"
          aria-expanded={mobileNavExpanded}
          aria-label={
            mobileNavExpanded
              ? 'Collapse 4-item navigation menu'
              : 'Expand 4-item navigation menu'
          }
          onClick={() => setMobileNavExpanded((prev) => !prev)}
          className={`pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer border ${
            mobileNavExpanded
              ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-[0_14px_30px_rgba(15,23,42,0.28)]'
              : 'bg-gradient-to-b from-[#F4F5F7] to-[#E5E7EB] text-[#4B5563] border-white/90 shadow-[0_10px_24px_rgba(15,23,42,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)]'
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85}>
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
          </svg>
        </button>
      </div>
    </div>
  );
}

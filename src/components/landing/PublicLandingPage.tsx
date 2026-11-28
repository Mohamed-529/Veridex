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
    <div className="min-h-[100dvh] bg-[#fafafa] text-[#171717] flex flex-col selection:bg-[#16a34a] selection:text-white font-sans">
      {/* QUIET NAVIGATION: Logo, section links, Sign in + Start Escrow */}
      <header className="sticky top-0 z-40 w-full bg-[#fafafa]/95 backdrop-blur-md border-b border-[#171717]/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-4 lg:gap-8 min-w-0">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center cursor-pointer group shrink-0"
            >
              <VeridexLogo size="sm" theme="light" showWordmark className="group-hover:opacity-85 transition-opacity" />
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm text-[#525252] font-normal">
              <button
                type="button"
                onClick={scrollToVideo}
                className="hover:text-[#171717] transition-colors cursor-pointer whitespace-nowrap"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="hover:text-[#171717] transition-colors cursor-pointer whitespace-nowrap"
              >
                Clients
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="hover:text-[#171717] transition-colors cursor-pointer whitespace-nowrap"
              >
                Developers
              </button>
              <button
                type="button"
                onClick={scrollToVideo}
                className="hover:text-[#171717] transition-colors cursor-pointer whitespace-nowrap"
              >
                Verification
              </button>
            </nav>
          </div>

          {/* Quiet text link for Sign in + 1 primary button */}
          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('SIGN_IN')}
              className="text-sm font-normal text-[#525252] hover:text-[#171717] transition-colors cursor-pointer whitespace-nowrap px-1 py-2"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('CREATE_ACCOUNT')}
              className="px-3 sm:px-4 py-2 min-h-[38px] rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              Start Escrow
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: ARCHITECTURAL SPLIT HERO (Left: Headline, Single-Line Animated Tagline & Email CTA; Right/Mobile-Below: Live 3D Verification Node Mesh) */}
      <section className="relative w-full overflow-hidden bg-[#F8F9FA] border-b border-[#102A24]/[0.08]">
        {/* Animated Multi-Line Diagonal Architectural SVG Background with Center Readability Mask */}
        <ArchitecturalHeroBackground />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* LEFT COLUMN (Cols 1-6): Main Headline, Letter-by-Letter Animated Tagline & Work Email CTA */}
            <div className="lg:col-span-6 space-y-6 text-left min-w-0">
              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.03em] text-[#0F172A] leading-[1.06] text-balance">
                Get paid automatically when your code passes verification
              </h1>

              {/* Single-Line Letter-by-Letter Animated Tagline (25ms stagger per character) */}
              <p
                aria-label={HERO_TAGLINE}
                className="text-xs sm:text-[13px] lg:text-[12.5px] xl:text-[13.5px] font-medium tracking-[-0.01em] text-[#102A24]/90 leading-relaxed whitespace-normal lg:whitespace-nowrap"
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
                                ? 'text-[#059669] font-semibold drop-shadow-[0_0_6px_rgba(5,150,105,0.28)]'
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
                    className="inline-block w-[2px] h-[0.95em] ml-0.5 align-[-0.12em] bg-[#059669] shadow-[0_0_8px_rgba(5,150,105,0.55)]"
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
                      className="w-full min-w-0 sm:flex-1 min-h-[44px] h-11 px-3.5 rounded-[10px] bg-white border border-[#102A24]/18 text-base sm:text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#059669] shadow-2xs transition-colors"
                    />
                    <button
                      type="submit"
                      className="w-full sm:w-auto min-h-[44px] h-11 px-6 rounded-[10px] bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer shadow-[0_2px_6px_rgba(5,150,105,0.22)]"
                    >
                      Start Escrow
                    </button>
                  </div>
                </form>

                <button
                  type="button"
                  data-testid="launch-jury-speed-demo-btn"
                  onClick={handleOpenJuryDemo}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer shadow-sm border border-[#059669]/35"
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
        </div>
      </section>

      {/* SECTION 2: 4-STEP PROTOCOL & 30-SECOND INTERACTIVE PIPELINE */}
      <section
        ref={videoSectionRef}
        className="w-full bg-[#fafafa] py-16 sm:py-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          {/* 4-Step Protocol Grid (16px cards, 8% hairline, sentence case) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                num: '01',
                title: 'Lock milestone budget',
                desc: 'Client pre-authorizes the milestone amount in a 29-day non-custodial hold',
              },
              {
                num: '02',
                title: 'Push GitHub PR & commit',
                desc: 'Developer ships the feature and submits repository, PR diff, and commit SHA',
              },
              {
                num: '03',
                title: 'Deep source & CI audit',
                desc: 'Evidence, risk, and policy engines inspect actual source files and test coverage',
              },
              {
                num: '04',
                title: 'Sign off & unlock code',
                desc: 'Client approves payout capture, unlocking the repository and 45-day support',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-2xl bg-white border border-[#171717]/[0.08] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#737373] tabular-nums">
                    Step {step.num}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                </div>
                <h3 className="text-base font-medium text-[#171717]">{step.title}</h3>
                <p className="text-xs text-[#525252] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#737373]">
                  30-second interactive pipeline
                </div>
                <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#171717] mt-1">
                  From contract lock to ₹ settlement receipt
                </h2>
              </div>
              <p className="text-xs text-[#737373] font-mono">
                Click any chapter to inspect the workflow
              </p>
            </div>

            <VeridexShowcasePlayer onGetStarted={() => onOpenAuth('CREATE_ACCOUNT')} />
          </div>
        </div>
      </section>

      {/* SECTION 3: GLOBAL UNIFIED SITE FOOTER */}
      <SiteFooter onNavigateAuth={(mode) => onOpenAuth(mode)} variant="light" />
    </div>
  );
}

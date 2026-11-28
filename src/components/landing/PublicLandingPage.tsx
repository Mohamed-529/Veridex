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

  const [activeGateCycle, setActiveGateCycle] = useState(0);
  const [scrollConduitPct, setScrollConduitPct] = useState(25);
  const gatesGridRef = useRef<HTMLDivElement | null>(null);

  // Looping 2.6s micro-UI phase ticker so every Gate card runs a live fiduciary choreography
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveGateCycle((prev) => (prev + 1) % 2);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  // Scroll-linked emerald progress conduit across the 4 Gates
  useEffect(() => {
    const updateScrollConduit = () => {
      const el = gatesGridRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.85 - rect.top) / Math.max(240, rect.height + vh * 0.35);
      const clamped = Math.max(18, Math.min(100, Math.round(raw * 100)));
      setScrollConduitPct(clamped);
    };
    updateScrollConduit();
    window.addEventListener('scroll', updateScrollConduit, { passive: true });
    window.addEventListener('resize', updateScrollConduit);
    return () => {
      window.removeEventListener('scroll', updateScrollConduit);
      window.removeEventListener('resize', updateScrollConduit);
    };
  }, []);

  const LEDGER_TAPE_TOKENS = [
    'SHA-256 COMMIT PROVENANCE',
    'AST ZERO-STUB & ZERO-TODO GATE',
    'LINE-BY-LINE PR DIFF AUDIT',
    '0 CRITICAL / HIGH CVE SHIELD',
    'NON-CUSTODIAL INR VAULT (yusuff.a968-1@okhdfcbank)',
    '12-DIGIT NPCI UTR VERIFICATION',
    'BILATERAL CLIENT ⇄ DEVELOPER LEDGER',
    '45-DAY POST-SETTLEMENT WARRANTY',
  ];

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

      {/* LIVE CRYPTOGRAPHIC & ESCROW LEDGER TAPE (RIGHT BELOW THE HERO) */}
      <div
        aria-label="Live Cryptographic and Escrow Ledger Tape"
        className="w-full bg-[#0F172A] text-[#F8FAFC] border-y border-white/10 py-2.5 overflow-hidden"
      >
        <motion.div
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
          className="flex items-center gap-7 whitespace-nowrap w-max px-4"
        >
          {[...LEDGER_TAPE_TOKENS, ...LEDGER_TAPE_TOKENS].map((token, idx) => (
            <div
              key={`${token}-${idx}`}
              className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-wider text-[#E2E8F0] tabular-nums"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
              <span>{token}</span>
              <span className="text-white/25 pl-4" aria-hidden="true">
                /
              </span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* SECTION 2: SCROLL-LINKED 4-GATE FIDUCIARY PROTOCOL & BILATERAL SPOTLIGHT SIMULATOR */}
      <section
        ref={videoSectionRef}
        className="w-full bg-[#FAFAFA] py-14 sm:py-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          {/* Scroll-Reactive 4-Gate Protocol Header + Emerald Progress Conduit */}
          <div ref={gatesGridRef} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#059669] tabular-nums">
                  4-Gate Fiduciary Escrow Choreography
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] mt-1">
                  Every rupee locked in vault until real source code passes audit
                </h2>
              </div>
              <div className="text-xs font-mono text-[#525252] tabular-nums">
                CONDUIT SYNC · {scrollConduitPct}% ACTIVE
              </div>
            </div>

            {/* Scroll-Reactive Emerald Progress Conduit Rail */}
            <div className="w-full h-1.5 rounded-full bg-[#0F172A]/[0.07] overflow-hidden">
              <div
                className="h-full bg-[#059669] transition-all duration-300"
                style={{ width: `${scrollConduitPct}%` }}
              />
            </div>

            {/* 4 Scroll-Linked Live Micro-UI Engine Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* GATE 01 CARD: Lock milestone budget in vault */}
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#171717]/[0.08] p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-3.5 min-w-0">
                <div className="h-[175px] rounded-xl bg-[#FAFAFA] border border-[#171717]/[0.08] p-3 flex flex-col justify-between overflow-hidden">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                    <span className="text-[#525252]">GATE 01 · PRE-WORK HOLD</span>
                    <span
                      className={`font-semibold transition-colors duration-300 ${
                        activeGateCycle === 1 ? 'text-[#059669]' : 'text-[#64748B]'
                      }`}
                    >
                      {activeGateCycle === 1 ? '🔒 FROZEN · 29d Hold' : 'OPEN · AWAITING UPI'}
                    </span>
                  </div>

                  {/* Animated Bilateral Transfer Rail */}
                  <div className="space-y-2 my-auto">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#0F172A] tabular-nums">
                      <span className="truncate">Client UPI (-₹25,000.00)</span>
                      <span className="text-[#059669] font-semibold">→ Vault</span>
                    </div>
                    <div className="relative h-2 rounded-full bg-[#0F172A]/10 overflow-hidden">
                      <motion.div
                        animate={{ x: ['-100%', '100%'] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
                        className="w-1/2 h-full rounded-full bg-[#059669]"
                      />
                    </div>
                    <div className="text-[10px] font-mono text-[#525252] truncate">
                      Veridex Vault: <span className="text-[#0F172A] font-semibold">yusuff.a968-1@okhdfcbank</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#171717]/[0.06] flex items-center justify-between text-[10px] font-mono tabular-nums">
                    <span className="text-[#059669] font-semibold">HOLD UTR: 419283746510</span>
                    <span className="text-[#525252]">NPCI 12-DIGIT</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                    Lock milestone budget in vault
                  </h3>
                  <p className="text-xs text-[#525252] leading-relaxed">
                    Client freezes ₹ into Veridex Vault via 12-digit Hold UTR before code begins.
                  </p>
                </div>
              </div>

              {/* GATE 02 CARD: Push GitHub PR & commit SHA */}
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#171717]/[0.08] p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-3.5 min-w-0">
                <div className="h-[175px] rounded-xl bg-[#FAFAFA] border border-[#171717]/[0.08] p-3 flex flex-col justify-between overflow-hidden">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                    <span className="text-[#525252]">GATE 02 · GIT INTAKE</span>
                    <span className="text-[#059669] font-semibold">
                      {activeGateCycle === 1 ? 'PR #14 · 3/3 Scope Mapped' : 'COMMIT efad80c → main'}
                    </span>
                  </div>

                  {/* Miniature Git Commit & Diff Stack */}
                  <div className="space-y-1.5 my-auto font-mono text-[10px] tabular-nums">
                    <div className="flex items-center justify-between px-2 py-1 rounded bg-white border border-[#171717]/[0.07]">
                      <span className="text-[#0F172A] truncate">ReviewsPage.tsx</span>
                      <span className="text-[#059669] font-semibold shrink-0">+135</span>
                    </div>
                    <div className="flex items-center justify-between px-2 py-1 rounded bg-white border border-[#171717]/[0.07]">
                      <span className="text-[#0F172A] truncate">deepCodeVerifier.ts</span>
                      <span className="text-[#059669] font-semibold shrink-0">+94</span>
                    </div>
                    <div className="flex items-center justify-between px-2 py-1 rounded bg-white border border-[#171717]/[0.07]">
                      <span className="text-[#0F172A] truncate">escrowVault.ts</span>
                      <span className="text-[#059669] font-semibold shrink-0">+62</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#171717]/[0.06] flex items-center justify-between text-[10px] font-mono tabular-nums">
                    <span className="text-[#0F172A] font-semibold">SHA: efad80c → main</span>
                    <span className="text-[#525252]">🔒 Source Protected</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                    Push GitHub PR &amp; commit SHA
                  </h3>
                  <p className="text-xs text-[#525252] leading-relaxed">
                    Developer submits repository, PR diff, and commit SHA while source stays locked.
                  </p>
                </div>
              </div>

              {/* GATE 03 CARD: 5-Layer AI code & workflow audit */}
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#171717]/[0.08] p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-3.5 min-w-0">
                <div className="h-[175px] rounded-xl bg-[#0F172A] text-[#F8FAFC] border border-[#0F172A] p-3 flex flex-col justify-between overflow-hidden relative">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                    <span className="text-[#94A3B8]">GATE 03 · 5-LAYER AUDIT</span>
                    <span
                      className={`font-semibold transition-colors duration-300 ${
                        activeGateCycle === 0 ? 'text-rose-400' : 'text-[#6EE7B7]'
                      }`}
                    >
                      {activeGateCycle === 0 ? '✗ BLOCKED · ₹0.00' : '✓ 100% VERIFIED'}
                    </span>
                  </div>

                  {/* Animated Code Scanner Window */}
                  <div className="space-y-1.5 my-auto font-mono text-[10px]">
                    {activeGateCycle === 0 ? (
                      <div className="p-2 rounded bg-rose-950/70 border border-rose-500/40 text-rose-200 space-y-1">
                        <div className="text-rose-300 font-semibold">
                          line 42: TODO: mock payout stub
                        </div>
                        <div className="text-[9px] text-rose-300/80">
                          AST Stub Gate triggered → Payout capped at ₹0.00
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-[10px] text-[#E2E8F0] truncate">
                          verifyHoldUtr(utr) &amp;&amp; runJuryRequirementAudit()
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-[9px] font-semibold text-[#6EE7B7] tabular-nums">
                          <span className="px-1.5 py-1 rounded bg-[#059669]/20 border border-[#10B981]/30 truncate">
                            ✓ AST Clean
                          </span>
                          <span className="px-1.5 py-1 rounded bg-[#059669]/20 border border-[#10B981]/30 truncate">
                            ✓ 0 CVEs
                          </span>
                          <span className="px-1.5 py-1 rounded bg-[#059669]/20 border border-[#10B981]/30 truncate">
                            ✓ 3/3 Flows
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono tabular-nums text-[#94A3B8]">
                    <span>Tri-Agent AST + CVE Mesh</span>
                    <span className="text-white font-semibold">
                      {activeGateCycle === 0 ? '0/3 PASS' : '3/3 PASS'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                    5-Layer AI code &amp; workflow audit
                  </h3>
                  <p className="text-xs text-[#525252] leading-relaxed">
                    Blocks TODO stubs or mismatched repos (₹0) and verifies real AST, CVEs, and workflows.
                  </p>
                </div>
              </div>

              {/* GATE 04 CARD: Sign off, print receipt & unlock code */}
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#171717]/[0.08] p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-3.5 min-w-0">
                <div className="h-[175px] rounded-xl bg-[#FAFAFA] border border-[#171717]/[0.08] p-3 flex flex-col justify-between overflow-hidden">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                    <span className="text-[#525252]">GATE 04 · SETTLEMENT</span>
                    <span className="text-[#059669] font-semibold">SETTLED · 45D SLA</span>
                  </div>

                  {/* Miniature Graphite Thermal Printer Slot */}
                  <div className="my-auto">
                    <div className="h-2 rounded-t-md bg-[#0F172A]" />
                    <motion.div
                      animate={{ y: [0, 2, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
                      className="mx-1 p-2 rounded-b-md bg-white border-x border-b border-dashed border-[#0F172A]/25 font-mono text-[10px] space-y-1 shadow-2xs tabular-nums"
                    >
                      <div className="flex items-center justify-between text-[#059669] font-semibold">
                        <span>+₹25,000.00 CREDITED</span>
                        <span>PAID</span>
                      </div>
                      <div className="text-[9px] text-[#525252] truncate">
                        REL UTR: 519299887766 · yusuff.a968-1@okhdfcbank
                      </div>
                    </motion.div>
                  </div>

                  <div className="pt-2 border-t border-[#171717]/[0.06] flex items-center justify-between text-[10px] font-mono tabular-nums">
                    <span className="text-[#0F172A] font-semibold">
                      {activeGateCycle === 1 ? '🔓 Source Unlocked · 45d Warranty' : '🔒 repo.zip → 🔓 Unlocked'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                    Sign off, print receipt &amp; unlock code
                  </h3>
                  <p className="text-xs text-[#525252] leading-relaxed">
                    Client releases UPI payout, printing the bilateral thermal receipt and unlocking code.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Synchronized Bilateral Client ⇄ Veridex Core ⇄ Developer Spotlight Simulator */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-[#059669]">
                  Bilateral Client ⇄ Veridex Core ⇄ Developer Spotlight
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] mt-1">
                  From contract lock to ₹ settlement receipt
                </h2>
              </div>
              <p className="text-xs text-[#525252] font-mono">
                Select any gate tab to inspect live bilateral state transitions
              </p>
            </div>

            <VeridexShowcasePlayer
              onGetStarted={() => onOpenAuth('CREATE_ACCOUNT')}
              onLaunchJuryDemo={handleOpenJuryDemo}
            />
          </div>
        </div>
      </section>

      {/* SECTION 3: GLOBAL UNIFIED SITE FOOTER */}
      <SiteFooter onNavigateAuth={(mode) => onOpenAuth(mode)} variant="light" />
    </div>
  );
}

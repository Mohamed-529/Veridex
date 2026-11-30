import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitCommit,
  GitPullRequest,
  Lock,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { VeridexShowcasePlayer } from './VeridexShowcasePlayer.tsx';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { ZeroLoginProofSandbox } from './ZeroLoginProofSandbox.tsx';
import { WaveIconDock } from './WaveIconDock.tsx';

interface PublicLandingPageProps {
  onOpenAuth: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT', prefillEmail?: string) => void;
  onLaunchSandbox?: (personaId: 'client_01' | 'dev_01', targetRoute?: string) => void;
}

/* ============================================================================
   1. HERO CURSOR-REACTIVE PARTICLE FIELD (Max 32 Lightweight Black Dots #0B0D10)
      - Disabled completely on mobile/touch viewports (< 768px)
      - Paused completely via IntersectionObserver when scrolled past Hero
   ============================================================================ */
interface Particle {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  freq: number;
}

function HeroCursorParticleCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const onResizeCheck = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    window.addEventListener('resize', onResizeCheck, { passive: true });
    return () => window.removeEventListener('resize', onResizeCheck);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let isHeroVisible = true;

    const mouse = {
      x: -9999,
      y: -9999,
      prevX: -9999,
      prevY: -9999,
      mvX: 0,
      mvY: 0,
      active: false,
    };
    let particles: Particle[] = [];

    const initParticles = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(360, rect.width || window.innerWidth);
      height = Math.max(440, rect.height || 580);
      canvas.width = Math.floor(width);
      canvas.height = Math.floor(height);

      // Strictly capped at 32 lightweight black dots placed in the outer margin ring
      // so particles never overlap the center headline, subtitle, or CTA text zone.
      const count = 32;
      particles = Array.from({ length: count }, (_, i) => {
        const uRaw = (i * 0.61803398875) % 1;
        const v = (((i + 0.5) / count) + ((i * 0.381966) % 0.14)) % 1;
        // Map horizontal position to left margin (4%..20%) or right margin (80%..96%)
        // when vertical position falls within the central text band (14%..86%).
        const inVerticalTextBand = v > 0.14 && v < 0.86;
        const u = inVerticalTextBand
          ? i % 2 === 0
            ? 0.04 + (uRaw * 0.16)
            : 0.80 + (uRaw * 0.16)
          : 0.06 + (uRaw * 0.88);
        const bx = u * width;
        const by = v * height;
        return {
          baseX: bx,
          baseY: by,
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          radius: i % 4 === 0 ? 3.0 : 2.1,
          alpha: 0.36 + (i % 3) * 0.12,
          phase: (i * 0.85) % (Math.PI * 2),
          freq: 0.0009 + (i % 3) * 0.0002,
        };
      });
    };

    initParticles();

    const drawFrame = (time: number) => {
      if (!isHeroVisible) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      mouse.mvX *= 0.88;
      mouse.mvY *= 0.88;

      ctx.fillStyle = '#0B0D10';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        const targetX = p.baseX + Math.cos(time * p.freq + p.phase) * 8;
        const targetY = p.baseY + Math.sin(time * p.freq * 1.1 + p.phase) * 8;

        p.vx += (targetX - p.x) * 0.045;
        p.vy += (targetY - p.y) * 0.045;

        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          const influenceRadius = 190;

          if (distSq < influenceRadius * influenceRadius && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / influenceRadius;
            const nx = dx / dist;
            const ny = dy / dist;

            const repelStrength = 3.2 * falloff;
            const swirlStrength = 1.4 * falloff;
            p.vx += (nx * repelStrength - ny * swirlStrength) + mouse.mvX * 0.14 * falloff;
            p.vy += (ny * repelStrength + nx * swirlStrength) + mouse.mvY * 0.14 * falloff;
          }
        }

        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;

        // Mask out the central text zone so black dots never sit on top of headline/subhead letters
        const normX = p.x / Math.max(width, 1);
        const normY = p.y / Math.max(height, 1);
        const insideCenterTextZone =
          normX > 0.21 && normX < 0.79 && normY > 0.14 && normY < 0.86;
        if (insideCenterTextZone) {
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const startLoop = () => {
      if (rafId === null && isHeroVisible) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isHeroVisible) return;
      const rect = container.getBoundingClientRect();
      const inside =
        e.clientY >= rect.top - 40 &&
        e.clientY <= rect.bottom + 40 &&
        e.clientX >= rect.left - 20 &&
        e.clientX <= rect.right + 20;

      if (inside) {
        const nextX = e.clientX - rect.left;
        const nextY = e.clientY - rect.top;
        if (mouse.active && mouse.prevX > -9000) {
          mouse.mvX = Math.max(-24, Math.min(24, nextX - mouse.prevX));
          mouse.mvY = Math.max(-24, Math.min(24, nextY - mouse.prevY));
        }
        mouse.prevX = nextX;
        mouse.prevY = nextY;
        mouse.x = nextX;
        mouse.y = nextY;
        mouse.active = true;
      } else {
        mouse.active = false;
      }
    };

    const handleResize = () => {
      if (window.innerWidth < 768) {
        stopLoop();
        return;
      }
      initParticles();
    };

    // Pause canvas completely whenever Hero scrolls out of view
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            isHeroVisible = entry.isIntersecting;
            if (isHeroVisible) {
              startLoop();
            } else {
              mouse.active = false;
              stopLoop();
            }
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(container);
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    startLoop();

    return () => {
      stopLoop();
      if (observer) observer.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
    };
  }, [isDesktop]);

  if (!isDesktop) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        data-testid="hero-cursor-particle-canvas"
        className="pointer-events-none w-full h-full block"
      />
    </div>
  );
}

/* ============================================================================
   2. ONE-BY-ONE LETTER TYPEWRITER REVEAL ON VIEW (2-Line Statement, Zero Scroll Listeners)
   ============================================================================ */
function RevealOnViewText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const pRef = useRef<HTMLParagraphElement | null>(null);
  const [charCount, setCharCount] = useState<number>(0);
  const [started, setStarted] = useState<boolean>(false);

  useEffect(() => {
    const el = pRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setCharCount(text.length);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setStarted(true);
          }
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  useEffect(() => {
    if (!started) return;
    if (charCount >= text.length) return;

    const timer = window.setTimeout(() => {
      setCharCount((prev) => Math.min(text.length, prev + 1));
    }, 26);

    return () => window.clearTimeout(timer);
  }, [started, charCount, text]);

  const typedText = text.slice(0, charCount);

  return (
    <p ref={pRef} aria-label={text} className={className}>
      <span>{typedText}</span>
      <span
        aria-hidden="true"
        className="inline-block w-[3px] h-[0.92em] ml-1 align-[-0.1em] bg-[#146C4E] animate-pulse"
      />
    </p>
  );
}

/* ============================================================================
   3. STICKY SPLIT-SCROLL PILLAR ITEM (Simple IntersectionObserver + Static Reveal)
   ============================================================================ */
interface FeaturePillarData {
  index: 0 | 1 | 2 | 3;
  number: string;
  kicker: string;
  title: string;
  description: string;
  metricLine: string;
}

const FEATURE_PILLARS: ReadonlyArray<FeaturePillarData> = [
  {
    index: 0,
    number: '01',
    kicker: 'Non-Custodial Capital Protection',
    title: '01. Escrow Vault',
    description:
      'Clients lock milestone budgets upfront via Razorpay Test Mode authorization holds (payment_capture: 0) before engineering starts. Funds remain cryptographically isolated until delivery evidence passes verification.',
    metricLine: '29-day authorization window · Server-verified HMAC-SHA256 capture · Zero premature release',
  },
  {
    index: 1,
    number: '02',
    kicker: 'Autonomous Multi-Agent Inspection',
    title: '02. Tri-Agent Code Audit',
    description:
      'Three specialized advisory agents inspect real GitHub commits, pull request diffs, automated CI test suites, and dependency CVE graphs against every contractual acceptance criterion.',
    metricLine: 'Evidence Agent · Risk Agent · Arbitrator Agent · Strictly advisory non-executing boundary',
  },
  {
    index: 2,
    number: '03',
    kicker: 'Decimal-Safe Financial Math',
    title: '03. Deterministic Policy Engine',
    description:
      'A deterministic policy engine calculates the exact permitted disbursement cap from verified acceptance ratios and late-delivery basis points, enforcing mandatory human approval before any payment capture.',
    metricLine: 'Permitted Cap = Agreed × Verified Ratio − Late Deductions · Human reviewer gate mandatory',
  },
  {
    index: 3,
    number: '04',
    kicker: 'Cryptographic Lifecycle Proof',
    title: '04. Tamper-Evident Evidence Passport',
    description:
      'Every repository commit, agent finding, policy calculation, human sign-off, and settlement receipt is sealed into an immutable SHA-256 hash chain ready for instant audit or arbitration export.',
    metricLine: 'SHA-256 hash-chained audit ledger · Thermal settlement receipt · Dispute Evidence Pack',
  },
];

function PillarScrollTextBlock({
  pillar,
  isActive,
  onActivate,
}: {
  pillar: FeaturePillarData;
  isActive: boolean;
  onActivate: (index: 0 | 1 | 2 | 3) => void;
}) {
  const blockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = blockRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            onActivate(pillar.index);
          }
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pillar.index, onActivate]);

  return (
    <motion.div
      ref={blockRef}
      onClick={() => onActivate(pillar.index)}
      initial={{ opacity: 0.25, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.38, ease: 'easeOut' }}
      className={`min-h-[34vh] md:min-h-[48vh] flex flex-col justify-center py-6 sm:py-10 md:py-12 pl-4 sm:pl-6 md:pl-7 border-l-2 transition-colors duration-200 cursor-pointer bg-[#EFECE2] ${
        isActive ? 'border-[#0B0D10]' : 'border-slate-300 hover:border-slate-400'
      }`}
    >
      <div className="space-y-3 max-w-xl min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-mono uppercase tracking-wider text-[#146C4E]">
          <span className="shrink-0 font-bold">Pillar {pillar.number}</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="break-words">{pillar.kicker}</span>
        </div>

        <h3 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#0B0D10] leading-[1.15]">
          {pillar.title}
        </h3>

        <p className="text-sm sm:text-base md:text-lg text-slate-700 leading-relaxed font-normal">
          {pillar.description}
        </p>

        <div className="pt-1 text-[11px] sm:text-xs font-mono text-slate-500 leading-relaxed">
          {pillar.metricLine}
        </div>
      </div>
    </motion.div>
  );
}

/* ============================================================================
   MAIN PUBLIC LANDING PAGE COMPONENT (/ route)
   ============================================================================ */
export function PublicLandingPage({
  onOpenAuth,
  onLaunchSandbox,
}: PublicLandingPageProps) {
  const [juryDemoOpen, setJuryDemoOpen] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      (window.location.hash === '#jury-speed-demo' || window.location.hash === '#jury-sandbox')
  );
  const [activePillar, setActivePillar] = useState<0 | 1 | 2 | 3>(0);

  const showcaseSectionRef = useRef<HTMLDivElement | null>(null);
  const kineticSectionRef = useRef<HTMLDivElement | null>(null);
  const pillarsSectionRef = useRef<HTMLDivElement | null>(null);

  // First-scroll bottom-to-top size-increasing showcase expansion (matches Antigravity reference video 00:12-00:17)
  const { scrollYProgress: showcaseScrollProgress } = useScroll({
    target: showcaseSectionRef,
    offset: ['start 0.96', 'start 0.14'],
  });
  const showcaseScale = useTransform(showcaseScrollProgress, [0, 1], [0.86, 1]);
  const showcaseY = useTransform(showcaseScrollProgress, [0, 1], [36, 0]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const isJuryHash =
        window.location.hash === '#jury-speed-demo' ||
        window.location.hash === '#jury-sandbox' ||
        Boolean((event.state as { veridexJuryDemo?: boolean } | null)?.veridexJuryDemo);
      setJuryDemoOpen(isJuryHash);
      if (!isJuryHash) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenJuryDemo = () => {
    if (window.location.hash !== '#jury-sandbox' && window.location.hash !== '#jury-speed-demo') {
      window.history.pushState({ veridexJuryDemo: true }, '', '#jury-sandbox');
    }
    setJuryDemoOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseJuryDemo = () => {
    setJuryDemoOpen(false);
    if (window.location.hash === '#jury-speed-demo' || window.location.hash === '#jury-sandbox') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToShowcase = () => {
    showcaseSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToPillars = () => {
    pillarsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (juryDemoOpen) {
    return (
      <ZeroLoginProofSandbox
        onBack={handleCloseJuryDemo}
        onStartFullContract={() => {
          handleCloseJuryDemo();
          if (onLaunchSandbox) {
            onLaunchSandbox('client_01', '/contracts');
          } else {
            onOpenAuth('CREATE_ACCOUNT');
          }
        }}
      />
    );
  }

  const KINETIC_STATEMENT =
    'Veridex is our autonomous escrow platform, verifying real GitHub delivery before releasing milestone funds.';

  return (
    <div className="min-h-[100dvh] w-full max-w-[100vw] overflow-x-clip bg-[#F7F5EE] text-[#0B0D10] flex flex-col selection:bg-[#0B0D10] selection:text-white font-sans">
      {/* CLEAN STICKY HEADER MATCHED TO WARM CREAM APP PALETTE (#F7F5EE) — Visible on Both Laptop and Mobile */}
      <header className="sticky top-0 z-40 w-full bg-[#F7F5EE]/95 backdrop-blur-md border-b border-[#E6E2D6]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-4 sm:gap-6 lg:gap-10 min-w-0">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="flex items-center cursor-pointer group shrink-0"
              >
                <VeridexLogo
                  size="sm"
                  theme="light"
                  showWordmark
                  className="group-hover:opacity-85 transition-opacity shrink-0"
                />
              </button>

              <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600 font-medium">
                <button
                  type="button"
                  onClick={scrollToShowcase}
                  className="hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
                >
                  How it works
                </button>
                <button
                  type="button"
                  onClick={scrollToPillars}
                  className="hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Architecture
                </button>
                <button
                  type="button"
                  onClick={handleOpenJuryDemo}
                  className="hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Jury Sandbox
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                  className="hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Developers
                </button>
              </nav>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('SIGN_IN')}
                className="text-xs sm:text-sm font-medium text-slate-600 hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap px-2 py-2"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[38px] sm:min-h-[40px] rounded-full bg-[#0B0D10] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Start Escrow
              </button>
            </div>
          </div>

          {/* MOBILE NAVBAR LINKS ROW (< 768px): Always fits cleanly inside 360px-390px viewports with zero right-edge clipping */}
          <nav
            aria-label="Mobile Landing Navigation"
            className="flex md:hidden items-center justify-between gap-0.5 px-0.5 py-1.5 border-t border-[#E6E2D6]/80 text-[11px] font-medium text-slate-700"
          >
            <button
              type="button"
              onClick={scrollToShowcase}
              className="px-1.5 py-1 rounded-md hover:bg-[#EFECE2] hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={scrollToPillars}
              className="px-1.5 py-1 rounded-md hover:bg-[#EFECE2] hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={handleOpenJuryDemo}
              className="px-1.5 py-1 rounded-md hover:bg-[#EFECE2] hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
            >
              Jury Sandbox
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('CREATE_ACCOUNT')}
              className="px-1.5 py-1 rounded-md hover:bg-[#EFECE2] hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap"
            >
              Developers
            </button>
          </nav>
        </div>
      </header>

      {/* ====================================================================
          SECTION 1 — HERO WITH LIGHTWEIGHT CURSOR PARTICLE FIELD
         ==================================================================== */}
      <section className="relative w-full bg-[#F7F5EE] overflow-hidden">
        <HeroCursorParticleCanvas />

        <div className="relative z-10 bg-transparent max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 sm:pt-24 sm:pb-16 lg:pt-28 lg:pb-20 text-center">
          <div className="space-y-5 sm:space-y-7">
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-mono text-slate-600">
              <span>Evidence-to-Settlement Orchestration</span>
              <span aria-hidden="true">·</span>
              <span>GitHub PR &amp; Commit SHA Audit</span>
              <span aria-hidden="true">·</span>
              <span>Razorpay Test Mode</span>
            </div>

            <h1 className="text-3xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] text-[#0B0D10] leading-[1.08] sm:leading-[1.05] text-balance max-w-4xl mx-auto">
              Veridex — Autonomous Software Verification &amp; Escrow
            </h1>

            <p className="text-base sm:text-xl text-slate-700 max-w-2xl mx-auto leading-relaxed font-normal text-balance">
              Lock milestone budgets in non-custodial authorization holds, verify real GitHub pull requests with three advisory AI agents, and release deterministic payouts upon human approval.
            </p>

            {/* Two clean pill buttons: Start Escrow and Try Jury Sandbox */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-3.5 max-w-md sm:max-w-none mx-auto">
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-full bg-[#0B0D10] hover:bg-slate-800 text-white text-sm sm:text-base font-semibold text-center transition-colors cursor-pointer shadow-md flex items-center justify-center gap-2"
              >
                <span>Start Escrow</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="launch-jury-speed-demo-btn"
                onClick={handleOpenJuryDemo}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-full bg-white hover:bg-[#FAF8F2] text-[#0B0D10] border border-[#D8D4C7] hover:border-[#0B0D10]/40 text-sm sm:text-base font-semibold text-center transition-colors cursor-pointer shadow-xs"
              >
                Try Jury Sandbox
              </button>
            </div>

            {/* Zero-Friction Screen-1 Interactive Hook for Mobile & Desktop Judges */}
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={handleOpenJuryDemo}
                className="inline-flex flex-nowrap items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-full bg-[#E8F3EE] hover:bg-[#DCECE4] border border-[#146C4E]/30 text-[11px] sm:text-xs font-mono font-semibold text-[#146C4E] transition-colors cursor-pointer shadow-2xs max-w-full whitespace-nowrap"
              >
                <span className="inline-block w-2 h-2 rounded-full bg-[#146C4E] animate-pulse shrink-0" />
                <span className="sm:hidden">
                  ⚡ 1-Tap Live Demo: Audit Repo (₹2,500) &rarr;
                </span>
                <span className="hidden sm:inline">
                  ⚡ 1-Tap Live Demo: Audit <strong className="underline">Mohamed-529/Veridex</strong> (20 Files &middot; ₹2,500 Escrow) &rarr;
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTIONS 2, 3 & 4 — VERTICAL SCROLL FLOW ON WARM CREAM (#F7F5EE)
         ==================================================================== */}
      <section className="w-full bg-[#F7F5EE] px-2 sm:px-4 lg:px-6">
        <div className="w-full mx-auto">
          {/* ----------------------------------------------------------------
              SECTION 2 — BOTTOM-TO-TOP EXPANDING 3D VIDEO SHOWCASE STAGE
              Rises from bottom to top and increases in size on the first scroll
             ---------------------------------------------------------------- */}
          <div ref={showcaseSectionRef} className="pt-0 pb-8 sm:pb-12">
            <motion.div
              style={{ scale: showcaseScale, y: showcaseY }}
              className="w-full max-w-[96vw] xl:max-w-[1380px] mx-auto origin-top will-change-transform"
            >
              <VeridexShowcasePlayer
                onGetStarted={() => onOpenAuth('CREATE_ACCOUNT')}
                onLaunchJuryDemo={handleOpenJuryDemo}
              />
            </motion.div>
          </div>

          <WaveIconDock className="py-4 sm:py-8" />

          {/* ----------------------------------------------------------------
              SECTION 3 — STATIC-ON-REVEAL KINETIC STATEMENT (Zero Scroll Lag)
             ---------------------------------------------------------------- */}
          <div
            ref={kineticSectionRef}
            className="max-w-7xl mx-auto px-2 sm:px-4 py-16 sm:py-32 lg:py-36 border-t border-[#E6E2D6]"
          >
            <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
              <div className="text-xs font-mono uppercase tracking-widest text-[#146C4E]">
                Verifiable Delivery Standard
              </div>

              <RevealOnViewText
                text={KINETIC_STATEMENT}
                className="text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-[#0B0D10] leading-[1.22] min-h-[2.5em]"
              />
            </div>
          </div>

          {/* ----------------------------------------------------------------
              SECTION 4 — STICKY SPLIT-SCROLL 4-FEATURE SHOWCASE (Third Scroll)
              Works identically on Laptop (md:grid-cols-2 side-by-side sticky)
              and Mobile (sticky top stage that updates live as Pillars 01-04 scroll)
             ---------------------------------------------------------------- */}
          <div
            ref={pillarsSectionRef}
            className="w-full rounded-3xl sm:rounded-[36px] bg-[#EFECE2] border border-[#E0DDD2] px-4 sm:px-8 md:px-10 lg:px-14 py-12 sm:py-20 lg:py-28 my-6"
          >
            <div className="max-w-7xl mx-auto">
              <div className="mb-8 sm:mb-14 max-w-3xl space-y-2.5 sm:space-y-3">
                <div className="text-xs font-mono uppercase tracking-widest text-[#146C4E]">
                  Four-Pillar Architecture
                </div>
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-[-0.03em] text-[#0B0D10] leading-[1.12]">
                  From locked rupees to cryptographic proof.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 lg:gap-14 items-start">
                {/* LEFT COLUMN: 4 Scrollable Text Blocks (IntersectionObserver active switch) */}
                <div className="order-2 md:order-1 space-y-4 min-w-0 relative z-10">
                  {FEATURE_PILLARS.map((pillar) => (
                    <PillarScrollTextBlock
                      key={pillar.index}
                      pillar={pillar}
                      isActive={activePillar === pillar.index}
                      onActivate={setActivePillar}
                    />
                  ))}
                </div>

                {/* RIGHT COLUMN: Sticky Minimal-Word Visual 3D/SVG Card (Sticks on both Mobile & Laptop!) */}
                <div className="order-1 md:order-2 sticky top-[6.25rem] md:top-24 z-20 self-start min-w-0">
                  <div className="rounded-3xl bg-[#0B0D10] text-white border border-slate-800 shadow-xl overflow-hidden relative">
                    {/* Minimal Top Chrome: Only 3 Window Dots */}
                    <div className="relative z-10 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 flex items-center bg-[#111622]">
                      <div className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
                      </div>
                    </div>

                    {/* Pure Visual Minimal-Word Stage with Lightweight CSS Opacity Transitions */}
                    <div className="relative z-10 p-4 sm:p-6 md:p-8 min-h-[240px] sm:min-h-[340px] md:min-h-[430px] flex flex-col justify-center items-center">
                      {/* =====================================================
                          CARD 01: 3D VAULT LOCK & ORBITAL RUPEE CORE (Minimal Words)
                         ===================================================== */}
                      {activePillar === 0 && (
                        <div className="w-full flex flex-col items-center justify-center space-y-6 sm:space-y-7 transition-opacity duration-200">
                          <div className="relative w-44 h-44 sm:w-56 sm:h-56 flex items-center justify-center">
                            <svg
                              viewBox="0 0 220 220"
                              className="w-full h-full overflow-visible"
                              aria-hidden="true"
                            >
                              <circle
                                cx="110"
                                cy="110"
                                r="88"
                                fill="none"
                                stroke="rgba(255,255,255,0.12)"
                                strokeWidth="1.5"
                                strokeDasharray="6 6"
                              />
                              <circle
                                cx="110"
                                cy="110"
                                r="68"
                                fill="none"
                                stroke="#10B981"
                                strokeWidth="2.5"
                                strokeDasharray="280 140"
                                strokeLinecap="round"
                              />
                              <circle cx="110" cy="22" r="5" fill="#34D399" />
                              <circle cx="198" cy="110" r="5" fill="#34D399" />
                              <circle cx="22" cy="110" r="5" fill="#34D399" />
                            </svg>

                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#131C2B] border-2 border-[#10B981]/60 flex flex-col items-center justify-center gap-1">
                                <Lock className="w-6 h-6 sm:w-7 sm:h-7 text-[#34D399]" />
                                <span className="text-lg sm:text-xl font-mono font-bold text-white tracking-tight">
                                  ₹2,500
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="w-full max-w-sm flex items-center justify-between gap-1.5 sm:gap-2 px-1 sm:px-2">
                            {[
                              { label: 'CLIENT', active: true },
                              { label: 'VAULT HOLD', active: true },
                              { label: 'PAYOUT', active: false },
                            ].map((node, i) => (
                              <React.Fragment key={node.label}>
                                <div
                                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl border text-[10px] sm:text-xs font-mono font-bold tracking-wider whitespace-nowrap shrink-0 ${
                                    node.active
                                      ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#34D399]'
                                      : 'bg-white/5 border-white/10 text-white/40'
                                  }`}
                                >
                                  {node.label}
                                </div>
                                {i < 2 && (
                                  <div className="flex-1 min-w-[8px] h-0.5 bg-[#10B981]/40 rounded-full" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* =====================================================
                          CARD 02: 3-NODE TRI-AGENT NEURAL TRIANGLE (Minimal Words)
                         ===================================================== */}
                      {activePillar === 1 && (
                        <div className="w-full flex flex-col items-center justify-center space-y-6 transition-opacity duration-200">
                          <div className="relative w-full max-w-sm h-56 sm:h-64 flex items-center justify-center">
                            <svg
                              viewBox="0 0 320 230"
                              className="w-full h-full overflow-visible"
                              aria-hidden="true"
                            >
                              <line
                                x1="160"
                                y1="38"
                                x2="62"
                                y2="182"
                                stroke="#10B981"
                                strokeWidth="2"
                                strokeDasharray="5 5"
                                opacity="0.6"
                              />
                              <line
                                x1="160"
                                y1="38"
                                x2="258"
                                y2="182"
                                stroke="#10B981"
                                strokeWidth="2"
                                strokeDasharray="5 5"
                                opacity="0.6"
                              />
                              <line
                                x1="62"
                                y1="182"
                                x2="258"
                                y2="182"
                                stroke="#10B981"
                                strokeWidth="2"
                                strokeDasharray="5 5"
                                opacity="0.6"
                              />
                              <line
                                x1="160"
                                y1="38"
                                x2="160"
                                y2="128"
                                stroke="#34D399"
                                strokeWidth="2.5"
                              />
                              <line
                                x1="62"
                                y1="182"
                                x2="160"
                                y2="128"
                                stroke="#34D399"
                                strokeWidth="2.5"
                              />
                              <line
                                x1="258"
                                y1="182"
                                x2="160"
                                y2="128"
                                stroke="#34D399"
                                strokeWidth="2.5"
                              />
                            </svg>

                            <div className="absolute top-0 left-1/2 -translate-x-1/2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#131C2B] border border-[#10B981]/50 flex items-center gap-1.5 sm:gap-2">
                              <GitPullRequest className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#34D399]" />
                              <span className="text-[11px] sm:text-xs font-mono font-bold text-white">
                                EVIDENCE
                              </span>
                            </div>

                            <div className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#10B981] text-[#0B0D10] flex flex-col items-center justify-center">
                              <Cpu className="w-4 h-4 sm:w-5 sm:h-5" />
                              <span className="text-[11px] sm:text-xs font-mono font-extrabold mt-0.5">
                                PASS
                              </span>
                            </div>

                            <div className="absolute bottom-1 sm:bottom-2 left-1 sm:left-4 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#131C2B] border border-[#10B981]/50 flex items-center gap-1.5 sm:gap-2">
                              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#34D399]" />
                              <span className="text-[11px] sm:text-xs font-mono font-bold text-white">
                                0 CVE
                              </span>
                            </div>

                            <div className="absolute bottom-1 sm:bottom-2 right-1 sm:right-4 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#131C2B] border border-[#10B981]/50 flex items-center gap-1.5 sm:gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#34D399]" />
                              <span className="text-[11px] sm:text-xs font-mono font-bold text-white">
                                99.4%
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* =====================================================
                          CARD 03: RADIAL GAUGE & 3 VISUAL METERS (Minimal Words)
                         ===================================================== */}
                      {activePillar === 2 && (
                        <div className="w-full flex flex-col items-center justify-center space-y-6 sm:space-y-7 transition-opacity duration-200">
                          <div className="relative w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center">
                            <svg
                              viewBox="0 0 200 200"
                              className="w-full h-full -rotate-90"
                              aria-hidden="true"
                            >
                              <circle
                                cx="100"
                                cy="100"
                                r="78"
                                fill="none"
                                stroke="rgba(255,255,255,0.1)"
                                strokeWidth="14"
                              />
                              <circle
                                cx="100"
                                cy="100"
                                r="78"
                                fill="none"
                                stroke="#10B981"
                                strokeWidth="14"
                                strokeDasharray="490"
                                strokeDashoffset="24"
                                strokeLinecap="round"
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                              <Sliders className="w-4 h-4 sm:w-5 sm:h-5 text-[#34D399] mb-1" />
                              <span className="text-2xl sm:text-3xl font-mono font-bold text-white">
                                100%
                              </span>
                              <span className="text-[11px] sm:text-xs font-mono text-[#34D399] font-semibold">
                                ₹2,500 CAP
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full max-w-sm">
                            {[
                              { val: '3/3', tag: 'CRITERIA' },
                              { val: '92%', tag: 'AST COV' },
                              { val: 'HUMAN', tag: 'GATE ✓' },
                            ].map((m) => (
                              <div
                                key={m.tag}
                                className="rounded-2xl bg-[#131C2B] border border-white/15 p-2.5 sm:p-3.5 text-center space-y-1.5 min-w-0"
                              >
                                <div className="text-sm sm:text-base font-mono font-bold text-white truncate">
                                  {m.val}
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-[#10B981]" />
                                <div className="text-[9px] sm:text-[10px] font-mono text-[#34D399] truncate">
                                  {m.tag}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* =====================================================
                          CARD 04: 3D SHA-256 SHIELD & HASH BLOCKS (Minimal Words)
                         ===================================================== */}
                      {activePillar === 3 && (
                        <div className="w-full flex flex-col items-center justify-center space-y-6 sm:space-y-7 transition-opacity duration-200">
                          <div className="relative flex flex-col items-center">
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-[#131C2B] border-2 border-[#10B981] flex items-center justify-center">
                              <ShieldCheck className="w-10 h-10 sm:w-12 sm:h-12 text-[#34D399]" />
                            </div>
                            <span className="mt-3 px-3 py-1 rounded-full bg-[#10B981]/20 border border-[#10B981]/40 text-[11px] sm:text-xs font-mono font-bold text-[#34D399]">
                              SHA-256 SEALED ✓
                            </span>
                          </div>

                          <div className="w-full max-w-sm flex items-center justify-between gap-1.5 sm:gap-2">
                            {[
                              { id: '#01', hash: '4a81..d3' },
                              { id: '#02', hash: '9f84..81' },
                              { id: '#03', hash: '7d91..88' },
                            ].map((node, idx) => (
                              <React.Fragment key={node.id}>
                                <div className="flex-1 min-w-0 rounded-2xl bg-[#131C2B] border border-[#10B981]/45 p-2.5 sm:p-3.5 text-center space-y-1">
                                  <div className="flex items-center justify-center gap-1 text-[11px] sm:text-xs font-mono font-bold text-[#34D399]">
                                    <GitCommit className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                    <span>{node.id}</span>
                                  </div>
                                  <div className="text-[10px] sm:text-[11px] font-mono text-white/80 truncate">
                                    {node.hash}
                                  </div>
                                </div>
                                {idx < 2 && (
                                  <div className="w-2.5 sm:w-5 h-0.5 bg-[#10B981] shrink-0" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GLOBAL SITE FOOTER */}
      <SiteFooter onNavigateAuth={(mode) => onOpenAuth(mode)} variant="light" />
    </div>
  );
}

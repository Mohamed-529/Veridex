import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitCommit,
  GitPullRequest,
  Lock,
  ShieldCheck,
  Sliders,
  Terminal,
} from 'lucide-react';
import { VeridexShowcasePlayer } from './VeridexShowcasePlayer.tsx';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { ZeroLoginProofSandbox } from './ZeroLoginProofSandbox.tsx';

interface PublicLandingPageProps {
  onOpenAuth: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT', prefillEmail?: string) => void;
  onLaunchSandbox?: (personaId: 'client_01' | 'dev_01', targetRoute?: string) => void;
}

/* ============================================================================
   1. HERO CURSOR-REACTIVE PARTICLE FIELD (140+ Multi-Colored Micro-Dots/Confetti)
   ============================================================================ */
interface Particle {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  phase: number;
  freq: number;
  shape: 'dot' | 'confetti' | 'ring';
  angle: number;
  spinSpeed: number;
}

const PARTICLE_PALETTE = [
  '#10B981', // Emerald
  '#2563EB', // Electric Blue
  '#6366F1', // Indigo
  '#F59E0B', // Amber Gold
  '#EC4899', // Vivid Pink
  '#14B8A6', // Teal
  '#8B5CF6', // Violet
  '#EF4444', // Coral Red
  '#0EA5E9', // Sky Cyan
];

function HeroCursorParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    const mouse = {
      x: -9999,
      y: -9999,
      prevX: -9999,
      prevY: -9999,
      mvX: 0,
      mvY: 0,
      active: false,
      lastMoveTs: 0,
    };
    let particles: Particle[] = [];

    const initParticles = () => {
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
      width = Math.max(360, rect.width || window.innerWidth);
      height = Math.max(460, rect.height || 620);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 640 ? 96 : 156;
      particles = Array.from({ length: count }, (_, i) => {
        // Golden-ratio quasi-random distribution across the full hero stage
        const u = ((i * 0.61803398875) % 1);
        const v = (((i + 0.5) / count) + ((i * 0.381966) % 0.14)) % 1;
        const bx = u * width;
        const by = v * height;
        const shapeType: Particle['shape'] =
          i % 3 === 0 ? 'confetti' : i % 7 === 0 ? 'ring' : 'dot';
        return {
          baseX: bx,
          baseY: by,
          x: bx,
          y: by,
          vx: (Math.sin(i) * 0.6),
          vy: (Math.cos(i) * 0.6),
          radius: i % 4 === 0 ? 4.2 : i % 2 === 0 ? 3.2 : 2.4,
          color: PARTICLE_PALETTE[i % PARTICLE_PALETTE.length],
          alpha: 0.62 + (i % 4) * 0.1,
          phase: (i * 0.77) % (Math.PI * 2),
          freq: 0.0014 + (i % 5) * 0.00035,
          shape: shapeType,
          angle: (i * 37 * Math.PI) / 180,
          spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.0012 + (i % 3) * 0.0006),
        };
      });
    };

    initParticles();

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      // Decay cursor impulse velocity smoothly
      mouse.mvX *= 0.9;
      mouse.mvY *= 0.9;

      // Subtle glowing cursor aura when pointer is inside hero
      if (mouse.active && time - mouse.lastMoveTs < 2500) {
        const grad = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          4,
          mouse.x,
          mouse.y,
          170
        );
        grad.addColorStop(0, 'rgba(16, 185, 129, 0.09)');
        grad.addColorStop(0.5, 'rgba(59, 130, 246, 0.05)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 170, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Continuous organic orbital wave motion even before cursor moves
        const orbitX = Math.cos(time * p.freq + p.phase) * 24 + Math.sin(time * 0.0007 + i) * 10;
        const orbitY = Math.sin(time * p.freq * 1.15 + p.phase) * 22 + Math.cos(time * 0.0008 + i) * 10;
        const targetX = p.baseX + orbitX;
        const targetY = p.baseY + orbitY;

        // Spring restoring force back to orbital trajectory
        p.vx += (targetX - p.x) * 0.042;
        p.vy += (targetY - p.y) * 0.042;

        // Active cursor repulsion + swirl vortex + wake impulse
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          const influenceRadius = 215;

          if (distSq < influenceRadius * influenceRadius && distSq > 0.5) {
            const dist = Math.sqrt(distSq);
            const falloff = Math.pow(1 - dist / influenceRadius, 1.35);
            const nx = dx / dist;
            const ny = dy / dist;

            // Outward repulsion + tangential swirl + cursor velocity wake
            const repelStrength = 3.8 * falloff;
            const swirlStrength = 2.1 * falloff;
            p.vx += (nx * repelStrength - ny * swirlStrength) + mouse.mvX * 0.14 * falloff;
            p.vy += (ny * repelStrength + nx * swirlStrength) + mouse.mvY * 0.14 * falloff;
          }
        }

        p.vx *= 0.85;
        p.vy *= 0.85;
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spinSpeed * 16;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (p.shape === 'confetti') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          const w = p.radius * 3.1;
          const h = p.radius * 1.25;
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
          ctx.fill();
        } else if (p.shape === 'ring') {
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const inside =
        clientY >= rect.top - 80 &&
        clientY <= rect.bottom + 80 &&
        clientX >= rect.left - 40 &&
        clientX <= rect.right + 40;

      if (inside) {
        const nextX = clientX - rect.left;
        const nextY = clientY - rect.top;
        if (mouse.active && mouse.prevX > -9000) {
          mouse.mvX = Math.max(-28, Math.min(28, nextX - mouse.prevX));
          mouse.mvY = Math.max(-28, Math.min(28, nextY - mouse.prevY));
        }
        mouse.prevX = nextX;
        mouse.prevY = nextY;
        mouse.x = nextX;
        mouse.y = nextY;
        mouse.active = true;
        mouse.lastMoveTs = performance.now();
      } else {
        mouse.active = false;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    const handleResize = () => {
      initParticles();
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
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
   2. SCROLL-DRIVEN LETTER-BY-LETTER KINETIC CHARACTER HELPER
   ============================================================================ */
function ScrollRevealedCharacter({
  char,
  progress,
  range,
}: {
  char: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.15, 1]);
  return <motion.span style={{ opacity }}>{char}</motion.span>;
}

function ScrollKineticTextBlock({
  text,
  progress,
  className,
  startOffset = 0,
  endOffset = 1,
}: {
  text: string;
  progress: MotionValue<number>;
  className?: string;
  startOffset?: number;
  endOffset?: number;
}) {
  const words = useMemo(() => {
    const rawWords = text.split(' ');
    const totalChars = Math.max(1, text.length);
    let cursor = 0;
    return rawWords.map((word) => {
      const chars = Array.from(word).map((ch) => {
        const ratioStart = cursor / totalChars;
        cursor += 1;
        const ratioEnd = Math.min(1, (cursor + 2) / totalChars);
        const mappedStart = startOffset + ratioStart * (endOffset - startOffset);
        const mappedEnd = Math.min(
          endOffset,
          Math.max(mappedStart + 0.015, startOffset + ratioEnd * (endOffset - startOffset))
        );
        return { ch, range: [mappedStart, mappedEnd] as [number, number] };
      });
      cursor += 1;
      return { word, chars };
    });
  }, [text, startOffset, endOffset]);

  return (
    <p aria-label={text} className={className}>
      {words.map((wordObj, wIdx) => (
        <React.Fragment key={`${wordObj.word}-${wIdx}`}>
          <span className="inline-block whitespace-nowrap" aria-hidden="true">
            {wordObj.chars.map((item, cIdx) => (
              <ScrollRevealedCharacter
                key={cIdx}
                char={item.ch}
                progress={progress}
                range={item.range}
              />
            ))}
          </span>
          {wIdx < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </p>
  );
}

/* ============================================================================
   3. STICKY SPLIT-SCROLL PILLAR ITEM (Left Column Letter-by-Letter Scroll Reveal)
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
  const { scrollYProgress } = useScroll({
    target: blockRef,
    offset: ['start 0.88', 'start 0.32'],
  });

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
      { rootMargin: '-25% 0px -35% 0px', threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pillar.index, onActivate]);

  return (
    <div
      ref={blockRef}
      onClick={() => onActivate(pillar.index)}
      className={`min-h-[44vh] lg:min-h-[58vh] flex flex-col justify-center py-10 sm:py-14 pl-5 sm:pl-7 border-l-2 transition-colors duration-300 cursor-pointer ${
        isActive ? 'border-[#0B0D10]' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="space-y-4 max-w-xl">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#146C4E]">
          <span>Pillar {pillar.number}</span>
          <span aria-hidden="true">·</span>
          <span>{pillar.kicker}</span>
        </div>

        <ScrollKineticTextBlock
          text={pillar.title}
          progress={scrollYProgress}
          startOffset={0}
          endOffset={0.45}
          className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#0B0D10] leading-[1.15]"
        />

        <ScrollKineticTextBlock
          text={pillar.description}
          progress={scrollYProgress}
          startOffset={0.2}
          endOffset={0.95}
          className="text-base sm:text-lg text-slate-700 leading-relaxed font-normal"
        />

        <div className="pt-2 text-xs font-mono text-slate-500">
          {pillar.metricLine}
        </div>
      </div>
    </div>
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

  // Scroll-linked expansion for Section 2: scales smoothly from a rounded card into near-fullscreen (max-w-[96vw])
  const { scrollYProgress: showcaseExpandProgress } = useScroll({
    target: showcaseSectionRef,
    offset: ['start 0.95', 'start 0.18'],
  });
  const showcaseScale = useTransform(showcaseExpandProgress, [0, 1], [0.88, 1]);

  // Scroll-linked letter-by-letter progress for Section 3
  const { scrollYProgress: kineticScrollProgress } = useScroll({
    target: kineticSectionRef,
    offset: ['start 0.82', 'end 0.38'],
  });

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
    'Software escrow should never rely on blind trust. Veridex inspects actual GitHub pull requests, runs tri-agent security and acceptance audits, enforces deterministic rupee payout caps, and releases milestone funds only after human sign-off.';

  return (
    <div className="min-h-[100dvh] max-w-[100vw] bg-white text-[#0B0D10] flex flex-col selection:bg-[#0B0D10] selection:text-white font-sans">
      {/* CLEAN STICKY HEADER ON WHITE (#FFFFFF) */}
      <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 lg:gap-10 min-w-0">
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

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('SIGN_IN')}
              className="text-sm font-medium text-slate-600 hover:text-[#0B0D10] transition-colors cursor-pointer whitespace-nowrap px-2 py-2"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('CREATE_ACCOUNT')}
              className="px-4 sm:px-5 py-2.5 min-h-[40px] rounded-full bg-[#0B0D10] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Escrow
            </button>
          </div>
        </div>
      </header>

      {/* ====================================================================
          SECTION 1 — HERO WITH INTERACTIVE CURSOR PARTICLE FIELD
          (Transparent content wrapper above z-0 particle canvas)
         ==================================================================== */}
      <section className="relative w-full bg-white overflow-hidden">
        {/* div:nth-of-type(1) — Full-bleed z-0 interactive particle canvas (pointer-events: none) */}
        <HeroCursorParticleCanvas />

        {/* div:nth-of-type(2) — Transparent Hero Content Wrapper */}
        <div className="relative z-10 bg-transparent max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-14 sm:pt-28 sm:pb-20 lg:pt-32 lg:pb-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-7"
          >
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-mono text-slate-500">
              <span>Evidence-to-Settlement Orchestration</span>
              <span aria-hidden="true">·</span>
              <span>GitHub PR &amp; Commit SHA Audit</span>
              <span aria-hidden="true">·</span>
              <span>Razorpay Test Mode</span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] text-[#0B0D10] leading-[1.05] text-balance max-w-4xl mx-auto">
              Veridex — Autonomous Software Verification &amp; Escrow
            </h1>

            <p className="text-base sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed font-normal text-balance">
              Lock milestone budgets in non-custodial authorization holds, verify real GitHub pull requests with three advisory AI agents, and release deterministic payouts upon human approval.
            </p>

            {/* Two clean pill buttons: Start Escrow and Try Jury Sandbox */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 max-w-md sm:max-w-none mx-auto">
              <button
                type="button"
                onClick={() => onOpenAuth('CREATE_ACCOUNT')}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-full bg-[#0B0D10] hover:bg-slate-800 text-white text-sm sm:text-base font-semibold text-center transition-all cursor-pointer shadow-[0_10px_30px_rgba(11,13,16,0.16)] flex items-center justify-center gap-2"
              >
                <span>Start Escrow</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="launch-jury-speed-demo-btn"
                onClick={handleOpenJuryDemo}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-full bg-white/90 backdrop-blur-xs hover:bg-slate-50 text-[#0B0D10] border border-slate-300 hover:border-slate-400 text-sm sm:text-base font-semibold text-center transition-all cursor-pointer"
              >
                Try Jury Sandbox
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ====================================================================
          SECTIONS 2, 3 & 4 — VERTICAL SCROLL FLOW ON CLEAN WHITE (#FFFFFF)
         ==================================================================== */}
      <section className="w-full bg-white px-2 sm:px-4 lg:px-6">
        <div className="w-full mx-auto">
          {/* ----------------------------------------------------------------
              SECTION 2 — EXPANDING FULL-WIDTH DARK VIDEO STAGE (max-w-[96vw])
              Scales smoothly from a rounded card into a near-fullscreen showcase
             ---------------------------------------------------------------- */}
          <div ref={showcaseSectionRef} className="pt-2 pb-20 sm:pb-28">
            <motion.div
              style={{ scale: showcaseScale }}
              className="w-full max-w-[96vw] xl:max-w-[1380px] mx-auto origin-top will-change-transform"
            >
              <VeridexShowcasePlayer
                onGetStarted={() => onOpenAuth('CREATE_ACCOUNT')}
                onLaunchJuryDemo={handleOpenJuryDemo}
              />
            </motion.div>
          </div>

          {/* ----------------------------------------------------------------
              SECTION 3 — SCROLL-DRIVEN LETTER-BY-LETTER KINETIC STATEMENT
              (Kept as-is: each character animates from opacity 0.15 -> 1)
             ---------------------------------------------------------------- */}
          <div
            ref={kineticSectionRef}
            className="max-w-7xl mx-auto px-2 sm:px-4 py-24 sm:py-36 lg:py-44 border-t border-slate-200/80"
          >
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="text-xs font-mono uppercase tracking-widest text-[#146C4E]">
                Verifiable Delivery Standard
              </div>

              <ScrollKineticTextBlock
                text={KINETIC_STATEMENT}
                progress={kineticScrollProgress}
                startOffset={0}
                endOffset={1}
                className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] text-[#0B0D10] leading-[1.14]"
              />
            </div>
          </div>

          {/* ----------------------------------------------------------------
              SECTION 4 — STICKY SPLIT-SCROLL 4-FEATURE SHOWCASE (Third Scroll)
              Left Column: 4 scrollable text blocks with letter-by-letter reveal
              Right Column: sticky top-24 realistic SaaS UI product mockups
             ---------------------------------------------------------------- */}
          <div
            ref={pillarsSectionRef}
            className="max-w-7xl mx-auto px-2 sm:px-4 py-16 sm:py-24 lg:py-28 border-t border-slate-200/80"
          >
            <div className="mb-12 sm:mb-16 max-w-3xl space-y-3">
              <div className="text-xs font-mono uppercase tracking-widest text-[#146C4E]">
                Four-Pillar Architecture
              </div>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0B0D10] leading-[1.1]">
                From locked rupees to cryptographic proof.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-start">
              {/* LEFT COLUMN: 4 Scrollable Text Blocks with Letter-by-Letter Reveal */}
              <div className="space-y-4">
                {FEATURE_PILLARS.map((pillar) => (
                  <PillarScrollTextBlock
                    key={pillar.index}
                    pillar={pillar}
                    isActive={activePillar === pillar.index}
                    onActivate={setActivePillar}
                  />
                ))}
              </div>

              {/* RIGHT COLUMN: Sticky top-24 Realistic SaaS UI Product Mockups */}
              <div className="sticky top-24">
                <div className="rounded-3xl bg-[#0B0D10] text-white border border-slate-800 shadow-[0_32px_90px_rgba(11,13,16,0.24)] overflow-hidden relative">
                  {/* Ambient radial studio backlight inside sticky card */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        activePillar === 0
                          ? 'radial-gradient(circle at 80% 15%, rgba(16,185,129,0.22), transparent 58%), radial-gradient(circle at 20% 85%, rgba(59,130,246,0.14), transparent 58%)'
                          : activePillar === 1
                          ? 'radial-gradient(circle at 25% 20%, rgba(16,185,129,0.22), transparent 58%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.16), transparent 58%)'
                          : activePillar === 2
                          ? 'radial-gradient(circle at 50% 20%, rgba(16,185,129,0.24), transparent 58%), radial-gradient(circle at 80% 85%, rgba(20,184,166,0.16), transparent 58%)'
                          : 'radial-gradient(circle at 75% 20%, rgba(16,185,129,0.26), transparent 58%), radial-gradient(circle at 20% 80%, rgba(59,130,246,0.16), transparent 58%)',
                    }}
                  />

                  {/* Top SaaS Window Chrome & Pillar Switcher */}
                  <div className="relative z-10 px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#111622]/90 backdrop-blur-md">
                    <div className="flex items-center gap-2.5">
                      <div className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="w-2.5 h-2.5 rounded-full bg-white/25" />
                        <span className="w-2.5 h-2.5 rounded-full bg-white/25" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#34D399]">
                        PILLAR {FEATURE_PILLARS[activePillar].number} / 04 ·{' '}
                        {FEATURE_PILLARS[activePillar].kicker.toUpperCase()}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {FEATURE_PILLARS.map((p) => (
                        <button
                          key={p.index}
                          type="button"
                          onClick={() => setActivePillar(p.index)}
                          aria-label={`View ${p.title}`}
                          className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                            activePillar === p.index
                              ? 'bg-white text-[#0B0D10] font-bold shadow-sm'
                              : 'bg-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {p.number}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Realistic Layered Product Mockup Stage (popLayout prevents blank gaps) */}
                  <div className="relative z-10 p-6 sm:p-7 min-h-[450px] sm:min-h-[480px] flex flex-col justify-between">
                    <AnimatePresence mode="popLayout">
                      {/* =====================================================
                          MOCKUP 01: ESCROW VAULT (Razorpay Hold + Timeline)
                         ===================================================== */}
                      {activePillar === 0 && (
                        <motion.div
                          key="pillar-mockup-0"
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-4 my-auto"
                        >
                          {/* Top Razorpay Vault Header Card */}
                          <div className="rounded-2xl bg-[#131926]/95 border border-white/15 p-5 shadow-2xl space-y-4">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center">
                                  <Lock className="w-5 h-5 text-[#34D399]" />
                                </div>
                                <div>
                                  <div className="text-xs font-mono text-white/50">
                                    RAZORPAY NON-CUSTODIAL HOLD
                                  </div>
                                  <div className="text-base font-bold text-white">
                                    Order #order_RzpTest99281
                                  </div>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-md bg-[#10B981]/20 border border-[#10B981]/40 text-xs font-mono font-bold text-[#34D399]">
                                🔒 LOCKED
                              </span>
                            </div>

                            {/* Amount & Counterparties Breakdown */}
                            <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                              <div>
                                <div className="text-[11px] font-mono text-white/45">
                                  AUTHORIZED ESCROW CAPITAL
                                </div>
                                <div className="text-2xl sm:text-3xl font-mono font-bold text-white mt-0.5">
                                  ₹2,500.00 <span className="text-xs font-normal text-[#34D399]">INR</span>
                                </div>
                              </div>
                              <div className="text-right font-mono text-xs space-y-0.5">
                                <div className="text-white/50">Capture Mode</div>
                                <div className="text-[#34D399] font-semibold">
                                  payment_capture: 0
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                                <div className="text-white/45 text-[10px]">CLIENT DEPOSITOR</div>
                                <div className="text-white font-semibold mt-0.5">Maya Kapoor</div>
                                <div className="text-white/45 text-[11px]">HDFC · •••• 4821</div>
                              </div>
                              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                                <div className="text-white/45 text-[10px]">ASSIGNED ENGINEER</div>
                                <div className="text-[#34D399] font-semibold mt-0.5">Arjun Nair</div>
                                <div className="text-white/45 text-[11px]">arjun.nair@okaxis</div>
                              </div>
                            </div>
                          </div>

                          {/* 4-Step Visual Escrow Lifecycle Timeline */}
                          <div className="rounded-2xl bg-[#131926]/90 border border-white/15 p-4 space-y-2.5">
                            <div className="flex items-center justify-between text-[11px] font-mono text-white/55">
                              <span>ESCROW SETTLEMENT TIMELINE</span>
                              <span className="text-[#34D399]">29-DAY AUTH WINDOW</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2 text-center font-mono text-[11px]">
                              {[
                                { step: '1. Order', state: 'Done', active: true },
                                { step: '2. Hold ₹', state: 'Locked', active: true },
                                { step: '3. AI Audit', state: 'Gated', active: false },
                                { step: '4. Capture', state: 'Human', active: false },
                              ].map((node) => (
                                <div
                                  key={node.step}
                                  className={`rounded-xl p-2 border ${
                                    node.active
                                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                                      : 'bg-[#0B0D10] border-white/10 text-white/50'
                                  }`}
                                >
                                  <div className="font-bold">{node.step}</div>
                                  <div className="text-[10px] opacity-80">{node.state}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* =====================================================
                          MOCKUP 02: TRI-AGENT CODE AUDIT (3 Agent Cards + Diff)
                         ===================================================== */}
                      {activePillar === 1 && (
                        <motion.div
                          key="pillar-mockup-1"
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-4 my-auto"
                        >
                          {/* 3-Column Realistic Agent Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[
                              {
                                role: 'EVIDENCE AGENT',
                                metric: '3/3 AC',
                                detail: 'PR #12 & 64 CI tests matched',
                              },
                              {
                                role: 'RISK AGENT',
                                metric: '0 CVEs',
                                detail: 'Lockfile & SAST scan clean',
                              },
                              {
                                role: 'ARBITRATOR',
                                metric: '99.4%',
                                detail: 'Advisory PASS synthesis',
                              },
                            ].map((ag) => (
                              <div
                                key={ag.role}
                                className="rounded-2xl bg-[#131926]/95 border border-white/15 p-3.5 shadow-xl flex flex-col justify-between space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] font-mono text-white/55">
                                    {ag.role}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 border border-[#10B981]/40 text-[10px] font-mono font-bold text-[#34D399]">
                                    VERIFIED
                                  </span>
                                </div>
                                <div className="text-lg font-mono font-bold text-white">
                                  {ag.metric}
                                </div>
                                <div className="text-[11px] text-white/60 leading-snug">
                                  {ag.detail}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Realistic Code Diff & AST Telemetry Window */}
                          <div className="rounded-2xl bg-[#0D121C] border border-white/15 overflow-hidden shadow-2xl">
                            <div className="px-4 py-2.5 bg-[#151C2B] border-b border-white/10 flex items-center justify-between text-xs font-mono">
                              <div className="flex items-center gap-2 text-white/80">
                                <GitPullRequest className="w-3.5 h-3.5 text-[#34D399]" />
                                <span>src/server/services/PaymentService.ts</span>
                              </div>
                              <span className="text-[#34D399]">AST 92.4% Covered</span>
                            </div>
                            <div className="p-4 font-mono text-[11px] space-y-1.5">
                              <div className="text-white/40">
                                @@ -112,4 +112,9 @@ verifyRazorpaySignature(orderId, paymentId)
                              </div>
                              <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                                + const expectedHmac = createHmac(&apos;sha256&apos;, secret)
                              </div>
                              <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                                +   .update(`$&#123;orderId&#125;|$&#123;paymentId&#125;`).digest(&apos;hex&apos;);
                              </div>
                              <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                                + assert.equal(timingSafeEqual(expectedHmac, sig), true);
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* =====================================================
                          MOCKUP 03: DETERMINISTIC POLICY ENGINE (Formula & Bars)
                         ===================================================== */}
                      {activePillar === 2 && (
                        <motion.div
                          key="pillar-mockup-2"
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-4 my-auto"
                        >
                          {/* Top Visual Rule-Engine Formula Banner */}
                          <div className="rounded-2xl bg-[#131926]/95 border border-[#10B981]/40 p-5 shadow-2xl space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-xs font-mono text-[#34D399]">
                                <Sliders className="w-4 h-4" />
                                <span>DETERMINISTIC SETTLEMENT FORMULA v2.0</span>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] text-[11px] font-mono font-bold">
                                GATE PASSED
                              </span>
                            </div>

                            <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 font-mono text-xs sm:text-sm text-white flex flex-wrap items-center justify-between gap-2">
                              <span>Verified Ratio (1.00) × Contract Cap (₹2,500)</span>
                              <span className="text-[#34D399] font-bold text-base">
                                = ₹2,500.00 Payout
                              </span>
                            </div>
                          </div>

                          {/* Interactive Threshold Progress Bars */}
                          <div className="rounded-2xl bg-[#131926]/90 border border-white/15 p-5 space-y-3.5">
                            <div className="text-[11px] font-mono text-white/50 uppercase">
                              POLICY THRESHOLD GATES &amp; DEDUCTION METERS
                            </div>

                            {[
                              {
                                label: 'Acceptance Criteria Verified Ratio',
                                valueText: '3 / 3 Criteria (100%)',
                                pct: 100,
                                badge: 'ELIGIBLE',
                              },
                              {
                                label: 'Automated CI Statement Coverage',
                                valueText: '92.4% (Min Threshold ≥ 80%)',
                                pct: 92,
                                badge: 'PASSED',
                              },
                              {
                                label: 'Critical & High Security Vulnerabilities',
                                valueText: '0 Found (Max Permitted: 0)',
                                pct: 100,
                                badge: 'CLEAN',
                              },
                            ].map((bar) => (
                              <div key={bar.label} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-mono">
                                  <span className="text-white/80">{bar.label}</span>
                                  <span className="text-[#34D399] font-semibold">
                                    {bar.valueText}
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#0B0D10] overflow-hidden border border-white/10">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#059669] to-[#34D399] rounded-full"
                                    style={{ width: `${bar.pct}%` }}
                                  />
                                </div>
                              </div>
                            ))}

                            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                              <span className="text-white/55">Mandatory Fiduciary Reviewer Gate</span>
                              <span className="text-[#34D399] font-bold">
                                ✓ Human Sign-Off Enforced
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* =====================================================
                          MOCKUP 04: TAMPER-EVIDENT EVIDENCE PASSPORT (SHA-256)
                         ===================================================== */}
                      {activePillar === 3 && (
                        <motion.div
                          key="pillar-mockup-3"
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-4 my-auto"
                        >
                          {/* Cryptographic Certificate Card */}
                          <div className="rounded-2xl bg-[#131926]/95 border border-[#10B981]/40 p-5 shadow-2xl space-y-4">
                            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 border border-[#10B981]/45 flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.3)]">
                                  <ShieldCheck className="w-5 h-5 text-[#34D399]" />
                                </div>
                                <div>
                                  <div className="text-[11px] font-mono text-[#34D399]">
                                    TRUSTCHAIN CRYPTOGRAPHIC CERTIFICATE
                                  </div>
                                  <div className="text-base font-bold text-white">
                                    Evidence Passport #pass_ms_01
                                  </div>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-md bg-[#10B981]/20 border border-[#10B981]/40 text-xs font-mono font-bold text-[#34D399]">
                                SEALED ✓
                              </span>
                            </div>

                            {/* GitHub Commit & Provenance Badge Row */}
                            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                              <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 space-y-1">
                                <div className="text-[10px] text-white/45">GITHUB COMMIT BADGE</div>
                                <div className="flex items-center gap-1.5 text-[#34D399] font-semibold">
                                  <GitCommit className="w-3.5 h-3.5" />
                                  <span>3e4e90ce6cee</span>
                                </div>
                              </div>
                              <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 space-y-1">
                                <div className="text-[10px] text-white/45">SETTLEMENT UTR</div>
                                <div className="text-white font-semibold">
                                  RZP · 432918475612
                                </div>
                              </div>
                            </div>

                            {/* Glowing 4-Block SHA-256 Hash Chain */}
                            <div className="space-y-2">
                              <div className="text-[11px] font-mono text-white/50">
                                IMMUTABLE SHA-256 MERKLE AUDIT CHAIN
                              </div>
                              <div className="space-y-1.5 font-mono text-[11px]">
                                {[
                                  {
                                    block: 'BLOCK #01 · CONTRACT LOCK',
                                    hash: 'sha256:4a81f0c2e91b...d308',
                                  },
                                  {
                                    block: 'BLOCK #02 · GITHUB PR & AST',
                                    hash: 'sha256:9f84127e46c6...81f3',
                                  },
                                  {
                                    block: 'BLOCK #03 · HUMAN SIGN-OFF & PAYOUT',
                                    hash: 'sha256:7d91c4e8b204...88d2',
                                  },
                                ].map((b) => (
                                  <div
                                    key={b.block}
                                    className="rounded-lg bg-[#0B0D10] border border-[#10B981]/25 px-3 py-2 flex items-center justify-between gap-2"
                                  >
                                    <span className="text-white/75">{b.block}</span>
                                    <span className="text-[#34D399]">{b.hash}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Bottom Card Footer */}
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono text-white/45">
                      <span>Veridex Fiduciary Engine · 60fps Sync</span>
                      <button
                        type="button"
                        onClick={handleOpenJuryDemo}
                        className="text-[#34D399] hover:underline cursor-pointer font-semibold"
                      >
                        Try Live in Sandbox &rarr;
                      </button>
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

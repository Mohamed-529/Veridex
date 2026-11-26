import React, { useEffect, useRef, useState } from 'react';
import { VeridexShowcasePlayer } from './VeridexShowcasePlayer.tsx';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';

interface PublicLandingPageProps {
  onOpenAuth: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT', prefillEmail?: string) => void;
}

/**
 * Unslop Effects.md Glyph Canvas:
 * Draws a cryptographic escrow shield & settlement lattice out of Veridex's own material:
 * code & currency glyphs (". : ₹ 1 7 4 0 { } / < > = # %") at a calm 8 fps.
 */
function EscrowGlyphShieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cell = 10;
    const chars = '.:₹1740{}/<#%';
    const cols = Math.floor(canvas.width / cell);
    const rows = Math.floor(canvas.height / cell);
    const cx = cols / 2;
    const cy = rows / 2;

    const cells: Array<{
      x: number;
      y: number;
      intensity: number;
      isAccent: boolean;
      seed: number;
    }> = [];

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dx = (x - cx) / (cols * 0.36);
        const dy = (y - cy) / (rows * 0.42);
        // Shield silhouette in normalized coordinates
        const inShieldTop = dy >= -0.85 && dy <= 0.15 && Math.abs(dx) <= 0.85;
        const inShieldTaper =
          dy > 0.15 && dy <= 0.92 && Math.abs(dx) <= 0.85 * (1 - (dy - 0.15) * 0.98);
        const inShield = inShieldTop || inShieldTaper;

        const dist = Math.hypot(dx, dy);
        const isRing = Math.abs(dist - 0.96) < 0.07;
        // Inner checkmark path
        const isCheck =
          (Math.abs(dy - (dx * 0.85 + 0.12)) < 0.11 && dx >= -0.35 && dx <= -0.05) ||
          (Math.abs(dy - (-dx * 0.95 + 0.04)) < 0.11 && dx > -0.05 && dx <= 0.42);

        let intensity = 0.08;
        let isAccent = false;

        if (isCheck) {
          intensity = 0.96;
          isAccent = true;
        } else if (inShield) {
          const edgeDist = Math.abs(Math.abs(dx) - 0.82);
          intensity = edgeDist < 0.1 ? 0.72 : 0.34 + (1 - dist) * 0.25;
          isAccent = edgeDist < 0.1;
        } else if (isRing) {
          intensity = 0.42;
        }

        cells.push({
          x,
          y,
          intensity,
          isAccent,
          seed: (x * 37 + y * 13) % 97,
        });
      }
    }

    let step = 0;
    let last = 0;
    let frame = 0;
    const fps = 8;

    const draw = (s: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const c of cells) {
        if (c.intensity < 0.12) continue;
        const jitter = Math.sin(c.seed + s * 0.35) > 0.88 ? 1 : 0;
        const idx = Math.min(
          chars.length - 1,
          Math.floor(c.intensity * (chars.length - 1)) + jitter
        );
        const ch = chars[idx];
        if (c.isAccent) {
          ctx.fillStyle = c.intensity > 0.85 ? '#4cc38a' : 'rgba(76, 195, 138, 0.72)';
        } else {
          ctx.fillStyle = `rgba(237, 237, 237, ${Math.min(0.65, c.intensity * 0.75)})`;
        }
        ctx.fillText(ch, c.x * cell + cell / 2, c.y * cell + cell / 2);
      }
    };

    draw(0);

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 1000 / fps) return;
      last = now;
      step += 1;
      draw(step);
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={160}
      aria-label="Cryptographic escrow shield rendered in currency and code glyphs"
      className="w-[220px] h-[160px] shrink-0 opacity-95"
    />
  );
}

export function PublicLandingPage({ onOpenAuth }: PublicLandingPageProps) {
  const [heroEmail, setHeroEmail] = useState('');
  const videoSectionRef = useRef<HTMLElement | null>(null);

  const handleHeroSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenAuth('CREATE_ACCOUNT', heroEmail.trim());
  };

  const scrollToVideo = () => {
    videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#171717] flex flex-col selection:bg-[#16a34a] selection:text-white font-sans">
      {/* PASS 6 — QUIET NAVIGATION: Logo, existing links, quiet Log in text link + 1 solid button */}
      <header className="sticky top-0 z-40 w-full bg-[#fafafa]/95 backdrop-blur-md border-b border-[#171717]/[0.08]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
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
              style={{
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(0,0,0,0.06)',
              }}
              className="px-3 sm:px-4 py-2 min-h-[38px] rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Start escrow
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: UNSLOP ASYMMETRIC SPLIT HERO (Left: Calm Headline + 1 Primary/1 Secondary Action; Right: Real Rendered Escrow Vault & Thermal Receipt Object + Glyph Lattice) */}
      <section className="w-full border-b border-[#171717]/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* LEFT COLUMN (Cols 1-6): Text on calm space, left-aligned, weight 500, zero pill badge above headline */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#525252]">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
                <span>Non-custodial INR milestone escrow</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[56px] font-medium tracking-[-0.03em] text-[#171717] leading-[1.08] text-balance">
                Release milestone payouts when the code passes inspection
              </h1>

              <p className="text-base sm:text-lg text-[#525252] max-w-xl leading-relaxed font-normal">
                Clients lock funds in 29-day bank authorization holds. Engineers push GitHub pull requests and test suites—when every acceptance criterion verifies, payout captures in ₹ and source code unlocks.
              </p>

              {/* Inline Email + 1 Primary Button + 1 Secondary Action */}
              <form
                onSubmit={handleHeroSignUp}
                className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 max-w-xl"
              >
                <input
                  type="email"
                  value={heroEmail}
                  onChange={(e) => setHeroEmail(e.target.value)}
                  placeholder="Work email address"
                  aria-label="Work email address"
                  className="w-full sm:flex-1 h-12 px-4 rounded-[10px] bg-white border border-[#171717]/12 text-sm text-[#171717] placeholder:text-[#737373] focus:outline-none focus:border-[#171717] transition-colors"
                />
                <button
                  type="submit"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 1px 2px rgba(0,0,0,0.08)',
                  }}
                  className="w-full sm:w-auto h-12 px-5 sm:px-6 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  Create escrow account
                </button>
                <button
                  type="button"
                  onClick={scrollToVideo}
                  className="w-full sm:w-auto h-12 px-4 rounded-[10px] bg-[#f4f4f5] hover:bg-[#e4e4e7] border border-[#171717]/[0.08] text-sm font-medium text-[#171717] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Interactive tour
                </button>
              </form>

              {/* Quiet monospace factual footer line */}
              <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:gap-6 text-xs font-mono text-[#737373] tabular-nums">
                <span>29-day gateway hold</span>
                <span aria-hidden="true">·</span>
                <span>Zero-tolerance AST &amp; diff check</span>
                <span aria-hidden="true">·</span>
                <span>45-day post-payout warranty</span>
              </div>
            </div>

            {/* RIGHT COLUMN (Cols 7-12): THE BRIGHT ELEMENT / PRODUCT MOMENT (Dark Graphite Instrument Window + Glyph Lattice + Thermal Settlement Receipt) */}
            <div className="lg:col-span-6 min-w-0">
              <div className="rounded-[20px] bg-[#0f0f10] text-[#ededed] border border-[#171717]/15 shadow-[0_16px_40px_rgba(0,0,0,0.12)] p-4 sm:p-6 space-y-4 sm:space-y-5">
                {/* Instrument Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#4cc38a] shrink-0" />
                    <span className="text-xs font-mono text-[#ededed] font-medium truncate">
                      Fiduciary escrow instrument · #ct_veridex_01
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-[6px] bg-[#19191b] border border-white/[0.08] text-xs font-mono text-[#4cc38a] shrink-0">
                    SHA-256 SEALED
                  </span>
                </div>

                {/* Upper Row: Rendered Escrow Bank Hold Card + Live Code/Currency Glyph Lattice */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  {/* Studio-Lit Escrow Bank Hold Card */}
                  <div
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
                    }}
                    className="sm:col-span-7 rounded-[14px] bg-[#19191b] border border-white/[0.08] p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-[#85858b]">Escrow authorization hold</span>
                      <span className="w-6 h-4 rounded-[4px] bg-[#232325] border border-white/15 inline-block" />
                    </div>
                    <div className="text-3xl font-medium text-[#ededed] tracking-tight tabular-nums">
                      ₹5,200.00
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/[0.06] text-xs font-mono">
                      <div>
                        <span className="text-[#85858b] block">Milestone 1 cap</span>
                        <span className="text-[#4cc38a] tabular-nums">₹1,800.00</span>
                      </div>
                      <div>
                        <span className="text-[#85858b] block">Source repository</span>
                        <span className="text-[#ededed]">Unlocked on capture</span>
                      </div>
                    </div>
                  </div>

                  {/* Unslop Effects.md Glyph Canvas (Drawn in ₹, digits, and code brackets) */}
                  <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-[14px] bg-[#141415] border border-white/[0.06] p-2">
                    <EscrowGlyphShieldCanvas />
                  </div>
                </div>

                {/* Lower Row: 3 Compact Verification Signals + Thermal Paper Settlement Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                  <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06] flex sm:block items-center justify-between gap-2">
                    <span className="text-[#85858b] block">1. Evidence</span>
                    <span className="text-[#ededed] font-medium sm:mt-0.5 block">3/3 criteria ✓</span>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06] flex sm:block items-center justify-between gap-2">
                    <span className="text-[#85858b] block">2. Security</span>
                    <span className="text-[#ededed] font-medium sm:mt-0.5 block">0 CVEs · Clean ✓</span>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06] flex sm:block items-center justify-between gap-2">
                    <span className="text-[#85858b] block">3. CI suite</span>
                    <span className="text-[#4cc38a] font-medium sm:mt-0.5 block tabular-nums">64/64 passed</span>
                  </div>
                </div>

                {/* Tactile Paper Settlement Receipt Strip rising from the bottom */}
                <div className="rounded-[12px] bg-[#fcfbf7] text-[#171717] p-3.5 sm:p-4 font-mono text-xs border border-[#171717]/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-dashed border-[#171717]/20 pb-2">
                    <span className="font-medium">VERIDEX SETTLEMENT RECEIPT</span>
                    <span className="text-[#16a34a] font-medium">CAPTURED · ₹1,800.00</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[#525252] tabular-nums">
                    <span>PR #14 · commit e84b2c1f</span>
                    <span>45-day support active</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-4 w-full opacity-70"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #171717 0px, #171717 2px, transparent 2px, transparent 4px, #171717 4px, #171717 5px, transparent 5px, transparent 8px, #171717 8px, #171717 11px, transparent 11px, transparent 13px)',
                    }}
                  />
                </div>
              </div>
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

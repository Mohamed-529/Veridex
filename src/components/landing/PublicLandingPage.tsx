import React, { useRef, useState } from 'react';
import { VeridexShowcasePlayer } from './VeridexShowcasePlayer.tsx';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { ArchitecturalHeroBackground } from './ArchitecturalHeroBackground.tsx';
import { InteractiveEscrowPipeline3D } from './InteractiveEscrowPipeline3D.tsx';

interface PublicLandingPageProps {
  onOpenAuth: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT', prefillEmail?: string) => void;
  onLaunchSandbox?: (personaId: 'client_01' | 'dev_01', targetRoute?: string) => void;
}

export function PublicLandingPage({ onOpenAuth, onLaunchSandbox }: PublicLandingPageProps) {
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

      {/* SECTION 1: ARCHITECTURAL SPLIT HERO (Left: Animated SVG Background + Headline, 2 Cards & Email Signup; Right: Real 3D Drag-to-Rotate Verification Pipeline) */}
      <section className="relative w-full overflow-hidden bg-[#F8F9FA] border-b border-[#102A24]/[0.08]">
        {/* Animated Multi-Line Diagonal Architectural SVG Background with Center Readability Mask */}
        <ArchitecturalHeroBackground />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* LEFT COLUMN (Cols 1-6): Crisp Typography, 2 Core Cards & Email Signup CTA */}
            <div className="lg:col-span-6 space-y-5 text-left min-w-0">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#102A24]">
                AUTONOMOUS SOFTWARE ESCROW
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.03em] text-[#0F172A] leading-[1.06] text-balance">
                Get paid automatically when your code passes verification
              </h1>

              <p className="text-base sm:text-[17px] text-[#334155] max-w-lg leading-relaxed font-normal">
                Lock INR (₹) milestone funds in non-custodial escrow. Release payouts automatically once GitHub PR verification and client sign-off pass.
              </p>

              {/* 2 Crisp Architectural Feature Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl">
                <div className="p-4 rounded-xl bg-white/95 border border-[#102A24]/12 shadow-[0_1px_6px_rgba(16,42,36,0.04)] space-y-1 min-w-0">
                  <h2 className="text-sm font-semibold text-[#0F172A] tracking-[-0.01em]">
                    Tri-Agent Code Audit
                  </h2>
                  <p className="text-[13px] text-[#475569] leading-snug">
                    Automated PR diff, AST, and CI test verification.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white/95 border border-[#102A24]/12 shadow-[0_1px_6px_rgba(16,42,36,0.04)] space-y-1 min-w-0">
                  <h2 className="text-sm font-semibold text-[#0F172A] tracking-[-0.01em]">
                    Non-Custodial Escrow Hold
                  </h2>
                  <p className="text-[13px] text-[#475569] leading-snug">
                    29-day bank holds in ₹ with human sign-off &amp; 45-day warranty.
                  </p>
                </div>
              </div>

              {/* Crisp Email Signup + Primary Emerald CTA & Outlined Secondary Action */}
              <form
                onSubmit={handleHeroSignUp}
                className="pt-1 max-w-xl"
              >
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
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 2px 6px rgba(5,150,105,0.20)',
                    }}
                    className="w-full sm:w-auto min-h-[44px] h-11 px-5 rounded-[10px] bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer"
                  >
                    Start Escrow
                  </button>
                  <button
                    type="button"
                    onClick={scrollToVideo}
                    className="w-full sm:w-auto min-h-[44px] h-11 px-5 rounded-[10px] bg-white hover:bg-[#ECFDF5] border border-[#059669]/50 text-sm font-semibold text-[#065F46] text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer"
                  >
                    Watch Demo
                  </button>
                </div>
              </form>

              {/* One-click judge sandbox: real workbench, no signup or bank details */}
              {onLaunchSandbox && (
                <div className="pt-0.5 space-y-2 max-w-xl">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onLaunchSandbox('client_01', '/reviews')}
                      className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium text-center whitespace-normal sm:whitespace-nowrap transition-colors cursor-pointer"
                    >
                      Try live workbench as Client (Elena) →
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchSandbox('dev_01', '/reviews')}
                      className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-white hover:bg-[#ECFDF5] border border-[#102A24]/15 text-sm font-medium text-[#0F172A] text-center whitespace-normal sm:whitespace-nowrap transition-colors cursor-pointer"
                    >
                      Try as Developer (Marcus) →
                    </button>
                  </div>
                  <p className="text-xs font-mono text-[#475569]">
                    Instant sandbox · No signup or bank details required
                  </p>
                </div>
              )}

              {/* Quiet monospace factual footer line */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-[#475569] tabular-nums">
                <span>₹1 live hold test</span>
                <span aria-hidden="true">·</span>
                <span>Zero-tolerance code audit</span>
                <span aria-hidden="true">·</span>
                <span>45-day warranty</span>
              </div>
            </div>

            {/* RIGHT COLUMN (Cols 7-12): GENUINELY INTERACTIVE DRAG-TO-ROTATE 3D ESCROW PIPELINE */}
            <div className="lg:col-span-6 min-w-0">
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

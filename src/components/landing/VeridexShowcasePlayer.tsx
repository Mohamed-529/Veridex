import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Cpu,
  FileCheck2,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Lock,
  Play,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

interface VeridexShowcasePlayerProps {
  onGetStarted: () => void;
  onLaunchJuryDemo?: () => void;
}

type ScreenIndex = 0 | 1 | 2;

const SCREEN_DURATION_MS = 6000;

const SHOWCASE_SCREENS: ReadonlyArray<{
  id: ScreenIndex;
  step: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  videoStartSec: number;
}> = [
  {
    id: 0,
    step: '01',
    shortLabel: 'GitHub PR & SHA Diff',
    title: 'Real GitHub PR Diff & Commit SHA Verification',
    subtitle: 'Live AST parser inspects actual pull request diffs, commit signatures, and 64/64 CI test runs',
    videoStartSec: 10,
  },
  {
    id: 1,
    step: '02',
    shortLabel: 'Live 3-Agent Audit',
    title: 'Live Tri-Agent Code Audit Terminal & Advisory Cards',
    subtitle: 'Evidence, Risk, and Arbitrator agents verify contractual criteria and CVE posture in parallel',
    videoStartSec: 36,
  },
  {
    id: 2,
    step: '03',
    shortLabel: 'Razorpay & Receipt',
    title: 'Razorpay Test Mode Checkout & Verified Settlement Receipt',
    subtitle: 'Human sign-off executes HMAC-verified capture and mints a SHA-256 thermal settlement receipt',
    videoStartSec: 78,
  },
];

export function VeridexShowcasePlayer({
  onGetStarted,
  onLaunchJuryDemo,
}: VeridexShowcasePlayerProps) {
  const [activeScreen, setActiveScreen] = useState<ScreenIndex>(0);
  const [progressPct, setProgressPct] = useState<number>(0);
  // Auto-play on load/refresh: starts playing immediately with NO button covering the screen
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [hasEnded, setHasEnded] = useState<boolean>(false);
  const [videoBgReady, setVideoBgReady] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Start HTML5 video automatically on mount/refresh (muted + playsInline, no loop so onEnded triggers)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.currentTime = 0;
    const playPromise = v.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setHasEnded(false);
        })
        .catch(() => {
          // Even if browser blocks background video element, the 3-screen high-contrast showcase auto-plays
          setIsPlaying(true);
          setHasEnded(false);
        });
    }
  }, []);

  // Auto-advance through Screen 1 -> Screen 2 -> Screen 3 during active playback, then fire onEnded state
  useEffect(() => {
    if (!isPlaying || hasEnded) return;
    const tickMs = 50;
    const step = (tickMs / SCREEN_DURATION_MS) * 100;

    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev + step >= 100) {
          if (activeScreen < 2) {
            const nextIdx = (activeScreen + 1) as ScreenIndex;
            setActiveScreen(nextIdx);
            if (videoRef.current && Number.isFinite(videoRef.current.duration)) {
              const target = SHOWCASE_SCREENS[nextIdx].videoStartSec;
              if (videoRef.current.duration > target) {
                videoRef.current.currentTime = target;
              }
            }
            return 0;
          } else {
            // Completed all 3 screens -> pause and reveal centered "Play intro" replay button
            setIsPlaying(false);
            setHasEnded(true);
            if (videoRef.current) {
              videoRef.current.pause();
            }
            return 100;
          }
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [activeScreen, isPlaying, hasEnded]);

  const handleVideoEnded = () => {
    setIsPlaying(false);
    setHasEnded(true);
    setProgressPct(100);
  };

  const handleReplayIntro = () => {
    setHasEnded(false);
    setActiveScreen(0);
    setProgressPct(0);
    setIsPlaying(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  };

  const handleSelectScreen = (index: ScreenIndex) => {
    setActiveScreen(index);
    setProgressPct(0);
    setHasEnded(false);
    setIsPlaying(true);
    if (videoRef.current && Number.isFinite(videoRef.current.duration)) {
      const target = SHOWCASE_SCREENS[index].videoStartSec;
      if (videoRef.current.duration > target) {
        videoRef.current.currentTime = target;
      }
      videoRef.current.play().catch(() => {});
    }
  };

  const handleOpenLiveTest = () => {
    if (onLaunchJuryDemo) {
      onLaunchJuryDemo();
    } else {
      window.location.hash = '#jury-sandbox';
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="w-full mx-auto">
      {/* EXPANDING DARK SHOWCASE STAGE (bg-[#0B0D10], rounded-3xl) */}
      <div className="relative rounded-3xl bg-[#0B0D10] text-white border border-white/15 shadow-[0_40px_110px_rgba(11,13,16,0.32)] overflow-hidden">
        {/* Background Auto-Playing Full-Bleed Video Layer (Subtle atmospheric motion layer behind crisp 2x UI stage) */}
        <video
          ref={videoRef}
          src="/veridex-showcase.mp4"
          autoPlay
          muted
          playsInline
          onLoadedData={() => setVideoBgReady(true)}
          onEnded={handleVideoEnded}
          className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-700 ${
            videoBgReady ? 'opacity-20' : 'opacity-0'
          }`}
        />

        {/* Multi-layer ambient studio glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              activeScreen === 0
                ? 'radial-gradient(circle at 18% 22%, rgba(16,185,129,0.22), transparent 55%), radial-gradient(circle at 82% 78%, rgba(59,130,246,0.18), transparent 55%), linear-gradient(180deg, rgba(11,13,16,0.72) 0%, rgba(11,13,16,0.92) 100%)'
                : activeScreen === 1
                ? 'radial-gradient(circle at 50% 18%, rgba(16,185,129,0.25), transparent 58%), radial-gradient(circle at 85% 75%, rgba(99,102,241,0.18), transparent 58%), linear-gradient(180deg, rgba(11,13,16,0.72) 0%, rgba(11,13,16,0.92) 100%)'
                : 'radial-gradient(circle at 78% 22%, rgba(16,185,129,0.26), transparent 58%), radial-gradient(circle at 22% 78%, rgba(20,184,166,0.18), transparent 58%), linear-gradient(180deg, rgba(11,13,16,0.72) 0%, rgba(11,13,16,0.92) 100%)',
          }}
        />

        {/* Top macOS-style Studio Window Bar */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-4 border-b border-white/10 bg-[#0B0D10]/85 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-3 h-3 rounded-full bg-[#FF5F56]/80 border border-white/10" />
              <span className="w-3 h-3 rounded-full bg-[#FFBD2E]/80 border border-white/10" />
              <span className="w-3 h-3 rounded-full bg-[#27C93F] border border-white/10" />
            </div>
            <div className="h-4 w-px bg-white/15 mx-1" aria-hidden="true" />
            <span className="text-xs font-mono text-white/70 truncate">
              veridex.embarko.app — {SHOWCASE_SCREENS[activeScreen].step} / 03 · {SHOWCASE_SCREENS[activeScreen].shortLabel}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-mono text-[#34D399]">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>{hasEnded ? 'WALKTHROUGH COMPLETE' : 'AUTO-PLAYING LIVE FLOW'}</span>
            </div>
          </div>
        </div>

        {/* MAIN 3D PERSPECTIVE PRODUCT STAGE (No button covering screen while playing!) */}
        <div className="relative z-10 w-full min-h-[470px] sm:min-h-[550px] lg:min-h-[600px] p-5 sm:p-8 lg:p-11 flex flex-col justify-between">
          {/* Top Screen Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#34D399] uppercase tracking-wider">
                <span>STAGE {SHOWCASE_SCREENS[activeScreen].step} OF 03</span>
                <span aria-hidden="true">·</span>
                <span>{SHOWCASE_SCREENS[activeScreen].shortLabel}</span>
              </div>
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white">
                {SHOWCASE_SCREENS[activeScreen].title}
              </h3>
              <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
                {SHOWCASE_SCREENS[activeScreen].subtitle}
              </p>
            </div>

            {/* Step Counter & Live Telemetry Readout */}
            <div className="shrink-0 flex items-center gap-3 text-xs font-mono">
              <div className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white/80">
                Contract <span className="text-[#34D399] font-semibold">#VRX-2026-09</span> · ₹2,500.00
              </div>
            </div>
          </div>

          {/* 3-SCREEN FLOATING UI DEPTH STAGE */}
          <div className="my-auto py-6">
            <AnimatePresence mode="popLayout">
              {/* =============================================================
                  SCREEN 1: REAL GITHUB PR DIFF & COMMIT SHA CHECK
                 ============================================================= */}
              {activeScreen === 0 && (
                <motion.div
                  key="stage-screen-0"
                  initial={{ opacity: 0, y: 16, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.985 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
                >
                  {/* Left: Realistic GitHub PR Diff & Commit SHA Window */}
                  <div className="lg:col-span-7 rounded-2xl bg-[#111622]/95 border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col justify-between">
                    <div className="px-5 py-3.5 bg-[#161C2A] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <GitPullRequest className="w-4 h-4 text-[#34D399] shrink-0" />
                        <span className="text-xs sm:text-sm font-mono font-semibold text-white truncate">
                          Mohamed-529/Veridex · PR #12
                        </span>
                        <span className="text-xs font-mono text-[#34D399] bg-[#10B981]/15 border border-[#10B981]/30 px-2 py-0.5 rounded-md">
                          Merged
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono text-white/60">
                        <GitCommit className="w-3.5 h-3.5 text-[#34D399]" />
                        <span>3e4e90ce6cee</span>
                      </div>
                    </div>

                    {/* Syntax-Highlighted Code Diff View */}
                    <div className="p-4 sm:p-5 font-mono text-xs space-y-1.5 bg-[#0D111A] text-white/85 overflow-hidden">
                      <div className="flex items-center justify-between text-[11px] text-white/45 pb-2 border-b border-white/10">
                        <span>src/server/services/SettlementPolicyEngine.ts</span>
                        <span className="text-[#34D399]">+142 −12 lines · AST Verified</span>
                      </div>
                      <div className="text-white/40 py-0.5">
                        @@ -48,6 +48,15 @@ export class SettlementPolicyEngine &#123;
                      </div>
                      <div className="bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded border-l-2 border-rose-400">
                        - const permittedCents = milestone.agreedAmountCents;
                      </div>
                      <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                        + const grossEligible = Math.round(agreedCents * verifiedRatio);
                      </div>
                      <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                        + const permittedCents = Math.max(0, grossEligible - latePenaltyCents);
                      </div>
                      <div className="bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded border-l-2 border-emerald-400">
                        + assertFiduciaryHumanApproval(reviewDecision, permittedCents);
                      </div>
                      <div className="text-white/50 py-0.5">
                        &#125;
                      </div>
                    </div>

                    {/* Bottom Provenance & CI Status Bar */}
                    <div className="px-5 py-3.5 bg-[#141A26] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                      <div className="flex items-center gap-2 text-[#34D399]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>64 / 64 CI Checks Passed (92.4% Coverage)</span>
                      </div>
                      <span className="text-white/55 truncate">
                        SHA-256: 9f84127e46c655f4a801c90e
                      </span>
                    </div>
                  </div>

                  {/* Right: Floating Requirement & Provenance Inspector Card */}
                  <div className="lg:col-span-5 rounded-2xl bg-[#131926]/95 border border-white/15 p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                      <div>
                        <div className="text-[11px] font-mono text-white/45 uppercase">
                          PROVENANCE &amp; AST MATCHER
                        </div>
                        <div className="text-sm sm:text-base font-semibold text-white mt-0.5">
                          35 Repository Files Anchored
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#10B981]/15 border border-[#10B981]/35 text-xs font-mono font-semibold text-[#34D399]">
                        100% MATCH
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {[
                        {
                          id: 'AC-01',
                          name: 'GitHub PR & Commit Signature Verification',
                          file: 'ProvenanceService.ts · 28 tests',
                          score: 'VERIFIED',
                        },
                        {
                          id: 'AC-02',
                          name: 'Deterministic Policy Cap & Late Basis Math',
                          file: 'SettlementPolicyEngine.ts · 22 tests',
                          score: 'VERIFIED',
                        },
                        {
                          id: 'AC-03',
                          name: 'Razorpay HMAC-SHA256 Manual Capture Hold',
                          file: 'PaymentService.ts · 14 tests',
                          score: 'VERIFIED',
                        },
                      ].map((ac) => (
                        <div
                          key={ac.id}
                          className="rounded-xl bg-[#0B0D10]/90 border border-white/10 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {ac.id} · {ac.name}
                            </div>
                            <div className="text-[11px] font-mono text-white/50 truncate mt-0.5">
                              {ac.file}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] text-[11px] font-mono font-bold shrink-0">
                            ✓ {ac.score}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                      <span className="text-white/50">Developer Submitter</span>
                      <span className="text-white font-semibold">Arjun Nair · Full-Stack</span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* =============================================================
                  SCREEN 2: LIVE 3-AGENT CODE AUDIT TERMINAL & CARDS
                 ============================================================= */}
              {activeScreen === 1 && (
                <motion.div
                  key="stage-screen-1"
                  initial={{ opacity: 0, y: 16, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.985 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  {/* 3 Floating Agent Inspection Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      {
                        badge: 'AGENT 01 · EVIDENCE',
                        title: 'AST & PR Diff Inspector',
                        status: 'VERIFIED',
                        headline: '3 / 3 Criteria Matched',
                        codeLine: '✓ commit 3e4e90ce6cee == PR #12 HEAD',
                        detail: 'Zero mock stubs or empty handlers detected across 35 TypeScript modules.',
                      },
                      {
                        badge: 'AGENT 02 · RISK & CVE',
                        title: 'Security & Dependency Audit',
                        status: 'VERIFIED',
                        headline: '0 Critical · 0 High CVEs',
                        codeLine: '✓ lockfile & SAST rules: 0 findings',
                        detail: 'Verified HMAC-SHA256 webhook verification and parameterized SQLite queries.',
                      },
                      {
                        badge: 'AGENT 03 · ARBITRATOR',
                        title: 'Contractual Advisory Synthesis',
                        status: 'VERIFIED',
                        headline: 'PASS · Recommend Release',
                        codeLine: '✓ Advisory Cap: ₹2,500.00 Eligible',
                        detail: 'All contractual acceptance gates satisfied. Awaiting human fiduciary approval.',
                      },
                    ].map((agent) => (
                      <div
                        key={agent.badge}
                        className="rounded-2xl bg-[#121826]/95 border border-white/15 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-white/55">
                              {agent.badge}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#10B981]/20 border border-[#10B981]/40 text-[11px] font-mono font-bold text-[#34D399]">
                              ✓ {agent.status}
                            </span>
                          </div>
                          <div className="text-base font-bold text-white">
                            {agent.headline}
                          </div>
                          <div className="rounded-lg bg-[#0B0D10] border border-white/10 px-3 py-2 font-mono text-[11px] text-[#34D399] truncate">
                            {agent.codeLine}
                          </div>
                          <p className="text-xs text-white/65 leading-relaxed">
                            {agent.detail}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-white/50">
                          <span>{agent.title}</span>
                          <span className="text-[#34D399]">99.4% Conf.</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Live Terminal Output & Deterministic Policy Calculation Bar */}
                  <div className="rounded-2xl bg-[#0E131D] border border-[#10B981]/40 p-4 sm:p-5 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 flex items-center justify-center shrink-0">
                        <Terminal className="w-5 h-5 text-[#34D399]" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-mono text-[#34D399]">
                          DETERMINISTIC POLICY ENGINE · FORMULA v2.0
                        </div>
                        <div className="text-xs sm:text-sm font-mono text-white truncate">
                          Permitted Payout = ₹2,500.00 Agreed × 1.00 Verified Ratio − ₹0.00 Penalty ={' '}
                          <span className="text-[#34D399] font-bold">₹2,500.00 Permitted</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-3">
                      <span className="px-3 py-1.5 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-xs font-mono font-bold text-[#34D399]">
                        HUMAN APPROVAL GATE READY
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* =============================================================
                  SCREEN 3: RAZORPAY TEST CHECKOUT & SETTLEMENT RECEIPT
                 ============================================================= */}
              {activeScreen === 2 && (
                <motion.div
                  key="stage-screen-2"
                  initial={{ opacity: 0, y: 16, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.985 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
                >
                  {/* Left: Realistic Razorpay Test Mode Checkout & Verification Modal */}
                  <div className="lg:col-span-7 rounded-2xl bg-[#121826]/95 border border-white/15 p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col justify-between space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center">
                          <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-white">
                            Razorpay Test Mode — Manual Capture Settlement
                          </div>
                          <div className="text-[11px] font-mono text-white/50">
                            Server-Verified HMAC-SHA256 Signature · Non-Custodial Hold
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#10B981]/20 border border-[#10B981]/40 text-xs font-mono font-bold text-[#34D399]">
                        CAPTURED ✓
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-mono text-white/45">
                          CLIENT PAYER &amp; UPI VPA
                        </div>
                        <div className="text-xs sm:text-sm font-mono font-semibold text-white">
                          Maya Kapoor · success@razorpay
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-mono text-white/45">
                          DEVELOPER PAYOUT
                        </div>
                        <div className="text-xs sm:text-sm font-mono font-semibold text-[#34D399]">
                          Arjun Nair · +₹2,500.00 Disbursed
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-mono text-white/45">
                          ORDER &amp; PAYMENT ID
                        </div>
                        <div className="text-xs sm:text-sm font-mono text-white truncate">
                          order_RzpTest99281 · pay_RzpCap88412
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-mono text-white/45">
                          EVIDENCE PASSPORT SEAL
                        </div>
                        <div className="text-xs sm:text-sm font-mono text-[#34D399]">
                          SHA-256 CHAIN VERIFIED
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-white/65">
                        Audit Root: sha256:7d91c4e8b2049f1a6c3e88d2
                      </span>
                      <span className="text-[#34D399] font-semibold">
                        🔓 Deliverable .ZIP Unlocked
                      </span>
                    </div>
                  </div>

                  {/* Right: High-Contrast Thermal Settlement Receipt Card */}
                  <div className="lg:col-span-5 rounded-2xl bg-white text-[#0B0D10] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.7)] flex flex-col justify-between space-y-4">
                    <div className="flex items-start justify-between border-b-2 border-dashed border-slate-300 pb-3.5">
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
                          VERIDEX OFFICIAL RECEIPT
                        </div>
                        <div className="text-base sm:text-lg font-bold text-[#0B0D10] mt-0.5">
                          Milestone #1 Settlement Proof
                        </div>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#146C4E]/10 flex items-center justify-center">
                        <Receipt className="w-5 h-5 text-[#146C4E]" />
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Contract Budget</span>
                        <span className="font-semibold text-[#0B0D10]">₹2,500.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tri-Agent Score</span>
                        <span className="font-semibold text-[#146C4E]">3/3 AC (99.4%)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Late Deduction</span>
                        <span className="text-slate-700">₹0.00</span>
                      </div>
                      <div className="flex justify-between pt-2.5 border-t border-slate-200 text-sm">
                        <span className="font-bold text-[#0B0D10]">Total Released</span>
                        <span className="font-bold text-[#146C4E]">₹2,500.00 ✓</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t-2 border-dashed border-slate-300 flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span>UTR: 432918475612</span>
                      <span className="text-[#146C4E] font-bold">PASSPORT SEALED</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Continuous Progress Rail */}
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#10B981] transition-all duration-75"
              style={{ width: `${Math.min(100, Math.round(progressPct))}%` }}
            />
          </div>

          {/* POST-FINISH CENTERED "Play intro" REPLAY OVERLAY (Appears ONLY after video/walkthrough finishes!) */}
          <AnimatePresence>
            {hasEnded && (
              <motion.div
                key="post-finish-replay-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="absolute inset-0 z-30 bg-[#0B0D10]/70 backdrop-blur-md flex flex-col items-center justify-center gap-4 p-6 text-center"
              >
                <div className="text-xs font-mono uppercase tracking-widest text-[#34D399]">
                  3-Stage Verification Walkthrough Complete
                </div>
                <button
                  type="button"
                  onClick={handleReplayIntro}
                  className="px-7 py-3.5 rounded-full bg-white text-[#0B0D10] hover:bg-slate-100 text-sm sm:text-base font-bold shadow-[0_20px_50px_rgba(255,255,255,0.25)] flex items-center gap-2.5 cursor-pointer transition-transform active:scale-95"
                >
                  <Play className="w-4 h-4 fill-[#0B0D10]" />
                  <span>Play intro</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* BOTTOM FLOATING SCREEN-SWITCHER DOCK */}
        <div className="relative z-30 pb-6 pt-2 px-4 flex flex-col sm:flex-row items-center justify-center gap-3 bg-[#0B0D10]">
          <div
            role="tablist"
            aria-label="Interactive showcase screens"
            className="rounded-full bg-[#161B26]/95 backdrop-blur-xl border border-white/15 p-1.5 flex items-center gap-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.75)]"
          >
            {[
              {
                id: 0 as ScreenIndex,
                label: '01 · GitHub PR Diff',
                icon: GitBranch,
              },
              {
                id: 1 as ScreenIndex,
                label: '02 · Tri-Agent Audit',
                icon: Cpu,
              },
              {
                id: 2 as ScreenIndex,
                label: '03 · Razorpay & Receipt',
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
                  onClick={() => handleSelectScreen(item.id)}
                  className={`h-10 rounded-full px-3.5 sm:px-4 flex items-center gap-2 text-xs font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#0B0D10] shadow-md font-semibold'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#0B0D10] text-white' : 'bg-white/10 text-white/80'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}

            <div className="w-px h-5 bg-white/15 mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={handleReplayIntro}
              aria-label="Replay intro walkthrough"
              title="Replay intro walkthrough"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Action Strip Below Dark Container */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Lock className="w-3.5 h-3.5 text-[#146C4E]" />
          <span>Non-custodial milestone hold</span>
          <span aria-hidden="true">·</span>
          <span>Advisory AI evaluation</span>
          <span aria-hidden="true">·</span>
          <span>Human-only payment release</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleOpenLiveTest}
            className="text-xs font-semibold text-[#0B0D10] hover:text-[#146C4E] transition-colors cursor-pointer"
          >
            Open Live Jury Sandbox &rarr;
          </button>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <button
            type="button"
            onClick={onGetStarted}
            className="text-xs font-semibold text-[#146C4E] hover:underline cursor-pointer"
          >
            Create Escrow Contract &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

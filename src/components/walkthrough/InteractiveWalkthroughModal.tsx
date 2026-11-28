import React, { useState, useEffect } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { User } from '../../types/domain.ts';

export interface WalkthroughStep {
  stepNumber: number;
  title: string;
  role: 'CLIENT' | 'DEVELOPER';
  summary: string;
  targetRoute: string;
  badge: string;
  previewType: 'PROFILE' | 'SCOPE' | 'VAULT' | 'AUDIT' | 'RELEASE';
}

export const CLIENT_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    stepNumber: 1,
    title: 'Define Scope & Generate Milestones',
    role: 'CLIENT',
    summary: 'Paste your project idea to auto-generate verifiable milestones and INR budget caps.',
    targetRoute: '/marketplace',
    badge: 'STEP 01 · CLIENT STUDIO',
    previewType: 'SCOPE',
  },
  {
    stepNumber: 2,
    title: 'Match AI-Recommended Engineer',
    role: 'CLIENT',
    summary: 'Select the top skill-matched developer and lock your immutable milestone contract.',
    targetRoute: '/marketplace',
    badge: 'STEP 02 · ENGINEER MATCH',
    previewType: 'PROFILE',
  },
  {
    stepNumber: 3,
    title: 'Freeze Non-Custodial INR Vault Hold',
    role: 'CLIENT',
    summary: 'Lock milestone funds via UPI QR and 12-digit Hold UTR before coding begins.',
    targetRoute: '/reviews',
    badge: 'STEP 03 · ESCROW VAULT',
    previewType: 'VAULT',
  },
  {
    stepNumber: 4,
    title: 'Verify Tri-Agent Audit & Release Payout',
    role: 'CLIENT',
    summary: 'Approve 3/3 passed AST code proof to release instant UPI payout and unlock repo.',
    targetRoute: '/reviews',
    badge: 'STEP 04 · SETTLEMENT GATE',
    previewType: 'RELEASE',
  },
];

export const DEVELOPER_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    stepNumber: 1,
    title: 'Complete Profile Photo, Skills & UPI',
    role: 'DEVELOPER',
    summary: 'Upload your photo, skills, and UPI ID so clients can match and pay you.',
    targetRoute: '/profile',
    badge: 'STEP 01 · ENGINEER PROFILE',
    previewType: 'PROFILE',
  },
  {
    stepNumber: 2,
    title: 'Inspect Assigned Contract & Frozen Vault',
    role: 'DEVELOPER',
    summary: 'Confirm client funds are locked in the Veridex Vault before writing code.',
    targetRoute: '/dashboard',
    badge: 'STEP 02 · CONTRACT LOCK',
    previewType: 'VAULT',
  },
  {
    stepNumber: 3,
    title: 'Submit GitHub PR & Commit SHA Proof',
    role: 'DEVELOPER',
    summary: 'Push your repository URL, merged PR, and commit SHA for Tri-Agent AST inspection.',
    targetRoute: '/reviews',
    badge: 'STEP 03 · CODE PROOF',
    previewType: 'AUDIT',
  },
  {
    stepNumber: 4,
    title: 'Receive Instant UPI Payout & Passport',
    role: 'DEVELOPER',
    summary: 'Once 3/3 gates pass and client approves, funds settle with a SHA-256 Passport.',
    targetRoute: '/trust',
    badge: 'STEP 04 · INSTANT PAYOUT',
    previewType: 'RELEASE',
  },
];

interface InteractiveWalkthroughModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

export function InteractiveWalkthroughModal({
  isOpen,
  onClose,
  currentUser,
}: InteractiveWalkthroughModalProps) {
  const navigate = useNavigate();
  const isDeveloper = currentUser?.role === 'DEVELOPER';
  const roleSteps = isDeveloper ? DEVELOPER_WALKTHROUGH_STEPS : CLIENT_WALKTHROUGH_STEPS;

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);

  // Reset to step 0 when opened or role changes
  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
      setProgressPct(0);
    }
  }, [isOpen, isDeveloper]);

  // Smooth auto-advance timer (4.5s per step)
  useEffect(() => {
    if (!isOpen || isPaused) return;
    const intervalMs = 45;
    const stepDurationMs = 4500;
    const increment = (intervalMs / stepDurationMs) * 100;

    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev + increment >= 100) {
          setCurrentStepIndex((idx) => (idx + 1) % roleSteps.length);
          return 0;
        }
        return prev + increment;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isOpen, isPaused, roleSteps.length]);

  if (!isOpen) return null;

  const currentStep = roleSteps[currentStepIndex] ?? roleSteps[0];

  const handleSelectStep = (idx: number) => {
    setCurrentStepIndex(idx);
    setProgressPct(0);
  };

  const handleJumpToScreen = () => {
    navigate(currentStep.targetRoute);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/65 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Top Progress Bar */}
        <div className="w-full h-1.5 bg-[#F1F5F9] overflow-hidden">
          <div
            className="h-full bg-[#059669] transition-all duration-75"
            style={{
              width: `${((currentStepIndex + progressPct / 100) / roleSteps.length) * 100}%`,
            }}
          />
        </div>

        {/* Header with Role Badge & Clickable Step Pills 1..4 */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                isDeveloper
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {isDeveloper ? 'DEVELOPER 4-STEP TOUR' : 'CLIENT 4-STEP TOUR'}
            </span>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-mono text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              {isPaused ? '▶ Auto' : '⏸ Pause'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {roleSteps.map((st, idx) => {
              const isActive = idx === currentStepIndex;
              return (
                <button
                  key={st.stepNumber}
                  type="button"
                  onClick={() => handleSelectStep(idx)}
                  className={`w-8 h-8 rounded-full font-mono text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs scale-105'
                      : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {st.stepNumber}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close walkthrough"
              className="ml-1 w-8 h-8 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#475569] flex items-center justify-center text-xs font-bold border border-[#E2E8F0] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Animated Visual Preview Canvas (Zero Essay Text Walls) */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          <div className="rounded-2xl bg-[#0F172A] text-white p-5 sm:p-6 border border-white/10 shadow-inner relative overflow-hidden min-h-[210px] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[#34D399] font-mono text-[10px] font-semibold tracking-wider">
                {currentStep.badge}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {currentStep.targetRoute}
              </span>
            </div>

            {/* Visual Stage Art per step */}
            {currentStep.previewType === 'SCOPE' && (
              <div className="my-4 grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] font-mono text-slate-400">M1 · UI &amp; Auth</div>
                  <div className="text-sm font-mono font-bold text-white mt-1">₹2,500</div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] font-mono text-slate-400">M2 · API &amp; DB</div>
                  <div className="text-sm font-mono font-bold text-white mt-1">₹3,500</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30">
                  <div className="text-[10px] font-mono text-emerald-300">M3 · CI &amp; Security</div>
                  <div className="text-sm font-mono font-bold text-emerald-300 mt-1">₹2,500</div>
                </div>
              </div>
            )}

            {currentStep.previewType === 'PROFILE' && (
              <div className="my-4 p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-sm font-bold text-emerald-300 shrink-0">
                    ⭐
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {isDeveloper ? 'Verified Engineer Profile & UPI' : '⭐ AI Recommended for Your Scope'}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-300 truncate">
                      React · TypeScript · FastAPI · 99.4% Pass
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-mono text-[10px] font-bold shrink-0">
                  MATCHED
                </span>
              </div>
            )}

            {currentStep.previewType === 'VAULT' && (
              <div className="my-4 p-3.5 rounded-xl bg-white/5 border border-emerald-400/30 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">
                    NON-CUSTODIAL INR ESCROW VAULT
                  </div>
                  <div className="text-sm font-mono font-bold text-white">
                    yusuff.a968-1@okhdfcbank
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono text-xs font-bold">
                  🔒 UTR FROZEN
                </span>
              </div>
            )}

            {currentStep.previewType === 'AUDIT' && (
              <div className="my-4 grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-center">
                  <div className="text-xs font-bold text-emerald-300">✓ AST Code</div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">0 Stubs</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-center">
                  <div className="text-xs font-bold text-emerald-300">✓ CI Suite</div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">64/64 Pass</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-center">
                  <div className="text-xs font-bold text-emerald-300">✓ Security</div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">0 CVEs</div>
                </div>
              </div>
            )}

            {currentStep.previewType === 'RELEASE' && (
              <div className="my-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-300">
                    ✓ 3/3 Gates Verified · Instant UPI Payout
                  </div>
                  <div className="text-[11px] font-mono text-slate-300 mt-0.5">
                    Source Repo Unlocked + 45-Day Warranty Active
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white text-slate-950 font-mono text-xs font-bold shrink-0">
                  SETTLED
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-white/10">
              <span>Step {currentStep.stepNumber} of 4</span>
              <span className="text-emerald-400">SHA-256 Audit Anchored</span>
            </div>
          </div>

          {/* 1-Line Title + 1 Short Sentence (Max 14 Words) */}
          <div className="text-center space-y-1.5 px-2">
            <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight">
              {currentStep.stepNumber}. {currentStep.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#475569]">
              {currentStep.summary}
            </p>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="px-4 sm:px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              disabled={currentStepIndex === 0}
              onClick={() => handleSelectStep(Math.max(0, currentStepIndex - 1))}
              className="px-3.5 py-2 min-h-[42px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              &larr; Prev
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep((currentStepIndex + 1) % roleSteps.length)}
              className="px-3.5 py-2 min-h-[42px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold cursor-pointer"
            >
              Next &rarr;
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToScreen}
            className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-sm transition text-center cursor-pointer"
          >
            Jump to This Screen &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

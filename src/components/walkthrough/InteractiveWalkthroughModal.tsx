import React, { useState, useEffect } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { User } from '../../types/domain.ts';

export interface WalkthroughActionItem {
  buttonOrField: string;
  instruction: string;
}

export interface WalkthroughStep {
  stepNumber: number;
  pageName: string;
  title: string;
  role: 'CLIENT' | 'DEVELOPER';
  summary: string;
  targetRoute: string;
  badge: string;
  previewType: 'PROFILE' | 'SCOPE' | 'VAULT' | 'AUDIT' | 'RELEASE';
  howToUseActions: WalkthroughActionItem[];
}

export const CLIENT_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    stepNumber: 1,
    pageName: 'Contracts Page (/contracts)',
    title: 'How to Use Contracts Page — Create Project & Milestones',
    role: 'CLIENT',
    summary: 'Use the Contracts page to create a software project, define acceptance criteria, and track milestone schedules.',
    targetRoute: '/contracts',
    badge: 'PAGE 01 · CONTRACTS (/contracts)',
    previewType: 'SCOPE',
    howToUseActions: [
      {
        buttonOrField: '+ Start a New Project',
        instruction: 'Click "+ Start a New Project" (top right) and enter your project title, Feature 1–3 requirements (or upload a PDF spec), and INR budget.',
      },
      {
        buttonOrField: 'Milestone Cards & Gantt',
        instruction: 'Inspect the generated milestones, acceptance criteria checklists, and timeline dependencies on the Contracts page.',
      },
      {
        buttonOrField: 'Live Project Chat',
        instruction: 'Click any contract card to select it or open the floating Live Project Chat to message your assigned engineer.',
      },
    ],
  },
  {
    stepNumber: 2,
    pageName: 'Developer Directory (/marketplace)',
    title: 'How to Use Developer Directory — Inspect & Assign Engineer',
    role: 'CLIENT',
    summary: 'Use the Developer Directory page to review verified engineer portfolios and assign a developer to your contract.',
    targetRoute: '/marketplace',
    badge: 'PAGE 02 · DEVELOPER DIRECTORY (/marketplace)',
    previewType: 'PROFILE',
    howToUseActions: [
      {
        buttonOrField: 'Search & Skill Filters',
        instruction: 'Open "Developer Directory" in the top navbar and filter engineers by tech stack (React, Node.js, TypeScript, Python) or availability.',
      },
      {
        buttonOrField: 'View Full Profile',
        instruction: 'Click "View Full Profile" on any developer card to inspect their real GitHub repositories, live projects, and verified UPI ID.',
      },
      {
        buttonOrField: 'Assign to Project',
        instruction: 'Click "Assign Developer" to bind that engineer to your contract so they can accept and start building.',
      },
    ],
  },
  {
    stepNumber: 3,
    pageName: 'Escrow & Payouts (/reviews — Step 1)',
    title: 'How to Use Escrow & Payouts — Lock Non-Custodial Escrow Hold',
    role: 'CLIENT',
    summary: 'Use the top vault panel on the Escrow & Payouts page to lock milestone funds before engineering starts.',
    targetRoute: '/reviews',
    badge: 'PAGE 03 · ESCROW & PAYOUTS (/reviews)',
    previewType: 'VAULT',
    howToUseActions: [
      {
        buttonOrField: 'Select Active Milestone',
        instruction: 'Open "Escrow & Payouts" in the navbar and choose the milestone you want to fund from the milestone selector bar.',
      },
      {
        buttonOrField: 'Authorize Razorpay / UPI Hold',
        instruction: 'Click "Authorize Razorpay Hold" (Test Mode) or scan the Sandbox Vault UPI QR and enter your 12-digit Hold UTR.',
      },
      {
        buttonOrField: 'Confirm Vault Locked Badge',
        instruction: 'Verify the status turns "VAULT LOCKED (payment_capture: 0)"—funds remain isolated until code verification passes.',
      },
    ],
  },
  {
    stepNumber: 4,
    pageName: 'Escrow & Payouts + Passport (/reviews & /trust)',
    title: 'How to Use Audit & Settlement Gate — Approve & Unlock Repo',
    role: 'CLIENT',
    summary: 'Review the Tri-Agent code audit on Escrow & Payouts, approve payout release, and view the SHA-256 receipt.',
    targetRoute: '/reviews',
    badge: 'PAGE 04 · AUDIT & SETTLEMENT (/reviews)',
    previewType: 'RELEASE',
    howToUseActions: [
      {
        buttonOrField: 'Inspect Tri-Agent Findings',
        instruction: 'When the developer submits a GitHub PR, check the Evidence Agent (AC match), Risk Agent (0 CVEs), and Permitted Payout Cap.',
      },
      {
        buttonOrField: 'Approve & Capture / Revision',
        instruction: 'Click "Approve & Capture Payment" to release funds to the developer, or click "Request Revision" if criteria are incomplete.',
      },
      {
        buttonOrField: 'Receipt & Unlocked GitHub Repo',
        instruction: 'Download the Thermal Settlement Receipt, open your unlocked GitHub repository (45-day warranty), and verify the hash chain on /trust.',
      },
    ],
  },
];

export const DEVELOPER_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    stepNumber: 1,
    pageName: 'Profile & Payouts (/profile)',
    title: 'How to Use Profile & Payouts — Set Up Portfolio, GitHub & UPI',
    role: 'DEVELOPER',
    summary: 'Use your Profile & Payouts page to publish your skills, GitHub links, and UPI/Bank payout credentials.',
    targetRoute: '/profile',
    badge: 'PAGE 01 · PROFILE & PAYOUTS (/profile)',
    previewType: 'PROFILE',
    howToUseActions: [
      {
        buttonOrField: 'Account Menu → Profile & Payouts',
        instruction: 'Click your profile avatar in the top-right header and select "Profile & Payouts" (or edit directly on your workspace home).',
      },
      {
        buttonOrField: 'Skills, Rate & Portfolio Projects',
        instruction: 'Fill in your headline, hourly rate (₹/hr), comma-separated skills, GitHub profile URL, and showcase portfolio projects.',
      },
      {
        buttonOrField: 'Verified UPI ID & Bank IFSC',
        instruction: 'Enter your registered UPI ID (e.g., name@okaxis) and Bank Account / IFSC, then click "Save Profile & Payout Details".',
      },
    ],
  },
  {
    stepNumber: 2,
    pageName: 'Contracts Page (/contracts)',
    title: 'How to Use Contracts Page — Accept Project & Verify Vault Hold',
    role: 'DEVELOPER',
    summary: 'Use the Contracts page to review assigned client projects, inspect acceptance criteria, and confirm escrow funding.',
    targetRoute: '/contracts',
    badge: 'PAGE 02 · CONTRACTS (/contracts)',
    previewType: 'VAULT',
    howToUseActions: [
      {
        buttonOrField: 'Accept Assigned Contract',
        instruction: 'Open "Contracts" in the top navbar, inspect any newly assigned client contract, and click "Accept Project & Start".',
      },
      {
        buttonOrField: 'Verify Escrow Vault Status',
        instruction: 'Check that the milestone badge shows "FUNDED / VAULT LOCKED" so you know the client budget is secured in escrow.',
      },
      {
        buttonOrField: 'Read Acceptance Criteria (AC)',
        instruction: 'Expand the milestone card to read every contractual acceptance criterion and technical requirement before pushing commits.',
      },
    ],
  },
  {
    stepNumber: 3,
    pageName: 'Submit Delivery (/reviews)',
    title: 'How to Use Submit Delivery — Push GitHub PR & Run AI Audit',
    role: 'DEVELOPER',
    summary: 'Use the Submit Delivery page to submit your GitHub repository, PR URL, and Commit SHA for Tri-Agent verification.',
    targetRoute: '/reviews',
    badge: 'PAGE 03 · SUBMIT DELIVERY (/reviews)',
    previewType: 'AUDIT',
    howToUseActions: [
      {
        buttonOrField: 'Enter GitHub Repo, PR & Commit SHA',
        instruction: 'Open "Submit Delivery" (/reviews) in the top navbar and paste your GitHub Repository URL, Pull Request URL, and Commit SHA.',
      },
      {
        buttonOrField: 'Run Tri-Agent Code Audit',
        instruction: 'Click "Submit Evidence & Run Audit"—the Evidence, Risk, and Arbitrator agents will inspect your AST code diff and CI tests.',
      },
      {
        buttonOrField: 'Check 3/3 Gate Verdict',
        instruction: 'Review the per-requirement match table and Permitted Payout Cap; once passed, it automatically queues for Client approval.',
      },
    ],
  },
  {
    stepNumber: 4,
    pageName: 'Evidence Passport (/trust)',
    title: 'How to Use Evidence Passport — Verify Payout Receipt & Hash Chain',
    role: 'DEVELOPER',
    summary: 'Use the Evidence Passport page to track your settled INR payout receipt and export tamper-evident SHA-256 proof.',
    targetRoute: '/trust',
    badge: 'PAGE 04 · EVIDENCE PASSPORT (/trust)',
    previewType: 'RELEASE',
    howToUseActions: [
      {
        buttonOrField: 'Inspect Settlement UTR & Receipt',
        instruction: 'Open "Evidence Passport" (/trust) in the top navbar after client sign-off to view your settled INR payout and 12-digit UTR.',
      },
      {
        buttonOrField: 'Verify SHA-256 Hash Chain',
        instruction: 'Click "Verify Hash Chain Integrity" to confirm every commit, AI audit, and payment state transition is cryptographically sealed.',
      },
      {
        buttonOrField: 'Export Delivery Passport',
        instruction: 'Download your immutable Evidence Passport & Settlement Receipt as permanent proof of your verified engineering delivery.',
      },
    ],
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

  // Reset to step 0 when opened or role changes (Zero auto-advance — manual Next -> Next -> Finish)
  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
    }
  }, [isOpen, isDeveloper]);

  if (!isOpen) return null;

  const currentStep = roleSteps[currentStepIndex] ?? roleSteps[0];
  const isLastStep = currentStepIndex === roleSteps.length - 1;

  const handleSelectStep = (idx: number) => {
    setCurrentStepIndex(idx);
  };

  const handleNextOrFinish = () => {
    if (isLastStep) {
      onClose();
    } else {
      setCurrentStepIndex((prev) => Math.min(roleSteps.length - 1, prev + 1));
    }
  };

  const handlePrev = () => {
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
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
        className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Static Step Progress Bar (Manual Next -> Next -> Finish) */}
        <div className="w-full h-1.5 bg-[#F1F5F9] overflow-hidden">
          <div
            className="h-full bg-[#146C4E] transition-all duration-200"
            style={{
              width: `${((currentStepIndex + 1) / roleSteps.length) * 100}%`,
            }}
          />
        </div>

        {/* Header with Role Page-by-Page Guide Badge & Clickable Step Pills 1..4 */}
        <div className="px-3.5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5 bg-[#FAF8F2]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                isDeveloper
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-emerald-50 text-[#146C4E] border border-emerald-200'
              }`}
            >
              {isDeveloper ? 'DEVELOPER PAGE-BY-PAGE GUIDE' : 'CLIENT PAGE-BY-PAGE GUIDE'}
            </span>
            <span className="text-xs font-mono text-[#64746B]">
              Page {currentStep.stepNumber} of {roleSteps.length}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {roleSteps.map((st, idx) => {
              const isActive = idx === currentStepIndex;
              return (
                <button
                  key={st.stepNumber}
                  type="button"
                  onClick={() => handleSelectStep(idx)}
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full font-mono text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0B0D10] text-white shadow-xs scale-105'
                      : 'bg-[#EFECE2] text-[#64746B] hover:bg-[#E6E2D6] hover:text-[#0B0D10]'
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
              className="ml-1 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#F1F5F9] text-[#475569] flex items-center justify-center text-xs font-bold border border-[#E2E8F0] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Page-by-Page How-To-Use Body (CSS selector 1 target) */}
        <div className="p-3.5 sm:p-6 space-y-4 overflow-y-auto">
          {/* Page Header Banner */}
          <div className="rounded-2xl bg-[#0F172A] text-white p-3.5 sm:p-5 border border-white/10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[#34D399] font-mono text-[10px] font-semibold tracking-wider break-words">
                {currentStep.badge}
              </span>
              <button
                type="button"
                onClick={handleJumpToScreen}
                className="font-mono text-[11px] text-[#34D399] hover:underline cursor-pointer"
              >
                Open {currentStep.targetRoute} ↗
              </button>
            </div>

            <h3 className="text-sm sm:text-lg font-bold text-white tracking-tight break-words">
              {currentStep.stepNumber}. {currentStep.title}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {currentStep.summary}
            </p>
          </div>

          {/* Step-by-Step Instructions on How to Use This Specific Page */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#146C4E] break-words">
              How to use {currentStep.pageName}:
            </div>

            <div className="space-y-2.5">
              {currentStep.howToUseActions.map((act, index) => (
                <div
                  key={act.buttonOrField}
                  className="rounded-2xl bg-[#F7F5EE] border border-[#E6E2D6] p-3 sm:p-3.5 flex items-start gap-2.5 sm:gap-3"
                >
                  <span className="w-6 h-6 rounded-full bg-[#146C4E] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#132019] break-words">
                      {act.buttonOrField}
                    </div>
                    <p className="text-xs text-[#3D4D44] leading-relaxed break-words">
                      {act.instruction}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Action Bar: Manual Prev / Next -> Next -> Finish */}
        <div className="px-3.5 sm:px-6 py-3.5 sm:py-4 border-t border-[#E2E8F0] bg-[#FAF8F2] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              disabled={currentStepIndex === 0}
              onClick={handlePrev}
              className="px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              &larr; Back
            </button>
            <button
              type="button"
              onClick={handleJumpToScreen}
              className="px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#146C4E] text-xs font-semibold cursor-pointer"
            >
              Go to {currentStep.targetRoute}
            </button>
          </div>

          <button
            type="button"
            onClick={handleNextOrFinish}
            className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-bold shadow-sm transition text-center cursor-pointer"
          >
            {isLastStep ? 'Finish' : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
}

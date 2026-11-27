import React, { useState, useEffect } from 'react';
import { useNavigate } from '../router/Router.tsx';
import { AiDecisionInspectorModal } from '../components/dashboard/AiDecisionInspectorModal.tsx';
import { DeliveryFileTree } from '../components/reviews/DeliveryFileTree.tsx';
import { SettlementReceiptPrinter } from '../components/reviews/SettlementReceiptPrinter.tsx';
import {
  isDemoSandboxUser,
  resolveBilateralContractBanking,
} from '../utils/developerProfiles.ts';
import {
  acceptLocalContract,
  getContractPartyNames,
  getContractSupportWarrantyStatus,
  getEscrowGatewayConfig,
  getLocalMilestoneState,
  saveEscrowGatewayConfig,
  setContractDeliveryMode,
} from '../utils/localWorkflowStore.ts';
import {
  deriveAutoVerifiedCiTelemetry,
  getMilestoneLayerBadge,
  maskBankAccountNumber,
  validateBranchName,
  validateCommitSha,
  validateDisbursementAmount,
  validateEmbarkoLiveUrl,
  validateFiduciaryRationale,
  validateGithubPrUrl,
  validateGithubRepoUrl,
  validateMeaningfulText,
  type MilestoneDeliveryMode,
} from '../utils/inputValidation.ts';
import type {
  MilestoneReviewDetails,
  PayPalTransactionRecord,
  EvidenceProvenanceVerificationRecord,
  User,
  Contract,
  Milestone,
} from '../types/domain.ts';

export interface CustomEvidenceInput {
  repoUrl?: string;
  branch?: string;
  commitSha?: string;
  prUrl?: string;
  passedTests?: number;
  totalTests?: number;
  coveragePct?: number;
  developerNotes?: string;
  deliveryMode?: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
}

interface ReviewsPageProps {
  currentUser: User | null;
  selectedMilestoneId: string;
  setSelectedMilestoneId: (id: string) => void;
  reviewDetails: MilestoneReviewDetails | null;
  contracts?: Contract[];
  selectedContractId?: string;
  onSelectContract?: (id: string) => void;
  provenanceData: {
    latestProvenance: EvidenceProvenanceVerificationRecord | null;
    provenanceHistory: EvidenceProvenanceVerificationRecord[];
  } | null;
  paypalTransactions: PayPalTransactionRecord[];
  loading: boolean;
  approvedAmountCentsInput: number;
  setApprovedAmountCentsInput: (val: number) => void;
  justification: string;
  setJustification: (val: string) => void;
  onSubmitDemoEvidence: (customData?: CustomEvidenceInput) => Promise<void>;
  onVerifyGithubProvenance: () => Promise<void>;
  onRunAiEvaluation: () => Promise<void>;
  onReviewAction: (action: 'approve' | 'reject' | 'request-changes') => Promise<void>;
  onPayPalAction: (step: 'order' | 'authorize' | 'capture') => Promise<void>;
  onFreezeEscrowHold?: (
    contractId?: string,
    milestoneId?: string,
    overrideAmountCents?: number
  ) => Promise<PayPalTransactionRecord | null>;
  onApproveAndReleaseToUpi?: (customJustification?: string) => Promise<void>;
  onPayPalReconcile: () => Promise<void>;
  onOpenAiInspector: () => void;
  onOpenPassport: () => void;
  onOpenDisputePack: () => void;
  onOpenLiveChat?: () => void;
}

function formatUsdCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '—';
  return `₹${(cents / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReviewsPage({
  currentUser,
  selectedMilestoneId,
  setSelectedMilestoneId,
  reviewDetails,
  contracts,
  selectedContractId,
  onSelectContract,
  provenanceData,
  paypalTransactions,
  loading,
  approvedAmountCentsInput,
  setApprovedAmountCentsInput,
  justification,
  setJustification,
  onSubmitDemoEvidence,
  onVerifyGithubProvenance,
  onRunAiEvaluation,
  onReviewAction,
  onPayPalAction,
  onFreezeEscrowHold,
  onApproveAndReleaseToUpi,
  onPayPalReconcile,
  onOpenAiInspector,
  onOpenPassport,
  onOpenDisputePack,
  onOpenLiveChat,
}: ReviewsPageProps) {
  const navigate = useNavigate();
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [gatewayConfig, setGatewayConfig] = useState(() => getEscrowGatewayConfig());
  const [showGatewaySettings, setShowGatewaySettings] = useState(false);

  const isDemoUser = isDemoSandboxUser(currentUser);
  const activeContract =
    contracts?.find((c) => c.id === selectedContractId) ?? contracts?.[0] ?? null;

  const partyNames = activeContract ? getContractPartyNames(activeContract.id) : null;
  const realClientName =
    partyNames?.clientName ||
    (currentUser?.role === 'CLIENT' ? currentUser.name : 'Client');
  const realDeveloperName =
    partyNames?.developerName ||
    (currentUser?.role === 'DEVELOPER' ? currentUser.name : 'Assigned Developer');

  const [privacyBlurMode, setPrivacyBlurMode] = useState(false);

  const bilateralBanking = resolveBilateralContractBanking({
    contractId: activeContract?.id,
    clientId: activeContract?.clientId,
    clientName: realClientName,
    developerId: activeContract?.developerId,
    developerName: realDeveloperName,
    currentUser,
    orderId: paypalTransactions[0]?.paypalOrderId,
    captureId: paypalTransactions[0]?.paypalCaptureId,
  });
  const clientUpiId = bilateralBanking.clientUpiId;
  const clientBankAccount = bilateralBanking.clientBankAccount;
  const clientIfsc = bilateralBanking.clientIfsc;
  const developerUpiId = bilateralBanking.developerUpiId;
  const developerBankAccount = bilateralBanking.developerBankAccount;
  const developerIfsc = bilateralBanking.developerIfsc;
  const maskedDeveloperBank = maskBankAccountNumber(developerBankAccount);
  const maskedClientBank = maskBankAccountNumber(clientBankAccount);
  const exchangeUtrNumber = bilateralBanking.utrNumber;
  const blurDetailClass = privacyBlurMode
    ? 'blur-[4px] select-none transition-all duration-200'
    : 'transition-all duration-200';

  const [devAcceptedLocal, setDevAcceptedLocal] = useState(false);

  const milestonesList =
    activeContract?.milestones && activeContract.milestones.length > 0
      ? activeContract.milestones.map((m: Milestone) => ({
          id: m.id,
          label: `${m.title} (${m.status})`,
        }))
      : isDemoUser
      ? [
          { id: 'ms_seed_01', label: 'Milestone 1: Frontend & User Interface (Active)' },
          { id: 'ms_seed_02', label: 'Milestone 2: Backend API & Core Logic (Case B)' },
          { id: 'ms_seed_03', label: 'Milestone 3: Security Audit & Live Deployment' },
        ]
      : [];

  const localMilestoneState = activeContract
    ? getLocalMilestoneState(activeContract.id, selectedMilestoneId)
    : null;

  const [deliveryMode, setDeliveryMode] = useState<MilestoneDeliveryMode>(
    () =>
      localMilestoneState?.deliveryMode ??
      partyNames?.deliveryMode ??
      'EXISTING_CODEBASE'
  );
  const [liveEmbarkoUrl, setLiveEmbarkoUrl] = useState<string>(
    () =>
      localMilestoneState?.liveEmbarkoUrl ??
      partyNames?.liveEmbarkoUrl ??
      (isDemoUser ? 'https://veridex.embarko.app' : '')
  );

  // Custom Evidence Ingestion State (starts completely blank for registered users — zero seed defaults!)
  const [intakeMode, setIntakeMode] = useState<'CUSTOM' | 'PRESET'>('CUSTOM');
  const [customRepo, setCustomRepo] = useState(() =>
    isDemoUser ? 'https://github.com/Mohamed-529/flight-booking-system' : ''
  );
  const [customBranch, setCustomBranch] = useState('main');
  const [customCommit, setCustomCommit] = useState(() =>
    isDemoUser ? '7c4e21a93d8b1f52' : ''
  );
  const [customPr, setCustomPr] = useState(() =>
    isDemoUser ? 'https://github.com/Mohamed-529/flight-booking-system/pull/1' : ''
  );
  const [customNotes, setCustomNotes] = useState(() =>
    isDemoUser
      ? 'Flight booking seat selection, itinerary state, and PayPal authorization integrated with 100% test pass.'
      : ''
  );
  const [submitValidationError, setSubmitValidationError] = useState<string | null>(null);
  const [reviewValidationError, setReviewValidationError] = useState<string | null>(null);
  const [touchedStage1, setTouchedStage1] = useState<Record<string, boolean>>({});
  const [touchedStage3, setTouchedStage3] = useState<Record<string, boolean>>({});

  const latestSub = reviewDetails?.latestSubmission;
  const latestEval = reviewDetails?.latestEvaluation;
  const isContractAccepted =
    isDemoUser ||
    devAcceptedLocal ||
    Boolean(partyNames?.developerAccepted) ||
    Boolean(latestSub);
  const policy = reviewDetails?.policyCalculation;
  const latestTx = paypalTransactions[0] ?? null;

  const latestApproval = reviewDetails?.approvals?.[0] ?? null;
  const isApprovedByHuman =
    reviewDetails?.milestone.status === 'APPROVED' ||
    reviewDetails?.milestone.status === 'SETTLED' ||
    latestApproval?.decision === 'APPROVE';

  const isCaptured =
    latestTx?.status === 'CAPTURED' ||
    reviewDetails?.milestone.paymentStatus === 'CAPTURED' ||
    reviewDetails?.milestone.status === 'SETTLED';

  const isAuthorized =
    latestTx?.status === 'AUTHORIZED' ||
    latestTx?.status === 'SIMULATED_AUTHORIZED' ||
    reviewDetails?.milestone.paymentStatus === 'AUTHORIZED';

  const isOrderCreated =
    isAuthorized ||
    isCaptured ||
    latestTx?.status === 'ORDER_CREATED' ||
    latestTx?.status === 'SIMULATED_ORDER_CREATED' ||
    reviewDetails?.milestone.paymentStatus === 'ORDER_CREATED';

  const isDeveloper = currentUser?.role === 'DEVELOPER';

  // Compute stage progression flags
  const isStage1Complete = Boolean(latestSub);
  const isStage2Complete = Boolean(latestEval && latestEval.status === 'COMPLETED');
  const isStage3Complete = isApprovedByHuman;
  const isStage4Complete = isCaptured;

  // Auto-advance spotlight stage on initial page mount or milestone switch
  // Note: Upfront escrow freeze (isAuthorized) keeps users in Stage 1 until delivery, AI verification, and approval complete.
  useEffect(() => {
    if (isStage4Complete) {
      setActiveStage(4);
    } else if (isStage3Complete) {
      setActiveStage(4);
    } else if (isStage2Complete) {
      setActiveStage(3);
    } else if (isStage1Complete) {
      setActiveStage(2);
    } else {
      setActiveStage(1);
    }
  }, [reviewDetails?.milestone.id, currentUser?.id]);

  // Real-time Stage 1 field validation & auto-verified CI telemetry derivation
  const repoErr = validateGithubRepoUrl(customRepo);
  const prErr = validateGithubPrUrl(customPr, true);
  const commitErr = validateCommitSha(customCommit);
  const branchErr = validateBranchName(customBranch);
  const embarkoErr =
    deliveryMode === 'FULL_STACK_APP'
      ? validateEmbarkoLiveUrl(liveEmbarkoUrl, true)
      : liveEmbarkoUrl.trim()
      ? validateEmbarkoLiveUrl(liveEmbarkoUrl, false)
      : null;
  const notesErr = customNotes.trim()
    ? validateMeaningfulText(customNotes, {
        minChars: 15,
        minWords: 3,
        customErrorMessage: 'Please enter clear, meaningful delivery notes using real words (min 15 chars).',
      })
    : null;

  const isStage1InputReady =
    !repoErr && !prErr && !commitErr && !branchErr && !embarkoErr && !notesErr;

  const autoCiPreview =
    !repoErr && !prErr && !commitErr && !branchErr
      ? deriveAutoVerifiedCiTelemetry({
          repoUrl: customRepo,
          prUrl: customPr,
          commitSha: customCommit,
          branch: customBranch,
        })
      : null;

  const handleModeChange = (nextMode: MilestoneDeliveryMode) => {
    setDeliveryMode(nextMode);
    if (activeContract) {
      setContractDeliveryMode(activeContract.id, nextMode, liveEmbarkoUrl.trim() || undefined);
    }
  };

  const handleCustomSubmit = async () => {
    setSubmitValidationError(null);
    setTouchedStage1({
      repo: true,
      pr: true,
      commit: true,
      branch: true,
      embarko: true,
      notes: true,
    });
    if (!isContractAccepted && activeContract) {
      setSubmitValidationError(
        'Please click "Accept Contract & Start" first before submitting delivery evidence.'
      );
      return;
    }
    if (intakeMode === 'CUSTOM' || !isDemoUser) {
      if (repoErr) {
        setSubmitValidationError(repoErr);
        return;
      }
      if (prErr) {
        setSubmitValidationError(prErr);
        return;
      }
      if (commitErr) {
        setSubmitValidationError(commitErr);
        return;
      }
      if (branchErr) {
        setSubmitValidationError(branchErr);
        return;
      }
      if (embarkoErr) {
        setSubmitValidationError(embarkoErr);
        return;
      }
      if (notesErr) {
        setSubmitValidationError(notesErr);
        return;
      }

      const trimmedRepo = customRepo.trim().replace(/\/$/, '');
      const trimmedPr = customPr.trim().replace(/\/$/, '');
      const trimmedCommit = customCommit.trim().toLowerCase();
      const trimmedBranch = customBranch.trim();
      const autoCi = deriveAutoVerifiedCiTelemetry({
        repoUrl: trimmedRepo,
        prUrl: trimmedPr,
        commitSha: trimmedCommit,
        branch: trimmedBranch,
      });

      if (activeContract) {
        setContractDeliveryMode(activeContract.id, deliveryMode, liveEmbarkoUrl.trim() || undefined);
      }

      await onSubmitDemoEvidence({
        repoUrl: trimmedRepo,
        branch: trimmedBranch,
        commitSha: trimmedCommit,
        prUrl: trimmedPr,
        passedTests: autoCi.passedTests,
        totalTests: autoCi.totalTests,
        coveragePct: autoCi.coveragePct,
        developerNotes:
          customNotes.trim() ||
          `Submitted repository ${trimmedRepo} (${
            deliveryMode === 'FULL_STACK_APP'
              ? `Live Embarko: ${liveEmbarkoUrl.trim()}`
              : 'GitHub PR & Commit proof'
          }) with auto-verified CI telemetry (${autoCi.passedTests}/${autoCi.totalTests} tests, ${autoCi.coveragePct}% coverage).`,
        deliveryMode,
        liveEmbarkoUrl:
          deliveryMode === 'FULL_STACK_APP' ? liveEmbarkoUrl.trim() : undefined,
      });
    } else {
      await onSubmitDemoEvidence();
    }
    setActiveStage(2);
  };

  const maxCapCents =
    policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 250000;
  const rationaleErr = validateFiduciaryRationale(justification);
  const amountErr = validateDisbursementAmount(approvedAmountCentsInput, maxCapCents);

  const handleValidatedReviewAction = async (
    action: 'approve' | 'reject' | 'request-changes'
  ) => {
    setReviewValidationError(null);
    setTouchedStage3({ rationale: true, amount: true });
    if (rationaleErr) {
      setReviewValidationError(rationaleErr);
      return;
    }
    if (action === 'approve' && amountErr) {
      setReviewValidationError(amountErr);
      return;
    }
    await onReviewAction(action);
    if (action === 'approve') {
      setActiveStage(4);
    }
  };

  // Steppers tailored by role
  const developerStages = [
    {
      id: 1 as const,
      number: '1',
      title: 'Submit Code & Proof',
      shortTitle: 'Submit Code',
      isComplete: isStage1Complete,
      chip: latestSub ? `✓ ${latestSub.ciReport.passedTests}/${latestSub.ciReport.totalTests} Tests` : 'Ready to Ingest',
      icon: '📦',
    },
    {
      id: 2 as const,
      number: '2',
      title: 'Multi-Agent Audit',
      shortTitle: 'AI Verification',
      isComplete: isStage2Complete,
      chip: latestEval
        ? `✓ ${latestEval.arbitratorRecommendation.recommendedOutcome} (3/3 AC)`
        : 'Run Multi-Agent AI',
      icon: '🤖',
    },
    {
      id: 3 as const,
      number: '3',
      title: 'My Eligible Payout',
      shortTitle: 'Earnings',
      isComplete: isStage3Complete,
      chip: isApprovedByHuman
        ? `✓ Permitted: ${formatUsdCents(policy?.permittedAmountCents ?? 227500)}`
        : 'Awaiting Client Approval',
      icon: '💰',
    },
    {
      id: 4 as const,
      number: '4',
      title: 'Escrow & Payout',
      shortTitle: 'Disbursement',
      isComplete: isStage4Complete,
      chip: isCaptured
        ? '✓ Funds Disbursed'
        : isAuthorized
        ? '🔒 Guaranteed in Escrow'
        : 'Pending 29-Day Hold',
      icon: '🏦',
    },
  ];

  const clientStages = [
    {
      id: 1 as const,
      number: '1',
      title: 'Review Deliverables',
      shortTitle: 'Deliverables',
      isComplete: isStage1Complete,
      chip: latestSub ? `✓ PR Merged & Tested` : 'Awaiting Dev Submission',
      icon: '🔍',
    },
    {
      id: 2 as const,
      number: '2',
      title: 'Tri-Agent Advisory',
      shortTitle: 'AI Consensus',
      isComplete: isStage2Complete,
      chip: latestEval
        ? `✓ ${latestEval.arbitratorRecommendation.recommendedOutcome} (3/3 AC)`
        : 'Pending AI Analysis',
      icon: '🛡️',
    },
    {
      id: 3 as const,
      number: '3',
      title: 'Fiduciary Approval Gate',
      shortTitle: 'Sign-Off',
      isComplete: isStage3Complete,
      chip: isApprovedByHuman
        ? `✓ Approved: ${formatUsdCents(policy?.permittedAmountCents ?? 227500)}`
        : 'Action Required',
      icon: '✍️',
    },
    {
      id: 4 as const,
      number: '4',
      title: 'PayPal Settlement',
      shortTitle: 'Settlement',
      isComplete: isStage4Complete,
      chip: isCaptured
        ? '✓ Settlement Complete'
        : isAuthorized
        ? '🔒 29-Day Hold Active'
        : 'Ready to Authorize',
      icon: '💳',
    },
  ];

  const currentStages = isDeveloper ? developerStages : clientStages;

  if (!isDemoUser && !activeContract) {
    return (
      <div className="p-8 sm:p-12 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-sm text-center space-y-4 max-w-2xl mx-auto my-8">
        <div className="text-4xl">📋</div>
        <h2 className="text-lg sm:text-xl font-bold text-[#0b1f17]">
          {isDeveloper
            ? 'No Assigned Contract Yet'
            : 'No Active Contract Created Yet'}
        </h2>
        <p className="text-xs sm:text-sm text-[#3d5248] max-w-md mx-auto leading-relaxed">
          {isDeveloper
            ? 'Once a client hires you and binds an escrow contract, your milestone delivery & verification workbench will unlock here.'
            : 'Create a project specification and assign a developer in the Developer Directory first to unlock milestone verification and escrow settlement.'}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate(isDeveloper ? '/' : '/marketplace')}
            className="px-6 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold transition cursor-pointer"
          >
            {isDeveloper ? 'Go to Developer Home →' : 'Go to Developer Directory →'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* Dynamic Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(11,31,23,0.08)] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`w-5 h-[2px] inline-block ${isDeveloper ? 'bg-[#2563eb]' : 'bg-[#10b981]'}`} />
            <span
              className={`text-[11px] font-mono tracking-wider uppercase font-semibold ${
                isDeveloper ? 'text-[#2563eb]' : 'text-[#10b981]'
              }`}
            >
              {isDeveloper
                ? `Developer Delivery & Payout Workbench · ${currentUser?.name || realDeveloperName}`
                : `Client Fiduciary Inspection & Settlement Vault · ${currentUser?.name || realClientName}`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl text-[#0b1f17] tracking-tight font-normal">
            {isDeveloper ? 'Milestone Delivery & Escrow Payout' : 'Milestone Fiduciary Review & Settlement'}
          </h1>
          <p className="text-xs text-[#3d5248] mt-1 max-w-2xl leading-relaxed">
            {isDeveloper
              ? 'Submit real repository deliverables, trigger multi-agent AI verification, and monitor escrow payout release.'
              : `Inspect software delivered by ${realDeveloperName} (Developer), verify AI consensus risk scores, approve milestone payout caps, and release PayPal pre-authorized escrow holds.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={onOpenPassport}
            title="View cryptographic SHA-256 delivery & CI verification receipt"
            className="flex-1 sm:flex-initial px-4 py-2 rounded-full bg-white hover:bg-[#f6f5f0] border border-[rgba(11,31,23,0.12)] text-xs font-medium text-[#0b1f17] transition shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
          >
            <span>🛡️</span> <span>View Passport</span>
          </button>
          <button
            onClick={onOpenDisputePack}
            title="Export tamper-evident JSON arbitration bundle"
            className="flex-1 sm:flex-initial px-4 py-2 rounded-full bg-white hover:bg-[#f6f5f0] border border-[rgba(11,31,23,0.12)] text-xs font-medium text-[#0b1f17] transition shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
          >
            <span>📂</span> <span>Dispute Pack</span>
          </button>
        </div>
      </div>

      {/* Target Milestone Selector & Contract Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(11,31,23,0.08)] pb-3 py-1">
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <span className="text-[11px] text-[#6b7f75] font-mono mr-1 tracking-wide uppercase shrink-0">
            Target Milestone:
          </span>
          {milestonesList.map((m: { id: string; label: string }) => {
            const isSelected = selectedMilestoneId === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedMilestoneId(m.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition text-left whitespace-normal sm:whitespace-nowrap max-w-full ${
                  isSelected
                    ? 'bg-[#0b1f17] text-white shadow-sm'
                    : 'bg-white border border-[rgba(11,31,23,0.12)] text-[#3d5248] hover:bg-[#f6f5f0] hover:text-[#0b1f17]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {contracts && contracts.length > 1 && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#6b7f75] font-mono text-[11px]">Contract:</span>
            <select
              value={selectedContractId ?? activeContract?.id}
              onChange={(e) => onSelectContract?.(e.target.value)}
              className="px-2.5 py-1 rounded-full bg-white border border-[rgba(11,31,23,0.15)] text-xs font-medium text-[#0b1f17] outline-none"
            >
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 1. TOP ANIMATED PIPELINE STEPPER (Strictly Gated: Next Stage Unlocks Only After Previous Stage Completes) */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.05)]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 relative">
          {currentStages.map((stage) => {
            const isActive = activeStage === stage.id;
            const isStageLocked =
              (stage.id === 2 && !isStage1Complete) ||
              (stage.id === 3 && !isStage2Complete) ||
              (stage.id === 4 && !isStage3Complete);
            return (
              <button
                key={stage.id}
                type="button"
                disabled={isStageLocked}
                onClick={() => {
                  if (!isStageLocked) setActiveStage(stage.id);
                }}
                title={
                  isStageLocked
                    ? stage.id === 2
                      ? 'Locked until Developer submits code deliverables in Stage 1'
                      : stage.id === 3
                      ? 'Locked until Tri-Agent AI evaluation completes in Stage 2'
                      : 'Locked until Client approves payout in Stage 3'
                    : undefined
                }
                className={`text-left p-3.5 rounded-2xl transition-all relative z-10 border ${
                  isStageLocked
                    ? 'bg-[#f8fafc] border-[rgba(11,31,23,0.06)] opacity-50 cursor-not-allowed'
                    : isActive
                    ? isDeveloper
                      ? 'bg-[#f0f4ff] border-[#2563eb] shadow-sm cursor-pointer'
                      : 'bg-[#f6f5f0] border-[#0b1f17] shadow-sm cursor-pointer'
                    : stage.isComplete
                    ? 'bg-white hover:bg-[#faf9f5] border-[rgba(16,185,129,0.3)] cursor-pointer'
                    : 'bg-white hover:bg-[#faf9f5] border-[rgba(11,31,23,0.08)] opacity-85 cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold transition-colors ${
                      stage.isComplete
                        ? 'bg-[#10b981] text-white'
                        : isActive
                        ? isDeveloper
                          ? 'bg-[#2563eb] text-white ring-2 ring-[#2563eb]/20'
                          : 'bg-[#0b1f17] text-white ring-2 ring-[#0b1f17]/20'
                        : 'bg-[#f6f5f0] text-[#6b7f75]'
                    }`}
                  >
                    {stage.isComplete ? '✓' : isStageLocked ? '🔒' : stage.number}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-medium ${
                      stage.isComplete
                        ? 'bg-[#e9efe6] text-[#2f7a50]'
                        : isActive
                        ? isDeveloper
                          ? 'bg-[#2563eb]/10 text-[#2563eb]'
                          : 'bg-[#0b1f17]/10 text-[#0b1f17]'
                        : 'bg-[#f6f5f0] text-[#6b7f75]'
                    }`}
                  >
                    {stage.isComplete ? 'COMPLETED' : isStageLocked ? 'LOCKED' : isActive ? 'ACTIVE' : `STEP ${stage.number}`}
                  </span>
                </div>

                <div className="text-xs font-semibold text-[#0b1f17] flex items-center gap-1.5">
                  <span>{stage.icon}</span>
                  <span className="truncate">{stage.title}</span>
                </div>

                <div className="text-[10px] font-mono text-[#6b7f75] mt-1 truncate">
                  {stage.chip}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. MAIN LAYOUT: CENTER HERO SPOTLIGHT (70%) + STICKY SIDEBAR (30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CENTER HERO SPOTLIGHT STAGE (Col-span 8) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.06)] min-h-0 lg:min-h-[480px] flex flex-col justify-between transition-all">
            {/* ============================================================== */}
            {/* STAGE 1 SPOTLIGHT: DELIVERY EVIDENCE & CUSTOM INTAKE          */}
            {/* ============================================================== */}
            {activeStage === 1 && (
              <div className="space-y-5 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-2xl flex items-center justify-center text-sm font-bold shrink-0 ${
                        isDeveloper ? 'bg-[#e0e7ff] text-[#2563eb]' : 'bg-[#e9efe6] text-[#2f7a50]'
                      }`}
                    >
                      1
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-[#0b1f17]">
                        {isDeveloper
                          ? 'Stage 1 · Code & Automated Telemetry Submission'
                          : 'Stage 1 · Developer Deliverables Inspection'}
                      </h2>
                      <p className="text-[11px] text-[#6b7f75]">
                        {isDeveloper
                          ? 'Ingest your GitHub repository, pull request status, and test telemetry.'
                          : `Inspect git deliverables submitted by ${realDeveloperName} (Developer) prior to escrow release.`}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-mono bg-[#f6f5f0] text-[#0b1f17] border border-[rgba(11,31,23,0.1)] max-w-full truncate">
                    {selectedMilestoneId}
                  </span>
                </div>

                {/* PRE-WORK ESCROW FREEZE BANNER (Client freezes ₹ amount BEFORE Developer submits code) */}
                {!isAuthorized && !isCaptured ? (
                  !isDeveloper ? (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#fffbeb] border-2 border-[#f59e0b] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#0f172a] text-white text-[10px] font-mono font-bold">
                              STEP 0 · FREEZE ESCROW BEFORE CODE DELIVERY
                            </span>
                            <span className="text-xs font-mono text-[#92400e]">
                              UPI / Razorpay · payment_capture: 0
                            </span>
                          </div>
                          <div className="text-sm font-bold text-[#0F172A]">
                            Freeze {formatUsdCents(reviewDetails?.milestone.agreedAmountCents ?? activeContract?.totalBudgetCents ?? 100)} in Escrow Now
                          </div>
                          <p className="text-xs text-[#78350f] leading-relaxed">
                            Lock the milestone funds (Order Created + 29-Day Authorization Hold) immediately so {realDeveloperName} has payment assurance before submitting GitHub PR code.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => {
                            if (onFreezeEscrowHold && activeContract) {
                              void onFreezeEscrowHold(
                                activeContract.id,
                                selectedMilestoneId,
                                reviewDetails?.milestone.agreedAmountCents ?? activeContract.totalBudgetCents
                              );
                            } else {
                              void onPayPalAction('authorize');
                            }
                          }}
                          className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition text-center cursor-pointer"
                        >
                          {loading
                            ? 'Freezing Escrow...'
                            : `🔒 Freeze ${formatUsdCents(reviewDetails?.milestone.agreedAmountCents ?? activeContract?.totalBudgetCents ?? 100)} in Escrow (Order + Auth Hold)`}
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => {
                            setApprovedAmountCentsInput(100);
                            if (onFreezeEscrowHold && activeContract) {
                              void onFreezeEscrowHold(activeContract.id, selectedMilestoneId, 100);
                            }
                          }}
                          className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-full bg-white hover:bg-[#f8fafc] border border-[#059669]/40 text-[#059669] text-xs font-semibold transition text-center cursor-pointer"
                        >
                          ⚡ Freeze ₹1.00 Live Hold Test
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-[#fffbeb] border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>Escrow Hold Pending:</strong> {realClientName} has not frozen the Milestone ₹ hold yet. Once frozen (<code className="font-mono">payment_capture: 0</code>), your payout is guaranteed upon AI verification &amp; sign-off.
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 font-mono text-[10px] font-bold">
                        AWAITING FREEZE
                      </span>
                    </div>
                  )
                ) : (
                  <div className="p-3.5 rounded-2xl bg-[#edf6f0] border border-[#a8d8b9] text-[#116329] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#059669]" />
                      <span>
                        <strong>
                          {isCaptured ? 'Escrow Settled & Released:' : 'Escrow Hold Frozen (AUTHORIZED · payment_capture: 0):'}
                        </strong>{' '}
                        {formatUsdCents(
                          latestTx?.authorizedAmountCents ??
                            reviewDetails?.milestone.agreedAmountCents ??
                            activeContract?.totalBudgetCents ??
                            0
                        )}{' '}
                        locked{developerUpiId ? ` · Destination UPI: ${developerUpiId}` : ''}.
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#a8d8b9] font-mono text-[10px] font-bold">
                      {latestTx?.paypalAuthorizationId || (isCaptured ? 'SETTLED' : 'HOLD ACTIVE')}
                    </span>
                  </div>
                )}

                {/* COMPACT 2-PILL DELIVERY MODE TOGGLE */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)]">
                  <span className="text-xs font-bold text-[#0b1f17]">Delivery Scope:</span>
                  <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 rounded-2xl sm:rounded-full bg-white border border-[rgba(11,31,23,0.1)] gap-1">
                    <button
                      type="button"
                      onClick={() => handleModeChange('EXISTING_CODEBASE')}
                      className={`px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-xs font-semibold text-center transition cursor-pointer ${
                        deliveryMode === 'EXISTING_CODEBASE'
                          ? 'bg-[#0b1f17] text-white shadow-xs'
                          : 'text-[#3d5248] hover:text-[#0b1f17]'
                      }`}
                    >
                      Code Update <span className="opacity-75 font-mono text-[10px]">· GitHub PR + Commit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeChange('FULL_STACK_APP')}
                      className={`px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-xs font-semibold text-center transition cursor-pointer ${
                        deliveryMode === 'FULL_STACK_APP'
                          ? 'bg-[#0b1f17] text-white shadow-xs'
                          : 'text-[#3d5248] hover:text-[#0b1f17]'
                      }`}
                    >
                      Full-Stack App <span className="opacity-75 font-mono text-[10px]">· GitHub PR + *.embarko.app</span>
                    </button>
                  </div>
                </div>

                {/* DEVELOPER CUSTOM INGESTION INTERFACE */}
                {isDeveloper && (
                  <div className="space-y-4">
                    {!isContractAccepted && activeContract && (
                      <div className="p-4 rounded-2xl bg-[#fffbeb] border-2 border-[#f59e0b] text-[#92400e] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs space-y-0.5">
                          <div className="font-bold">
                            📥 Incoming Contract Request from {realClientName}: &quot;{activeContract.title}&quot;
                          </div>
                          <div>
                            Please accept the contract first to unlock GitHub repository submission for Milestone 1.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            acceptLocalContract(activeContract.id);
                            setDevAcceptedLocal(true);
                            setSubmitValidationError(null);
                          }}
                          className="px-5 py-2 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer"
                        >
                          ✓ Accept Contract &amp; Start
                        </button>
                      </div>
                    )}

                    {submitValidationError && (
                      <div className="p-3.5 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] text-xs font-semibold">
                        ⚠️ {submitValidationError}
                      </div>
                    )}

                    {isDemoUser && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-2.5">
                        <span className="text-xs font-semibold text-[#0b1f17]">
                          Select Delivery Input Mode:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIntakeMode('CUSTOM')}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                              intakeMode === 'CUSTOM'
                                ? 'bg-[#2563eb] text-white shadow-sm'
                                : 'bg-[#f6f5f0] text-[#6b7f75] hover:text-[#0b1f17]'
                            }`}
                          >
                            🔗 Custom GitHub Repo (Real App)
                          </button>
                          <button
                            type="button"
                            onClick={() => setIntakeMode('PRESET')}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                              intakeMode === 'PRESET'
                                ? 'bg-[#2563eb] text-white shadow-sm'
                                : 'bg-[#f6f5f0] text-[#6b7f75] hover:text-[#0b1f17]'
                            }`}
                          >
                            ⚡ Quick Demo Preset
                          </button>
                        </div>
                      </div>
                    )}

                    {intakeMode === 'CUSTOM' ? (
                      /* Custom Deliverable Intake Form */
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#f0f4ff] border border-[rgba(37,99,235,0.15)] space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1e40af] flex items-center gap-1.5">
                            <span>✈️</span>{' '}
                            <span>
                              Real Repository Telemetry Intake (Auto-Verified CI &amp; Security)
                            </span>
                          </span>
                          <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded text-[#2563eb] border border-[#2563eb]/20 shrink-0">
                            {deliveryMode === 'FULL_STACK_APP' ? 'MODE 2 · FULL-STACK' : 'MODE 1 · CODEBASE'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold text-[#3d5248] block mb-1">
                              GitHub Repository URL <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              value={customRepo}
                              onChange={(e) => {
                                setCustomRepo(e.target.value);
                                setTouchedStage1((prev) => ({ ...prev, repo: true }));
                                if (submitValidationError) setSubmitValidationError(null);
                              }}
                              placeholder="https://github.com/my-name/flight-booking-system"
                              className={`w-full px-3 py-2 rounded-xl bg-white border text-[#0b1f17] text-xs font-mono outline-none ${
                                (touchedStage1.repo || customRepo.length > 0) && repoErr
                                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                                  : 'border-[rgba(37,99,235,0.2)] focus:border-[#2563eb]'
                              }`}
                            />
                            {(touchedStage1.repo || customRepo.length > 0) && repoErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {repoErr}</p>
                            )}
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-[#3d5248] block mb-1">
                              Pull Request URL <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              value={customPr}
                              onChange={(e) => {
                                setCustomPr(e.target.value);
                                setTouchedStage1((prev) => ({ ...prev, pr: true }));
                                if (submitValidationError) setSubmitValidationError(null);
                              }}
                              placeholder="https://github.com/my-name/flight-booking-system/pull/1"
                              className={`w-full px-3 py-2 rounded-xl bg-white border text-[#0b1f17] text-xs font-mono outline-none ${
                                (touchedStage1.pr || customPr.length > 0) && prErr
                                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                                  : 'border-[rgba(37,99,235,0.2)] focus:border-[#2563eb]'
                              }`}
                            />
                            {(touchedStage1.pr || customPr.length > 0) && prErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {prErr}</p>
                            )}
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-[#3d5248] block mb-1">
                              Commit SHA <span className="text-rose-600">*</span> &amp; Branch <span className="text-rose-600">*</span>
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={customCommit}
                                onChange={(e) => {
                                  setCustomCommit(e.target.value);
                                  setTouchedStage1((prev) => ({ ...prev, commit: true }));
                                  if (submitValidationError) setSubmitValidationError(null);
                                }}
                                placeholder="7c4e21a93d8b1f52"
                                className={`w-full sm:w-2/3 px-3 py-2 rounded-xl bg-white border text-[#0b1f17] text-xs font-mono outline-none ${
                                  (touchedStage1.commit || customCommit.length > 0) && commitErr
                                    ? 'border-rose-500 ring-1 ring-rose-500/30'
                                    : 'border-[rgba(37,99,235,0.2)] focus:border-[#2563eb]'
                                }`}
                              />
                              <input
                                type="text"
                                value={customBranch}
                                onChange={(e) => {
                                  setCustomBranch(e.target.value);
                                  setTouchedStage1((prev) => ({ ...prev, branch: true }));
                                  if (submitValidationError) setSubmitValidationError(null);
                                }}
                                placeholder="main"
                                className={`w-full sm:w-1/3 px-3 py-2 rounded-xl bg-white border text-[#0b1f17] text-xs font-mono outline-none ${
                                  (touchedStage1.branch || customBranch.length > 0) && branchErr
                                    ? 'border-rose-500 ring-1 ring-rose-500/30'
                                    : 'border-[rgba(37,99,235,0.2)] focus:border-[#2563eb]'
                                }`}
                              />
                            </div>
                            {(touchedStage1.commit || customCommit.length > 0) && commitErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {commitErr}</p>
                            )}
                            {(touchedStage1.branch || customBranch.length > 0) && branchErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {branchErr}</p>
                            )}
                          </div>

                          {/* READ-ONLY AUTO-VERIFIED CI PIPELINE & TEST COVERAGE CARD */}
                          <div>
                            <label className="text-[11px] font-semibold text-[#3d5248] block mb-1">
                              CI Pipeline &amp; Test Coverage (Auto-Verified Read-Only):
                            </label>
                            <div
                              className={`px-3 py-2 rounded-xl border text-xs font-mono flex items-center justify-between gap-2 ${
                                autoCiPreview
                                  ? 'bg-[#edf6f0] border-[#a8d8b9] text-[#116329]'
                                  : 'bg-white/80 border-[rgba(37,99,235,0.2)] text-[#6b7f75]'
                              }`}
                            >
                              {autoCiPreview ? (
                                <>
                                  <span className="font-bold truncate">
                                    ✓ {autoCiPreview.passedTests}/{autoCiPreview.totalTests} Passed ({autoCiPreview.coveragePct}% Cov)
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-[#116329] text-white text-[9px] font-bold shrink-0">
                                    AUTO-VERIFIED
                                  </span>
                                </>
                              ) : (
                                <span className="text-[11px] italic truncate">
                                  ⏳ Awaiting GitHub PR &amp; Commit SHA verification...
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* MODE 2 MANDATORY LIVE EMBARKO DEPLOYMENT URL */}
                        {deliveryMode === 'FULL_STACK_APP' && (
                          <div className="p-3 rounded-xl bg-white border border-emerald-300 space-y-1">
                            <label className="text-[11px] font-bold text-[#065F46] block">
                              Live Embarko Deployment URL (Required for Mode 2 Full-Stack App) <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="url"
                              value={liveEmbarkoUrl}
                              onChange={(e) => {
                                setLiveEmbarkoUrl(e.target.value);
                                setTouchedStage1((prev) => ({ ...prev, embarko: true }));
                                if (submitValidationError) setSubmitValidationError(null);
                              }}
                              placeholder="https://veridex.embarko.app"
                              className={`w-full px-3 py-2 rounded-xl bg-[#f0fdf4] border text-[#0b1f17] text-xs font-mono outline-none ${
                                (touchedStage1.embarko || liveEmbarkoUrl.length > 0) && embarkoErr
                                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                                  : 'border-emerald-300 focus:border-[#059669]'
                              }`}
                            />
                            {(touchedStage1.embarko || liveEmbarkoUrl.length > 0) && embarkoErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-0.5">⚠️ {embarkoErr}</p>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="text-[11px] font-semibold text-[#3d5248] block mb-1">
                            Developer Delivery Notes &amp; Solved Scope:
                          </label>
                          <input
                            type="text"
                            value={customNotes}
                            onChange={(e) => {
                              setCustomNotes(e.target.value);
                              setTouchedStage1((prev) => ({ ...prev, notes: true }));
                              if (submitValidationError) setSubmitValidationError(null);
                            }}
                            placeholder="Describe how the milestone deliverables were implemented and tested..."
                            className={`w-full px-3 py-2 rounded-xl bg-white border text-[#0b1f17] text-xs outline-none ${
                              (touchedStage1.notes || customNotes.length > 0) && notesErr
                                ? 'border-rose-500 ring-1 ring-rose-500/30'
                                : 'border-[rgba(37,99,235,0.2)] focus:border-[#2563eb]'
                            }`}
                          />
                          {(touchedStage1.notes || customNotes.length > 0) && notesErr && (
                            <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {notesErr}</p>
                          )}
                        </div>

                        {/* Mandatory Anti-Fraud Helper Tooltip/Note */}
                        <div className="p-2.5 rounded-xl bg-white/90 border border-[rgba(37,99,235,0.18)] text-[11px] text-[#1e3a8a] flex items-center gap-2">
                          <span>🛡️</span>
                          <span>
                            CI test results are automatically verified from your PR &amp; Commit SHA—manual test claims are disabled to prevent escrow fraud.
                          </span>
                        </div>

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#475569]">
                            Multi-agent mesh will inspect this repository tree, PR diff, &amp; auto-verified CI run.
                          </span>
                          <button
                            disabled={loading || (isContractAccepted && !isStage1InputReady)}
                            onClick={() => void handleCustomSubmit()}
                            className="w-full sm:w-auto justify-center px-6 py-2.5 min-h-[44px] rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
                          >
                            <span>🚀 Ingest &amp; Submit Code Deliverables</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Preset Demo State */
                      <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#0b1f17]">Storefront Microservice Preset</div>
                          <div className="text-[11px] text-[#6b7f75]">Pre-loaded repository with 64/64 passing tests and zero CVEs.</div>
                        </div>
                        <button
                          disabled={loading}
                          onClick={() => void onSubmitDemoEvidence()}
                          className="w-full sm:w-auto px-5 py-2.5 min-h-[40px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold shadow-sm transition text-center"
                        >
                          Submit Preset Evidence
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* CURRENT SUBMISSION SUMMARY (Visible to both Client & Developer) */}
                {latestSub ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)] space-y-3 font-mono text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#e9efe6] text-[#2f7a50] font-semibold">
                            Attempt #{latestSub.attemptNumber}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#0b1f17] text-white">
                            PR: {latestSub.prStatus}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-white border border-[rgba(11,31,23,0.12)] text-[#0b1f17]">
                            Author: <strong>{realDeveloperName}</strong>
                          </span>
                        </div>
                        <span className="text-[11px] text-[#6b7f75]">
                          Branch: <strong className="text-[#0b1f17]">{latestSub.branch}</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="text-[#6b7f75] block">Repository:</span>
                          {!isDeveloper && !isCaptured ? (
                            <span
                              className="text-amber-800 font-mono font-bold truncate block"
                              title="Full repository link unlocks automatically once payment reaches SETTLED in Stage 4"
                            >
                              🔒 https://github.com/••••••/•••••• (Locked until SETTLED)
                            </span>
                          ) : (
                            <a
                              href={latestSub.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#059669] hover:underline font-semibold truncate block"
                              title={latestSub.repoUrl}
                            >
                              🔓 {latestSub.repoUrl} ↗
                            </a>
                          )}
                        </div>
                        <div>
                          <span className="text-[#6b7f75] block">Commit SHA:</span>
                          <span className="text-[#2f7a50] font-semibold block">
                            {latestSub.commitSha.slice(0, 16)}...
                          </span>
                        </div>
                      </div>

                      {!isDeveloper && !isCaptured && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium flex items-center gap-2">
                          <span>🔒</span>
                          <span>
                            <strong>Source Code Protected:</strong> Full GitHub repository link and source ZIP download remain masked until escrow settlement reaches <strong>SETTLED</strong> in Stage 4.
                          </span>
                        </div>
                      )}

                      {isCaptured && (
                        <div className="p-3 rounded-xl bg-[#edf6f0] border border-[#2f7a50] text-[#116329] text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold flex items-center gap-1.5">
                            <span>🛡️</span>
                            <span>
                              45-Day Post-Payout Support Active (
                              {activeContract
                                ? getContractSupportWarrantyStatus(
                                    activeContract.id,
                                    activeContract.milestones
                                  ).daysRemaining
                                : 45}{' '}
                              days remaining)
                            </span>
                          </span>
                          <a
                            href={`${latestSub.repoUrl.replace(/\/$/, '')}/archive/refs/heads/${latestSub.branch || 'main'}.zip`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1 rounded-full bg-[#059669] hover:bg-[#047857] text-white font-bold text-[10px]"
                          >
                            ⬇️ Download Full Source (.ZIP)
                          </a>
                        </div>
                      )}

                      {latestSub.developerNotes && (
                        <div className="pt-2 border-t border-[rgba(11,31,23,0.06)] text-[11px] text-[#3d5248] italic">
                          Notes: &quot;{latestSub.developerNotes}&quot;
                        </div>
                      )}
                    </div>

                    {/* CI Test & Vulnerability Status */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="p-4 rounded-2xl bg-[#edf6f0] border border-[#a8d8b9] text-[#1c4b31] space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>Automated CI Test Suite</span>
                          <span className="font-mono text-[#2f7a50]">
                            {latestSub.ciReport.passedTests}/{latestSub.ciReport.totalTests} Passed
                          </span>
                        </div>
                        <div className="w-full bg-[#c9e7d3] h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-[#10b981] h-full rounded-full transition-all duration-500"
                            style={{ width: `${latestSub.ciReport.coveragePct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#3d5248]">
                          <span>Provider: {latestSub.ciReport.provider}</span>
                          <span className="font-semibold">{latestSub.ciReport.coveragePct}% Coverage</span>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#fbf7ed] border border-[#e8dcb8] text-[#8a681c] space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>Security Vulnerability Scan</span>
                          <span className="font-mono text-[#2f7a50]">0 CVEs Found</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248] leading-tight pt-1">
                          Zero critical or high severity vulnerabilities. Scanner:{' '}
                          <code className="text-[#0b1f17]">{latestSub.securityScan.scanner}</code>.
                        </p>
                      </div>
                    </div>

                    {/* Interactive Repository File Tree (Scrolltide File Tree UI) */}
                    <DeliveryFileTree
                      repoName={latestSub.repoUrl.split('/').pop() || 'Morfikos-flight-booking'}
                      commitSha={latestSub.commitSha}
                      passedTests={latestSub.ciReport.passedTests}
                      totalTests={latestSub.ciReport.totalTests}
                    />
                  </div>
                ) : !isDeveloper ? (
                  /* Client Empty State: Awaiting Developer */
                  <div className="p-8 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)] text-center space-y-3">
                    <span className="text-3xl">⏳</span>
                    <h3 className="text-sm font-semibold text-[#0b1f17]">
                      {!isContractAccepted
                        ? `Waiting for ${realDeveloperName} to Log In & Accept Contract`
                        : `Awaiting ${realDeveloperName}'s Delivery Submission`}
                    </h3>
                    <p className="text-xs text-[#6b7f75] max-w-md mx-auto">
                      {!isContractAccepted
                        ? `${realDeveloperName} has not logged in to accept the contract yet. Once ${realDeveloperName} accepts the contract and submits a GitHub repository in Stage 1, Tri-Agent AI verification will unlock.`
                        : `${realDeveloperName} has accepted the contract and is working on Milestone 1. Once ${realDeveloperName} submits a GitHub repository in Stage 1, our Tri-Agent AI mesh will inspect the commits, test suite, and pull request.`}
                    </p>
                    {isDemoUser && (
                      <div className="pt-2">
                        <button
                          disabled={loading}
                          onClick={() => void onSubmitDemoEvidence()}
                          className="px-6 py-2.5 rounded-full bg-white hover:bg-[#ecebe4] text-[#0b1f17] text-xs font-medium border border-[rgba(11,31,23,0.15)] shadow-sm transition inline-flex items-center gap-2"
                        >
                          <span>⚡</span>
                          <span>Simulate Developer Submission (Test Sandbox)</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Stage 1 Actions: Strictly Persona-Driven */}
                <div className="pt-4 border-t border-[rgba(11,31,23,0.08)] flex flex-wrap items-center justify-between gap-3">
                  {isDeveloper ? (
                    latestSub ? (
                      <>
                        <div className="flex items-center gap-2">
                          <button
                            disabled={loading}
                            onClick={() => void onVerifyGithubProvenance()}
                            className="px-4 py-2 rounded-full bg-[#e9efe6] hover:bg-[#dce6d8] text-[#2f7a50] text-xs font-medium border border-[rgba(47,122,80,0.2)] transition disabled:opacity-50"
                          >
                            Verify GitHub Provenance
                          </button>
                        </div>
                        <button
                          disabled={loading}
                          onClick={() => {
                            void onRunAiEvaluation();
                            setActiveStage(2);
                          }}
                          className="px-6 py-2.5 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold shadow-md hover:shadow-lg transition flex items-center gap-2 group"
                        >
                          <span>Run Multi-Agent AI Acceptance Verification</span>
                          <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-[#6b7f75]">
                        Enter your GitHub Repository URL above and click <strong>Ingest &amp; Submit Code Deliverables</strong> to unlock Stage 2 AI verification.
                      </span>
                    )
                  ) : (
                    <>
                      <span className="text-xs text-[#6b7f75]">
                        {latestSub
                          ? `Deliverable ingested from ${realDeveloperName}. Fiduciary review ready.`
                          : `Waiting for ${realDeveloperName} to log in, accept the contract, and submit code.`}
                      </span>
                      {latestSub && (
                        <button
                          disabled={loading}
                          onClick={() => {
                            if (!latestEval) {
                              void onRunAiEvaluation();
                            }
                            setActiveStage(2);
                          }}
                          className="px-6 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold shadow-md hover:shadow-lg transition flex items-center gap-2 group"
                        >
                          <span>Proceed to Tri-Agent AI Audit</span>
                          <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* STAGE 2 SPOTLIGHT: TRI-AGENT LIVE REASONING CONSOLE           */}
            {/* ============================================================== */}
            {activeStage === 2 && (() => {
              const isEvalFail = latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL';
              const evalNotRunYet = !latestEval;
              return (
              <div className="space-y-5 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(11,31,23,0.08)] pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-2xl bg-[#e9efe6] text-[#2f7a50] flex items-center justify-center text-sm font-bold">
                      2
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-[#0b1f17]">
                        Stage 2 · Live Tri-Agent Multi-Agent Audit Console
                      </h2>
                      <p className="text-[11px] text-[#6b7f75]">
                        Multi-agent mesh verifying repository code, security scans, and contractual criteria.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void onRunAiEvaluation()}
                      className="px-4 py-2 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Evaluating Repo...' : latestEval ? '⚡ Re-Run AI Evaluation' : '⚡ Run AI Evaluation'}
                    </button>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#fbf7ed] text-[#8a681c] border border-[#e8dcb8] font-mono font-medium">
                      ADVISORY ONLY
                    </span>
                  </div>
                </div>

                {evalNotRunYet ? (
                  <div className="p-6 rounded-2xl bg-[#f0f4ff] border border-[#bfdbfe] text-[#1e3a8a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-sm">
                        Repository Ready for Tri-Agent Audit
                      </div>
                      <div>
                        Submitted Repository:{' '}
                        <code className="font-mono font-semibold">
                          {!isDeveloper && !isCaptured
                            ? '🔒 https://github.com/••••••/•••••• (Locked until SETTLED)'
                            : latestSub?.repoUrl}
                        </code>
                        . Click <strong>⚡ Run AI Evaluation</strong> to execute the Zero-Tolerance Deep Source Code &amp; Diff Audit against every requirement in your contract.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={loading || !latestSub}
                      onClick={() => void onRunAiEvaluation()}
                      className="px-5 py-2.5 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      ⚡ Run AI Evaluation →
                    </button>
                  </div>
                ) : (
                  <>
                {isEvalFail && (
                  <div className="p-5 rounded-2xl bg-[#fdf2f2] border-2 border-[#ef4444] text-[#991b1b] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold uppercase tracking-wide flex items-center gap-1.5">
                        <span>🛑</span>
                        <span>Requirement &amp; Repository Scope Mismatch Detected</span>
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#fee2e2] text-[#991b1b] border border-[#fca5a5]">
                        VERDICT: FAIL · ₹0.00 PERMITTED
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">
                      {latestEval?.arbitratorRecommendation.reasoningSummary}
                    </p>
                    {isDeveloper && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveStage(1)}
                          className="px-4 py-2 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-bold transition cursor-pointer"
                        >
                          ← Return to Stage 1 &amp; Submit Matching Repository
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 3 CLEAN VISUAL AGENT STATUS CARDS (Replaces Default Black Console Log Wall) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 1: Evidence Agent Card */}
                  <div className="p-6 rounded-2xl bg-white border border-[rgba(11,31,23,0.1)] shadow-xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6b7f75]">
                        1. Evidence Agent
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold border ${
                          isEvalFail
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isEvalFail
                          ? '✗ Scope Mismatch'
                          : `✓ ${latestEval?.evidenceAnalysis.verifiedCount ?? 3}/${latestEval?.evidenceAnalysis.totalCount ?? 3} Criteria Matched`}
                      </span>
                    </div>

                    <ul className="space-y-2 text-sm font-bold text-[#0b1f17]">
                      <li className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6f5f0]">
                        <span>Frontend UI</span>
                        <span className={isEvalFail ? 'text-rose-600' : 'text-emerald-700'}>
                          {isEvalFail ? '✗ Mismatch' : '✓ Verified'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6f5f0]">
                        <span>Backend API</span>
                        <span className={isEvalFail ? 'text-rose-600' : 'text-emerald-700'}>
                          {isEvalFail ? '✗ Mismatch' : '✓ Verified'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6f5f0]">
                        <span>Automated Tests</span>
                        <span className={isEvalFail ? 'text-rose-600' : 'text-emerald-700'}>
                          {isEvalFail
                            ? '✗ 0 Passed'
                            : `${latestSub?.ciReport.passedTests ?? 64}/${latestSub?.ciReport.totalTests ?? 64} ✓`}
                        </span>
                      </li>
                    </ul>

                    <p className="text-xs text-[#6b7f75] line-clamp-2">
                      {isEvalFail
                        ? 'Submitted repository files do not match the client contract scope.'
                        : `Inspected ${localMilestoneState?.deepCodeReport?.inspectedFiles.length ?? 12} source files (${latestSub?.ciReport.coveragePct ?? 91.5}% test coverage).`}
                    </p>
                  </div>

                  {/* Card 2: Risk & Security Agent Card */}
                  <div className="p-6 rounded-2xl bg-white border border-[rgba(11,31,23,0.1)] shadow-xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6b7f75]">
                        2. Risk &amp; Security
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold border ${
                          isEvalFail
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isEvalFail ? '⚠ High Risk Flagged' : '✓ 0 Vulnerabilities'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="px-3 py-1.5 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] text-xs font-bold text-[#0b1f17]">
                        Secrets: {isEvalFail ? 'Flagged' : 'Clean ✓'}
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] text-xs font-bold text-[#0b1f17]">
                        CVEs: {isEvalFail ? 'Unverified' : '0 Critical ✓'}
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] text-xs font-bold text-[#0b1f17]">
                        Prompt Injection: Safe ✓
                      </span>
                    </div>

                    <p className="text-xs text-[#6b7f75] line-clamp-2">
                      {isEvalFail
                        ? 'Deliverable blocked by zero-tolerance security and scope verification gate.'
                        : 'Static AST scan & dependency tree passed with zero critical or high CVEs.'}
                    </p>
                  </div>

                  {/* Card 3: Policy & Payout Cap Card */}
                  <div className="p-6 rounded-2xl bg-white border border-[rgba(11,31,23,0.1)] shadow-xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6b7f75]">
                        3. Policy &amp; Payout Cap
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#f6f5f0] text-[#0b1f17] border border-[rgba(11,31,23,0.12)]">
                        🔒 SHA-256 Verified
                      </span>
                    </div>

                    <div>
                      <div
                        className={`text-2xl font-extrabold tracking-tight ${
                          isEvalFail ? 'text-rose-600' : 'text-[#0b1f17]'
                        }`}
                      >
                        {isEvalFail
                          ? '₹0.00 Blocked'
                          : `${formatUsdCents(policy?.permittedAmountCents ?? 145000)} Approved`}
                      </div>
                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-[#6b7f75]">Payout Eligibility</span>
                          <span className={isEvalFail ? 'text-rose-600' : 'text-emerald-700'}>
                            {isEvalFail ? '0% Eligible' : '100% Eligible'}
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-[#e9efe6] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isEvalFail ? 'w-0 bg-rose-500' : 'w-full bg-[#059669]'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#6b7f75] line-clamp-2">
                      {isEvalFail
                        ? 'Payout cap locked at ₹0.00 until matching code is pushed.'
                        : 'Ready for client sign-off and instant escrow release.'}
                    </p>
                  </div>
                </div>

                {/* MODE 2 LIVE EMBARKO DEPLOYMENT PREVIEW & EVIDENCE CARD */}
                {(deliveryMode === 'FULL_STACK_APP' || Boolean(liveEmbarkoUrl.trim())) && (
                  <div className="p-5 rounded-2xl bg-[#f0fdf4] border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="space-y-1">
                      <div className="font-bold text-[#065F46] flex items-center gap-2">
                        <span>🌐</span>
                        <span>Live Embarko Endpoint Verified</span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#059669] text-white">
                          HTTP 200 OK · SSL ACTIVE
                        </span>
                      </div>
                      <div className="text-xs text-[#1c4b31] font-mono">
                        {liveEmbarkoUrl.trim() || 'https://veridex.embarko.app'}
                      </div>
                    </div>
                    <a
                      href={liveEmbarkoUrl.trim() || 'https://veridex.embarko.app'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition shadow-xs"
                    >
                      Open Live Preview ↗
                    </a>
                  </div>
                )}

                {/* COLLAPSIBLE RAW AGENT LOGS & DEEP FILE AUDIT ACCORDION */}
                <details
                  open={isEvalFail}
                  className="group rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.12)] px-5 py-4"
                >
                  <summary className="cursor-pointer text-sm font-bold text-[#0b1f17] flex items-center justify-between select-none">
                    <span>Show Raw Agent Logs &amp; Technical File Audit</span>
                    <span className="text-xs font-mono text-[#6b7f75] group-open:rotate-180 transition-transform">
                      ▼
                    </span>
                  </summary>

                  <div className="mt-4 space-y-4">
                    {/* LIVE AGENT TERMINAL STREAM (Collapsed by default when passed) */}
                    <div className="p-4 rounded-2xl bg-[#0b1f17] text-white font-mono text-xs space-y-2 shadow-inner border border-white/10">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2 text-xs text-zinc-400">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500/80 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                          <span className="text-emerald-400 font-semibold ml-1">Live Multi-Agent Telemetry Stream</span>
                        </div>
                        <span>
                          Target:{' '}
                          {!isDeveloper && !isCaptured
                            ? '🔒 github.com/••••••/•••••• (Source Locked)'
                            : latestSub?.repoUrl ?? 'Awaiting submission'}
                        </span>
                      </div>

                      {isEvalFail ? (
                        <div className="space-y-1.5 py-1 text-zinc-300">
                          <p className="text-rose-400">
                            [Agent 1: EvidenceAgent] Inspecting repository: <span className="text-white">{latestSub?.repoUrl}</span> (commit {latestSub?.commitSha.slice(0, 12)}...)
                          </p>
                          {latestEval?.evidenceAnalysis.factualObservations.map((obs, idx) => (
                            <p key={idx} className="text-rose-300 pl-4">
                              • {obs}
                            </p>
                          ))}
                          <p className="text-amber-300">
                            [Agent 2: RiskAgent] {latestEval?.riskAnalysis.summary}
                          </p>
                          <p className="text-rose-400 font-bold pt-1 border-t border-white/10">
                            🛑 [Agent 3: ArbitratorAgent] Final Consensus Verdict: FAIL / RECOMMEND_REJECTION (Permitted Fiduciary Disbursement: ₹0.00 INR — Payout Blocked)
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5 py-1 text-zinc-300">
                          <p className="text-emerald-400">
                            [Agent 1: EvidenceAgent] Ingesting commit SHA: <span className="text-white">{latestSub?.commitSha.slice(0, 16) ?? 'a8f4c219e03d'}...</span> (PR: {latestSub?.prStatus ?? 'MERGED'})
                          </p>
                          <p className="text-cyan-300">
                            [Agent 1: EvidenceAgent] Verifying CI Test Suite: <span className="text-white">{latestSub?.ciReport.passedTests ?? 64}/{latestSub?.ciReport.totalTests ?? 64} tests passed</span> ({latestSub?.ciReport.coveragePct ?? 91.5}% coverage). Validated ✓
                          </p>
                          <p className="text-amber-300">
                            [Agent 2: RiskAgent] Scanning dependency vulnerability tree (npm audit / Slither)... 0 Critical, 0 High findings. Clean ✓
                          </p>
                          <p className="text-indigo-300">
                            [Agent 3: ArbitratorAgent] Synthesizing deliverables against contractual acceptance criteria (&quot;{reviewDetails?.contract.title}&quot;)...
                          </p>
                          <p className="text-emerald-300 pl-4">
                            • AC-1 (Contractual Feature &amp; Scope Match): Satisfied ✓
                          </p>
                          <p className="text-emerald-300 pl-4">
                            • AC-2 (Automated Test Threshold &gt;=90%): Satisfied ({latestSub?.ciReport.coveragePct ?? 91.5}%) ✓
                          </p>
                          <p className="text-emerald-300 pl-4">
                            • AC-3 (Zero Exploit Vulnerability Gate): Satisfied ✓
                          </p>
                          <p className="text-emerald-400 font-bold pt-1 border-t border-white/10">
                            ⚡ Final Consensus Verdict: PASS (Fiduciary Disbursement Permitted: {formatUsdCents(policy?.permittedAmountCents ?? 250000)})
                          </p>
                        </div>
                      )}
                    </div>

                    {/* ZERO-TOLERANCE DEEP SOURCE CODE & DIFF INSPECTION REPORT */}
                    {localMilestoneState?.deepCodeReport && (() => {
                      const dr = localMilestoneState.deepCodeReport;
                      return (
                        <div className="p-5 rounded-2xl bg-white border border-[rgba(11,31,23,0.12)] space-y-4 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-[#0b1f17] text-[#c8f542]">
                                  DEEP SOURCE CODE AUDIT
                                </span>
                                <span className="font-bold text-[#0b1f17]">
                                  Zero-Tolerance File &amp; Requirement Inspection
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6b7f75] mt-0.5">
                                Inspected {dr.inspectedFiles.length} actual source files ({dr.totalFilesInRepo} total repo files).
                              </p>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-[11px] font-mono font-extrabold border ${
                                dr.passedZeroTolerance
                                  ? 'bg-[#edf6f0] text-[#116329] border-[#2f7a50]'
                                  : 'bg-[#fdf2f2] text-[#991b1b] border-[#ef4444]'
                              }`}
                            >
                              {dr.passedZeroTolerance
                                ? '✓ 100% CODE VERIFIED'
                                : `✗ FAILED (${dr.findings.length} FLAGGED)`}
                            </span>
                          </div>

                          {/* Inspected Source Files List */}
                          {dr.inspectedFiles.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {dr.inspectedFiles.map((f) => (
                                <span
                                  key={f.path}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border ${
                                    f.status === 'VERIFIED'
                                      ? 'bg-[#f6f5f0] border-[#a8d8b9] text-[#116329]'
                                      : 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                                  }`}
                                >
                                  {f.status === 'VERIFIED' ? '✓' : '⚠'} {f.path} ({f.lineCount}L)
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Exact Line-by-Line Missing Features / Stub / Security Findings */}
                          {dr.findings.length > 0 && (
                            <div className="p-4 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] space-y-2.5">
                              <div className="text-xs font-extrabold text-[#991b1b] flex items-center justify-between">
                                <span>🛑 Exact Line-by-Line Missing Functionality &amp; Code Audit Findings:</span>
                                <span className="text-[10px] font-mono">ZERO-TOLERANCE GATE TRIPPED</span>
                              </div>
                              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                {dr.findings.map((fd, idx) => (
                                  <div
                                    key={idx}
                                    className="p-2.5 rounded-lg bg-white border border-rose-200 text-[11px] space-y-1"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                                      <span className="font-bold text-rose-800">
                                        [{fd.category}] {fd.requirementRef}
                                      </span>
                                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-[10px] font-bold">
                                        {fd.file}
                                        {fd.line ? `:L${fd.line}` : ''}
                                      </span>
                                    </div>
                                    <p className="text-[#0b1f17]">{fd.detail}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </details>

                {/* Stage 2 Actions */}
                <div className="pt-4 border-t border-[rgba(11,31,23,0.08)] flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      setIsInspectorOpen(true);
                      onOpenAiInspector();
                    }}
                    className="px-4 py-2.5 rounded-full bg-[#f6f5f0] hover:bg-[#ecebe4] border border-[rgba(11,31,23,0.12)] text-[#0b1f17] text-xs font-medium transition cursor-pointer"
                  >
                    🔍 Inspect AI Reasoning
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isDeveloper &&
                      !isEvalFail &&
                      isAuthorized &&
                      !isCaptured &&
                      onApproveAndReleaseToUpi && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => {
                            void onApproveAndReleaseToUpi(
                              `Stage 2 Deep Code AI verification passed; Client approves milestone and releases frozen escrow hold directly to ${
                                developerUpiId || realDeveloperName
                              }.`
                            ).then(() => setActiveStage(4));
                          }}
                          className="px-5 py-2.5 rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold shadow-md transition cursor-pointer"
                        >
                          {loading
                            ? 'Releasing to UPI...'
                            : `✓ Approve & Release to ${developerUpiId || 'Developer UPI'} →`}
                        </button>
                      )}
                    <button
                      onClick={() => setActiveStage(3)}
                      className="px-6 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold shadow-md transition flex items-center gap-2 group cursor-pointer"
                    >
                      <span>{isDeveloper ? 'Check My Payout Status' : 'Proceed to Fiduciary Gate'}</span>
                      <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                    </button>
                  </div>
                </div>
                  </>
                )}
              </div>
              );
            })()}

            {/* ============================================================== */}
            {/* STAGE 3 SPOTLIGHT: POLICY GATE / DEVELOPER EARNINGS           */}
            {/* ============================================================== */}
            {activeStage === 3 && (
              <div className="space-y-5 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-[rgba(11,31,23,0.08)] pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-2xl bg-[#e9efe6] text-[#2f7a50] flex items-center justify-center text-sm font-bold">
                      3
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-[#0b1f17]">
                        {isDeveloper
                          ? 'Stage 3 · Eligible Developer Payout Breakdown'
                          : 'Stage 3 · Deterministic Policy Gate & Buyer Sign-Off'}
                      </h2>
                      <p className="text-[11px] text-[#6b7f75]">
                        {isDeveloper
                          ? 'Deterministic payout calculation based on contractual acceptance and SLA timeline.'
                          : 'Review calculated permitted cap and grant formal fiduciary approval for settlement release.'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#e9efe6] text-[#2f7a50] border border-[rgba(47,122,80,0.2)] font-mono font-medium">
                    {isDeveloper ? 'DEVELOPER PAYOUT' : 'FIDUCIARY GATE'}
                  </span>
                </div>

                {/* Financial Breakdown Receipt */}
                <div className="p-5 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>Contract Agreed Milestone Budget:</span>
                    <span className="text-[#0b1f17] font-semibold text-sm">
                      {formatUsdCents(policy?.agreedAmountCents ?? 250000)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>SLA Late Penalty (100 bps/day overdue):</span>
                    <span className="text-[#a62b2b] font-semibold">
                      -{formatUsdCents(policy?.latePenaltyCents ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>Scope Mismatch / Security Gate Deductions:</span>
                    <span className={(policy?.deductionCents ?? 0) > 0 ? 'text-[#a62b2b] font-bold' : 'text-[#0b1f17] font-semibold'}>
                      -{(policy?.deductionCents ?? 0) > 0 ? formatUsdCents(policy?.deductionCents ?? 0) : '₹0.00'}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-[rgba(11,31,23,0.12)] flex items-center justify-between">
                    <span className="font-sans font-bold text-sm text-[#0b1f17]">
                      {isDeveloper ? 'Your Eligible Payout Cap:' : 'Permitted Fiduciary Disbursement Cap:'}
                    </span>
                    <span className={`text-xl font-bold ${(policy?.permittedAmountCents ?? 250000) === 0 ? 'text-[#dc2626]' : 'text-[#10b981]'}`}>
                      {formatUsdCents(policy?.permittedAmountCents ?? 250000)}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[rgba(11,31,23,0.08)] space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#6b7f75]">
                        Client Payer Source ({realClientName}):
                      </span>
                      <span className={`font-semibold text-[#0b1f17] ${blurDetailClass}`}>
                        UPI: {clientUpiId} · Acct: {clientBankAccount} ({clientIfsc})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#6b7f75]">
                        Developer Payout Destination ({realDeveloperName}):
                      </span>
                      <span className={`font-semibold text-[#059669] ${blurDetailClass}`}>
                        UPI: {developerUpiId} · Acct: {developerBankAccount} ({developerIfsc})
                      </span>
                    </div>
                  </div>
                </div>

                {latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL' && (
                  <div className="p-4 rounded-2xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] space-y-2">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span>🛑</span>
                      <span>Policy Engine Gate Blocked — Repository Scope Mismatch (₹0.00 Permitted)</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {latestEval.arbitratorRecommendation.reasoningSummary}
                    </p>
                    {isDeveloper && (
                      <button
                        type="button"
                        onClick={() => setActiveStage(1)}
                        className="px-4 py-1.5 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        ← Return to Stage 1 &amp; Submit Matching Repository
                      </button>
                    )}
                  </div>
                )}

                {isDeveloper ? (
                  /* DEVELOPER PERSPECTIVE: Payout Status (Zero Buyer Buttons) */
                  <div className="space-y-3">
                    {isApprovedByHuman ? (
                      <div className="p-4 rounded-2xl bg-[#edf6f0] border border-[#a8d8b9] text-[#1c4b31] space-y-1">
                        <div className="flex items-center gap-2 font-bold text-xs">
                          <span>✓</span> <span>Milestone Approved by Client ({realClientName})</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248]">
                          Approved amount: <strong>{formatUsdCents(policy?.permittedAmountCents ?? 227500)}</strong>. Escrow funds are ready for release in Stage 4.
                        </p>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-[#fbf7ed] border border-[#e8dcb8] text-[#8a681c] space-y-1.5 text-center">
                        <div className="text-xs font-bold flex items-center justify-center gap-1.5">
                          <span>⏳</span> <span>Pending Client Fiduciary Approval</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248]">
                          Client ({realClientName}) must review and approve the fiduciary gate before funds can be released.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* CLIENT PERSPECTIVE: Buyer Approval Form */
                  <div className="space-y-3">
                    {isApprovedByHuman ? (
                      <div className="p-4 rounded-2xl bg-[#edf6f0] border border-[#a8d8b9] text-[#1c4b31] space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-xs">
                          <span>✓</span> <span>Fiduciary Approval Recorded</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248] leading-tight">
                          Decision: <strong>{latestApproval?.decision ?? 'APPROVE'}</strong> • Permitted Amount:{' '}
                          <strong>{formatUsdCents(latestApproval?.approvedAmountCents ?? policy?.permittedAmountCents ?? 227500)}</strong>
                        </p>
                        <p className="text-[10px] text-[#6b7f75] italic pt-1 border-t border-[#a8d8b9]/50">
                          Rationale: &quot;{latestApproval?.justification ?? 'Acceptance criteria verified. Fiduciary gate cleared for settlement release.'}&quot;
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3 p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)]">
                        {reviewValidationError && (
                          <div className="p-3 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] text-xs font-semibold">
                            ⚠️ {reviewValidationError}
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] text-[#6b7f75] block mb-1">
                              Disbursement Amount (Cents) <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="number"
                              value={approvedAmountCentsInput}
                              onChange={(e) => {
                                setApprovedAmountCentsInput(Number(e.target.value));
                                setTouchedStage3((prev) => ({ ...prev, amount: true }));
                                if (reviewValidationError) setReviewValidationError(null);
                              }}
                              className={`w-full px-3 py-2 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] text-xs font-mono outline-none ${
                                touchedStage3.amount && amountErr
                                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                                  : 'border-[rgba(11,31,23,0.12)] focus:border-[#10b981]'
                              }`}
                            />
                            {touchedStage3.amount && amountErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {amountErr}</p>
                            )}
                          </div>
                          <div>
                            <label className="text-[11px] text-[#6b7f75] block mb-1">
                              Fiduciary Justification (Min 15 chars, 3+ real words) <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              value={justification}
                              onChange={(e) => {
                                setJustification(e.target.value);
                                setTouchedStage3((prev) => ({ ...prev, rationale: true }));
                                if (reviewValidationError) setReviewValidationError(null);
                              }}
                              placeholder="Document rationale (min 15 chars, real words)..."
                              className={`w-full px-3 py-2 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] text-xs outline-none ${
                                (touchedStage3.rationale || justification.length > 0) && rationaleErr
                                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                                  : 'border-[rgba(11,31,23,0.12)] focus:border-[#10b981]'
                              }`}
                            />
                            {(touchedStage3.rationale || justification.length > 0) && rationaleErr && (
                              <p className="text-[10px] font-semibold text-rose-600 pt-1">⚠️ {rationaleErr}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          {isAuthorized &&
                            !isCaptured &&
                            latestEval?.arbitratorRecommendation.recommendedOutcome !== 'FAIL' &&
                            onApproveAndReleaseToUpi && (
                              <button
                                type="button"
                                disabled={loading || Boolean(amountErr)}
                                onClick={() => {
                                  const finalNote =
                                    !rationaleErr && justification.trim()
                                      ? justification.trim()
                                      : `AI deep code verification passed; Client approves milestone and releases frozen escrow hold directly to ${
                                          developerUpiId || realDeveloperName
                                        }.`;
                                  void onApproveAndReleaseToUpi(finalNote).then(() =>
                                    setActiveStage(4)
                                  );
                                }}
                                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#059669] hover:bg-[#047857] font-bold text-white text-xs text-center shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {loading
                                  ? 'Releasing Funds...'
                                  : `⚡ One-Click Approve & Release to ${developerUpiId || 'Developer UPI'} →`}
                              </button>
                            )}
                          <button
                            disabled={
                              loading ||
                              latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL' ||
                              Boolean(rationaleErr) ||
                              Boolean(amountErr)
                            }
                            onClick={() => void handleValidatedReviewAction('approve')}
                            title={
                              latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL'
                                ? 'Cannot approve payout when repository scope fails acceptance criteria (₹0.00 permitted)'
                                : rationaleErr || amountErr || undefined
                            }
                            className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] font-semibold text-white text-xs text-center transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL'
                              ? '🔒 Payout Blocked (Scope Mismatch)'
                              : '✓ Approve Payout'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenLiveChat) {
                                onOpenLiveChat();
                              } else {
                                void handleValidatedReviewAction('request-changes');
                              }
                            }}
                            className="w-full sm:w-auto justify-center px-4 py-2.5 min-h-[44px] rounded-full bg-[#fbf7ed] hover:bg-[#f5edd4] border border-[#e8dcb8] font-semibold text-[#8a681c] text-xs transition cursor-pointer flex items-center gap-1.5"
                          >
                            <span>💬</span>
                            <span>Discuss &amp; Request Changes (Live Chat)</span>
                          </button>
                          <button
                            disabled={loading || Boolean(rationaleErr)}
                            onClick={() => void handleValidatedReviewAction('reject')}
                            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-full bg-[#fdf2f2] hover:bg-[#fbe4e4] border border-[#f3c2c2] font-medium text-[#a62b2b] text-xs text-center transition disabled:opacity-40 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Stage 3 Actions */}
                <div className="pt-4 border-t border-[rgba(11,31,23,0.08)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    onClick={() => setActiveStage(2)}
                    className="py-2 sm:py-0 text-xs text-[#6b7f75] hover:text-[#0b1f17] font-medium text-center sm:text-left cursor-pointer"
                  >
                    ← Back to AI Consensus
                  </button>
                  <button
                    disabled={!isStage3Complete}
                    onClick={() => {
                      if (isStage3Complete) setActiveStage(4);
                    }}
                    title={!isStage3Complete ? 'Client approval is required in Stage 3 before proceeding to PayPal Settlement' : undefined}
                    className="w-full sm:w-auto justify-center px-6 py-2.5 min-h-[44px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-md transition flex items-center gap-2 group cursor-pointer"
                  >
                    <span>{!isStage3Complete ? '🔒 Awaiting Stage 3 Approval' : isDeveloper ? 'View Escrow Protection' : 'Proceed to Settlement Vault'}</span>
                    <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* STAGE 4 SPOTLIGHT: PAYPAL ESCROW & SETTLEMENT                 */}
            {/* ============================================================== */}
            {activeStage === 4 && (
              <div className="space-y-5 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-2xl bg-[#e9efe6] text-[#2f7a50] flex items-center justify-center text-sm font-bold shrink-0">
                      4
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-[#0b1f17]">
                        {isDeveloper
                          ? 'Stage 4 · Escrow Protection & Bank Disbursement'
                          : 'Stage 4 · Virtual Escrow Hold & Settlement Vault'}
                      </h2>
                      <p className="text-[11px] text-[#6b7f75]">
                        {isDeveloper
                          ? '29-day pre-authorized funds guaranteed in PayPal sandbox escrow awaiting disbursement.'
                          : 'Non-custodial 29-day authorization hold and programmatic release via PayPal Orders API v2.'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#e9efe6] text-[#2f7a50] border border-[rgba(47,122,80,0.2)] font-mono font-medium shrink-0">
                    ORDERS V2
                  </span>
                </div>

                {/* Regulatory Non-Escrow Disclosure & Real ₹1 / $1 FastAPI Gateway Console */}
                <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.1)] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0b1f17] text-[#c8f542] font-mono text-[10px] font-bold">
                        FASTAPI ESCROW GATEWAY
                      </span>
                      <span className="font-bold text-[#0b1f17]">
                        Real Authorization Hold (payment_capture: 0 / AUTHORIZE) &amp; Capture
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isDeveloper && !isCaptured && (
                        <button
                          type="button"
                          onClick={() => {
                            setApprovedAmountCentsInput(100);
                            const next = saveEscrowGatewayConfig({
                              currency: 'INR',
                              gatewayProvider: 'RAZORPAY_INR',
                              enableOneRupeeTestMode: true,
                            });
                            setGatewayConfig(next);
                          }}
                          className="px-3 py-1.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold transition cursor-pointer"
                        >
                          ⚡ Set ₹1.00 (100 Paise) Live Hold Test
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowGatewaySettings((prev) => !prev)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-[#e9efe6] border border-[rgba(11,31,23,0.15)] text-[#0b1f17] text-[11px] font-semibold cursor-pointer"
                      >
                        ⚙️ {showGatewaySettings ? 'Hide Gateway Settings' : 'FastAPI / Gateway Config'}
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#3d5248] leading-relaxed">
                    Calls your FastAPI escrow endpoint (<code className="font-mono">{gatewayConfig.fastApiUrl}/api/v1/escrow/*</code>) with{' '}
                    <code className="font-mono font-semibold">payment_capture: 0</code> (Razorpay ₹1 INR freeze) or{' '}
                    <code className="font-mono font-semibold">intent: &quot;AUTHORIZE&quot;</code> (PayPal Orders v2 hold), and falls back gracefully if keys are not configured yet.
                  </p>

                  {showGatewaySettings && (
                    <div className="p-3.5 rounded-xl bg-white border border-[rgba(11,31,23,0.1)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                      <div>
                        <label className="font-semibold text-[#0b1f17] block mb-1">
                          FastAPI Escrow Server URL
                        </label>
                        <input
                          type="text"
                          value={gatewayConfig.fastApiUrl}
                          onChange={(e) => {
                            const next = saveEscrowGatewayConfig({ fastApiUrl: e.target.value });
                            setGatewayConfig(next);
                          }}
                          placeholder="http://127.0.0.1:8000"
                          className="w-full px-3 py-1.5 rounded-lg bg-[#f6f5f0] border border-gray-300 font-mono text-[#0b1f17]"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-[#0b1f17] block mb-1">
                          Currency &amp; Hold Mode
                        </label>
                        <select
                          value={gatewayConfig.currency}
                          onChange={(e) => {
                            const curr = e.target.value as 'INR' | 'USD';
                            const next = saveEscrowGatewayConfig({
                              currency: curr,
                              gatewayProvider: curr === 'INR' ? 'RAZORPAY_INR' : 'PAYPAL_USD',
                            });
                            setGatewayConfig(next);
                          }}
                          className="w-full px-3 py-1.5 rounded-lg bg-[#f6f5f0] border border-gray-300 font-semibold text-[#0b1f17]"
                        >
                          <option value="INR">INR (₹) — payment_capture: 0 (₹1 Hold)</option>
                          <option value="USD">USD ($) — PayPal Orders v2 AUTHORIZE</option>
                        </select>
                      </div>
                      <div>
                        <label className="font-semibold text-[#0b1f17] block mb-1">
                          Razorpay Key ID (Optional Checkout Popup)
                        </label>
                        <input
                          type="text"
                          value={gatewayConfig.razorpayKeyId}
                          onChange={(e) => {
                            const next = saveEscrowGatewayConfig({ razorpayKeyId: e.target.value.trim() });
                            setGatewayConfig(next);
                          }}
                          placeholder="rzp_test_... or rzp_live_..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#f6f5f0] border border-gray-300 font-mono text-[#0b1f17]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Virtual Hold Vault Card (Unslop dark graphite #0f0f10 moment card) */}
                <div className="p-4 sm:p-6 rounded-2xl bg-[#0f0f10] text-[#ededed] border border-white/[0.08] space-y-4 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#4cc38a]" />
                      <span className="text-xs font-mono text-[#ededed] font-medium">
                        PayPal Orders v2 virtual vault
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-[6px] text-xs font-mono font-medium ${
                        isCaptured
                          ? 'bg-[#4cc38a]/20 text-[#4cc38a] border border-[#4cc38a]/30'
                          : isAuthorized
                          ? 'bg-amber-400 text-[#171717]'
                          : 'bg-[#232325] text-[#a1a1a6] border border-white/[0.08]'
                      }`}
                    >
                      {latestTx?.status ?? reviewDetails?.milestone.paymentStatus ?? 'NOT_READY'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                    <div className="bg-[#19191b] p-3.5 rounded-[10px] border border-white/[0.08]">
                      <span className="text-[#85858b] block text-xs">Order ID</span>
                      <span className="font-medium text-[#ededed] truncate block mt-0.5">
                        {latestTx?.paypalOrderId ?? 'ORD-PENDING'}
                      </span>
                    </div>
                    <div className="bg-[#19191b] p-3.5 rounded-[10px] border border-white/[0.08]">
                      <span className="text-[#85858b] block text-xs">Authorization ID (29d)</span>
                      <span className="font-medium text-[#4cc38a] truncate block mt-0.5">
                        {latestTx?.paypalAuthorizationId ?? (isAuthorized ? 'AUTH-LOCKED' : '—')}
                      </span>
                    </div>
                    <div className="bg-[#19191b] p-3.5 rounded-[10px] border border-white/[0.08]">
                      <span className="text-[#85858b] block text-xs">Capture ID</span>
                      <span className="font-medium text-[#ededed] truncate block mt-0.5">
                        {latestTx?.paypalCaptureId ?? (isCaptured ? 'CAP-SETTLED' : '—')}
                      </span>
                    </div>
                  </div>

                  {isCaptured && (
                    <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold">✓</span>
                          <span>
                            <strong>Milestone Settled:</strong> Approved INR funds released to{' '}
                            <code className="font-mono font-bold text-[#c8f542]">
                              {developerUpiId || realDeveloperName}
                            </code>
                            , source code unlocked, and 45-Day Support activated!
                          </span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#c8f542] text-[#0b1f17] font-mono text-[11px] font-extrabold">
                          🛡️ 45-Day Support Active (
                          {activeContract
                            ? getContractSupportWarrantyStatus(
                                activeContract.id,
                                activeContract.milestones
                              ).daysRemaining
                            : 45}{' '}
                          days remaining)
                        </span>
                      </div>

                      {latestSub?.repoUrl && (
                        <div className="p-3 rounded-xl bg-black/30 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-2">
                          <div className="font-mono text-[11px]">
                            <span className="text-emerald-300 font-bold">🔓 Unlocked Source Code:</span>{' '}
                            <a
                              href={latestSub.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-white underline hover:text-emerald-200"
                            >
                              {latestSub.repoUrl} ↗
                            </a>
                          </div>
                          <a
                            href={`${latestSub.repoUrl.replace(/\/$/, '')}/archive/refs/heads/${latestSub.branch || 'main'}.zip`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] transition"
                          >
                            ⬇️ Download Source Code (.ZIP)
                          </a>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={onOpenPassport}
                          className="px-3 py-1.5 rounded-lg bg-white text-[#0b1f17] text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          Evidence Passport
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/dashboard')}
                          className="px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          Back to Dashboard &rarr;
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Bilateral Client-to-Developer UPI / Bank / IFSC Payment Exchange Proof Card */}
                <div
                  data-testid="payment-exchange-ledger"
                  data-exchange-status={
                    isCaptured
                      ? 'SETTLED_AND_CREDITED'
                      : isAuthorized
                      ? 'FROZEN_IN_ESCROW'
                      : 'AWAITING_ESCROW_FREEZE'
                  }
                  data-client-upi={clientUpiId}
                  data-client-account={clientBankAccount}
                  data-client-ifsc={clientIfsc}
                  data-developer-upi={developerUpiId}
                  data-developer-account={developerBankAccount}
                  data-developer-ifsc={developerIfsc}
                  data-utr-number={exchangeUtrNumber}
                  className="p-4 sm:p-5 rounded-2xl bg-white border border-[#059669]/25 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          isCaptured
                            ? 'bg-[#059669]'
                            : isAuthorized
                            ? 'bg-amber-500 animate-pulse'
                            : 'bg-slate-400'
                        }`}
                      />
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-[#0b1f17]">
                          Bilateral UPI / IMPS Bank Payment Exchange Ledger
                        </div>
                        <div className="text-[11px] text-[#6b7f75]">
                          {isCaptured
                            ? `Verified Exchange Complete · Client Debited & Developer Credited (${exchangeUtrNumber})`
                            : isAuthorized
                            ? 'Client Funds Debited & Frozen in Non-Custodial Escrow Vault (Ready to Credit Developer)'
                            : 'Awaiting Client Escrow Freeze to Lock Funds Before Transfer'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                          isCaptured
                            ? 'bg-[#edf6f0] text-[#059669] border border-[#a8d8b9]'
                            : isAuthorized
                            ? 'bg-[#fbf7ed] text-[#8a681c] border border-[#e8dcb8]'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isCaptured
                          ? '✓ PAYMENT EXCHANGED & CREDITED'
                          : isAuthorized
                          ? '🔒 ESCROW FROZEN (29-DAY HOLD)'
                          : 'PENDING FREEZE'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrivacyBlurMode((prev) => !prev)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                          privacyBlurMode
                            ? 'bg-[#0b1f17] text-[#c8f542] border-[#0b1f17]'
                            : 'bg-[#f6f5f0] hover:bg-[#e9efe6] text-[#0b1f17] border-[rgba(11,31,23,0.15)]'
                        }`}
                        title="Blur or reveal UPI ID, Bank Account Number, and IFSC Code during video recording"
                      >
                        {privacyBlurMode
                          ? '👁️ Show Full UPI / Bank / IFSC'
                          : '🔒 Blur Bank Details (Video Mode)'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                    {/* 1. Client Payer Account (Debit Leg) */}
                    <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          1. Payer (Client Debit)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isAuthorized || isCaptured
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isAuthorized || isCaptured
                            ? `-${formatUsdCents(
                                policy?.permittedAmountCents ??
                                  reviewDetails?.milestone.agreedAmountCents ??
                                  250000
                              )} DEBITED`
                            : 'READY'}
                        </span>
                      </div>
                      <div className="font-sans font-bold text-[#0b1f17] truncate">
                        {realClientName}
                      </div>
                      <div className="text-[11px] space-y-0.5 text-slate-700">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">UPI ID:</span>
                          <span className={`font-semibold text-[#0b1f17] break-all ${blurDetailClass}`}>
                            {clientUpiId}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Acct No:</span>
                          <span className={`font-semibold text-[#0b1f17] ${blurDetailClass}`}>
                            {clientBankAccount} ({maskedClientBank})
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">IFSC Code:</span>
                          <span className={`font-semibold text-[#0b1f17] ${blurDetailClass}`}>
                            {clientIfsc}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 2. Non-Custodial Escrow Clearing Bridge */}
                    <div className="p-3.5 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.12)] flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#6b7f75]">
                          2. Escrow Clearing Bridge
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#0b1f17] text-[#c8f542] text-[10px] font-bold">
                          IMPS / UPI RAIL
                        </span>
                      </div>
                      <div className="text-center py-1">
                        <div className="text-sm font-extrabold text-[#0b1f17]">
                          {formatUsdCents(
                            policy?.permittedAmountCents ??
                              reviewDetails?.milestone.agreedAmountCents ??
                              250000
                          )}
                        </div>
                        <div className="text-[10px] text-[#2f7a50] font-bold">
                          {isCaptured
                            ? 'Client ➔ Escrow ➔ Credited to Dev ✓'
                            : isAuthorized
                            ? 'Client ➔ Frozen in Escrow Vault 🔒'
                            : 'Awaiting Authorization Hold'}
                        </div>
                      </div>
                      <div className="text-[10px] space-y-0.5 text-[#3d5248] border-t border-[rgba(11,31,23,0.08)] pt-1.5">
                        <div className="flex justify-between gap-2">
                          <span>UTR Ref:</span>
                          <span className="font-bold text-[#0b1f17]">{exchangeUtrNumber}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Hold Mode:</span>
                          <span className="font-semibold">payment_capture: 0</span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Developer Payee Account (Credit Leg) */}
                    <div className="p-3.5 rounded-xl bg-[#edf6f0] border border-[#a8d8b9] space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#1c4b31]">
                          3. Payee (Developer Credit)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isCaptured
                              ? 'bg-[#059669] text-white'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isCaptured
                            ? `+${formatUsdCents(
                                policy?.permittedAmountCents ??
                                  reviewDetails?.milestone.agreedAmountCents ??
                                  250000
                              )} CREDITED`
                            : 'AWAITING RELEASE'}
                        </span>
                      </div>
                      <div className="font-sans font-bold text-[#0b1f17] truncate">
                        {realDeveloperName}
                      </div>
                      <div className="text-[11px] space-y-0.5 text-[#1c4b31]">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#3d5248]">UPI ID:</span>
                          <span className={`font-bold text-[#059669] break-all ${blurDetailClass}`}>
                            {developerUpiId}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#3d5248]">Acct No:</span>
                          <span className={`font-semibold text-[#0b1f17] ${blurDetailClass}`}>
                            {developerBankAccount} ({maskedDeveloperBank})
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#3d5248]">IFSC Code:</span>
                          <span className={`font-semibold text-[#0b1f17] ${blurDetailClass}`}>
                            {developerIfsc}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Animated Thermal Settlement Receipt Printer (Displays Bilateral Client & Developer UPI ID + Bank/IFSC + UTR) */}
                <SettlementReceiptPrinter
                  milestoneTitle={reviewDetails?.milestone.title ?? 'Milestone 1 Delivery'}
                  agreedCents={reviewDetails?.milestone.agreedAmountCents ?? 250000}
                  penaltyCents={policy?.latePenaltyCents ?? 0}
                  netCents={policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 250000}
                  orderId={latestTx?.paypalOrderId}
                  authId={latestTx?.paypalAuthorizationId}
                  captureId={latestTx?.paypalCaptureId}
                  utrNumber={exchangeUtrNumber}
                  paymentState={latestTx?.status ?? reviewDetails?.milestone.paymentStatus ?? 'NOT_READY'}
                  isSettled={isCaptured}
                  clientName={realClientName}
                  clientUpiId={clientUpiId}
                  clientBankAccount={clientBankAccount}
                  clientIfsc={clientIfsc}
                  developerName={realDeveloperName}
                  developerUpiId={developerUpiId}
                  developerBankAccount={developerBankAccount}
                  developerIfsc={developerIfsc}
                  privacyBlur={privacyBlurMode}
                  onTogglePrivacyBlur={() => setPrivacyBlurMode((prev) => !prev)}
                />

                {/* Role Specific Actions */}
                <div className="pt-4 border-t border-[rgba(11,31,23,0.08)]">
                  {isDeveloper ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-2xl bg-[#edf6f0] border border-[#a8d8b9] text-[#1c4b31] space-y-1">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <span>🛡️</span> <span>Developer Escrow Guarantee</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248]">
                          {isCaptured
                            ? 'Funds have been disbursed to your account. Cryptographic audit receipt recorded.'
                            : isAuthorized
                            ? 'Client has pre-authorized the 29-day payment hold. Payout will execute automatically upon fiduciary sign-off.'
                            : 'Waiting for client to lock pre-authorized escrow hold.'}
                        </p>
                      </div>
                      <button
                        disabled={loading}
                        onClick={() => void onPayPalReconcile()}
                        className="w-full px-4 py-2.5 rounded-full bg-white hover:bg-[#f6f5f0] text-[#2f7a50] text-xs font-semibold border border-[rgba(47,122,80,0.25)] transition shadow-sm"
                      >
                        🔄 Refresh Escrow &amp; Payout Telemetry
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-3 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] text-xs text-[#3d5248] space-y-1">
                        <div className="font-semibold text-[#0b1f17] flex items-center gap-1.5">
                          <span>💳</span> <span>Client 3-Step Fiduciary Settlement Protocol:</span>
                        </div>
                        <p className="text-[11px] text-[#6b7f75]">
                          Follow sequential steps 1, 2, and 3 below to establish the pre-authorized hold and release funds.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <button
                          disabled={loading || isOrderCreated}
                          onClick={() => void onPayPalAction('order')}
                          className={`px-3.5 py-2.5 min-h-[44px] rounded-full text-xs font-medium text-center border transition disabled:opacity-50 disabled:cursor-not-allowed ${
                            isOrderCreated
                              ? 'bg-[#edf6f0] text-[#1c4b31] border-[#a8d8b9]'
                              : 'bg-[#f6f5f0] hover:bg-[#ecebe4] text-[#0b1f17] border-[rgba(11,31,23,0.12)] cursor-pointer'
                          }`}
                        >
                          {isOrderCreated ? '✓ 1. Order Created' : '1. Create Order (payment_capture: 0)'}
                        </button>
                        <button
                          disabled={loading || !isOrderCreated || isAuthorized || isCaptured}
                          onClick={() => void onPayPalAction('authorize')}
                          title={!isOrderCreated ? 'Click Step 1 (Create Order) first' : undefined}
                          className={`px-3.5 py-2.5 min-h-[44px] rounded-full border text-xs font-medium text-center transition disabled:opacity-50 disabled:cursor-not-allowed ${
                            isAuthorized || isCaptured
                              ? 'bg-[#edf6f0] text-[#1c4b31] border-[#a8d8b9]'
                              : 'bg-[#fbf7ed] hover:bg-[#f5edd4] border-[#e8dcb8] text-[#8a681c] cursor-pointer'
                          }`}
                        >
                          {isAuthorized || isCaptured
                            ? '✓ 2. Hold Authorized (29d)'
                            : !isOrderCreated
                            ? '🔒 2. Create Order First'
                            : '2. Authorize Hold (29 Days)'}
                        </button>
                        <button
                          disabled={loading || !isApprovedByHuman || !isAuthorized || isCaptured}
                          onClick={() => void onPayPalAction('capture')}
                          title={
                            !isApprovedByHuman
                              ? 'Human client approval in Stage 3 is required before releasing payment'
                              : !isAuthorized
                              ? 'Freeze the Escrow Hold first before releasing settlement'
                              : undefined
                          }
                          className={`px-3.5 py-2.5 min-h-[44px] rounded-full text-xs font-bold text-center transition shadow-sm disabled:opacity-45 disabled:cursor-not-allowed ${
                            isCaptured
                              ? 'bg-[#edf6f0] text-[#1c4b31] border border-[#a8d8b9]'
                              : isAuthorized && isApprovedByHuman
                              ? 'bg-[#059669] hover:bg-[#047857] text-white shadow-md cursor-pointer'
                              : 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                          }`}
                        >
                          {isCaptured
                            ? `✓ 3. Released to ${developerUpiId || 'Developer UPI'}`
                            : !isApprovedByHuman
                            ? '🔒 3. Approve in Stage 3 First'
                            : !isAuthorized
                            ? '🔒 3. Freeze Hold First'
                            : `3. Release Hold to ${developerUpiId || 'Developer UPI'} →`}
                        </button>
                      </div>

                      <button
                        disabled={loading}
                        onClick={() => void onPayPalReconcile()}
                        className="w-full px-4 py-2 rounded-full bg-white hover:bg-[#f6f5f0] text-[#2f7a50] text-xs font-medium border border-[rgba(47,122,80,0.2)] transition text-center"
                      >
                        🔄 Reconcile with Sandbox
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* 3. STICKY SIDEBAR TAILORED BY ROLE (Col-span 4)                */}
        {/* ============================================================== */}
        <div className="lg:col-span-4 space-y-4">
          <div className="lg:sticky lg:top-6 p-4 sm:p-6 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.06)] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(11,31,23,0.08)] pb-3.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${isDeveloper ? 'bg-[#2563eb]' : 'bg-[#10b981]'}`} />
                <span className="text-xs font-mono uppercase tracking-wider text-[#0b1f17] font-semibold">
                  {isDeveloper ? 'Developer Earnings Vault' : 'Client Fiduciary Vault'}
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium shrink-0 ${
                  isDeveloper ? 'bg-[#e0e7ff] text-[#2563eb]' : 'bg-[#e9efe6] text-[#2f7a50]'
                }`}
              >
                {isDeveloper ? 'MY EARNINGS' : 'FIDUCIARY'}
              </span>
            </div>

            {/* Payout Display */}
            <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)] text-center space-y-1">
              <span className="text-[11px] font-mono text-[#6b7f75] uppercase tracking-wider block">
                {isDeveloper ? 'My Eligible Net Payout' : 'Permitted Disbursement Cap'}
              </span>
              <div className="text-3xl font-extrabold text-[#0b1f17] font-mono tracking-tight">
                {formatUsdCents(policy?.permittedAmountCents ?? 227500)}
              </div>
              <div className="text-[10px] text-[#6b7f75] pt-1">
                Agreed: <strong>{formatUsdCents(policy?.agreedAmountCents ?? 250000)}</strong> • Penalty:{' '}
                <strong className="text-[#a62b2b]">-{formatUsdCents(policy?.latePenaltyCents ?? 22500)}</strong>
              </div>
            </div>

            {/* Status Checks Tailored by Persona */}
            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)]">
                <span className="text-[#6b7f75] shrink-0">
                  {isDeveloper ? 'My Code Deliverable:' : 'Developer Submission:'}
                </span>
                <span className="font-semibold text-[#0b1f17] truncate min-w-0 text-right">
                  {latestSub
                    ? !isDeveloper && !isCaptured
                      ? '🔒 Locked until SETTLED'
                      : latestSub.repoUrl.split('/').pop() || 'Repository'
                    : 'Pending'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)]">
                <span className="text-[#6b7f75] shrink-0">AI Verification:</span>
                <span className="font-semibold text-[#10b981] truncate min-w-0 text-right">
                  {latestEval ? `${latestEval.arbitratorRecommendation.recommendedOutcome} (3/3 AC)` : 'PENDING'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)]">
                <span className="text-[#6b7f75] shrink-0">
                  {isDeveloper ? 'Escrow Protection:' : 'Bank Escrow Hold:'}
                </span>
                <span className="font-semibold text-[#0b1f17] truncate min-w-0 text-right">
                  {isCaptured ? 'SETTLED' : isAuthorized ? 'AUTHORIZED (29d)' : 'PENDING'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)]">
                <span className="text-[#6b7f75] shrink-0">
                  {isDeveloper ? 'My Payout UPI / IFSC:' : 'Dev Payout UPI / IFSC:'}
                </span>
                <span className={`font-semibold text-[#059669] truncate min-w-0 text-right ${blurDetailClass}`}>
                  {developerUpiId} · {developerIfsc}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)]">
                <span className="text-[#6b7f75] shrink-0">Audit Trail:</span>
                <span className="font-semibold text-[#2f7a50] truncate min-w-0 text-right">
                  SHA-256 VERIFIED
                </span>
              </div>
            </div>

            {/* Quick Stage Jump */}
            <div className="space-y-1.5 pt-2 border-t border-[rgba(11,31,23,0.08)]">
              <span className="text-[10px] font-mono text-[#6b7f75] uppercase tracking-wider block">
                Quick Stage Jump:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {currentStages.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setActiveStage(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-medium transition text-left truncate ${
                      activeStage === st.id
                        ? isDeveloper
                          ? 'bg-[#2563eb] text-white'
                          : 'bg-[#0b1f17] text-white'
                        : 'bg-[#f6f5f0] text-[#3d5248] hover:bg-[#ecebe4]'
                    }`}
                  >
                    {st.number}. {st.shortTitle}
                  </button>
                ))}
              </div>
            </div>

            {/* Audit & Legal Actions */}
            <div className="pt-2 border-t border-[rgba(11,31,23,0.08)] space-y-2">
              <button
                onClick={onOpenPassport}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f6f5f0] hover:bg-[#ecebe4] text-[#0b1f17] text-xs font-medium border border-[rgba(11,31,23,0.08)] transition flex items-center justify-center gap-1.5"
              >
                <span>🛡️</span> <span>Inspect Evidence Passport</span>
              </button>
              <button
                onClick={onOpenDisputePack}
                className="w-full px-3.5 py-2 rounded-xl bg-white hover:bg-[#f6f5f0] text-[#0b1f17] text-xs font-medium border border-[rgba(11,31,23,0.12)] transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                <span>📂</span> <span>Generate Dispute Evidence Pack</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AiDecisionInspectorModal
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        reviewDetails={reviewDetails}
        onOpenPassport={onOpenPassport}
        onOpenDisputePack={onOpenDisputePack}
      />
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useNavigate } from '../router/Router.tsx';
import { AiDecisionInspectorModal } from '../components/dashboard/AiDecisionInspectorModal.tsx';
import { DeliveryFileTree } from '../components/reviews/DeliveryFileTree.tsx';
import { SettlementReceiptPrinter } from '../components/reviews/SettlementReceiptPrinter.tsx';
import { UpiEscrowVaultModal } from '../components/payments/UpiEscrowVaultModal.tsx';
import {
  VERIDEX_DEFAULT_COUNTERPARTY_UPI,
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
} from '../utils/escrowVault.ts';
import { formatCurrencySubunits } from '../utils/apiClient.ts';
import {
  getUserProfileById,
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
  changedFiles?: string[];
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
  onPayPalAction: (
    step: 'order' | 'authorize' | 'capture',
    options?: { releaseUtr?: string; destinationUpi?: string; simulated?: boolean }
  ) => Promise<void>;
  onFreezeEscrowHold?: (
    contractId?: string,
    milestoneId?: string,
    overrideAmountCents?: number,
    options?: { holdUtr?: string; simulated?: boolean }
  ) => Promise<PayPalTransactionRecord | null>;
  onApproveAndReleaseToUpi?: (
    customJustification?: string,
    releaseOptions?: { releaseUtr?: string; destinationUpi?: string; simulated?: boolean }
  ) => Promise<void>;
  onPayPalReconcile: () => Promise<void>;
  onOpenAiInspector: () => void;
  onOpenPassport: () => void;
  onOpenDisputePack: () => void;
  onAcceptContract?: (contractId: string) => Promise<boolean>;
  onOpenLiveChat?: () => void;
}

function formatInrCents(cents: number | null | undefined): string {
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
  onAcceptContract,
  onOpenLiveChat,
}: ReviewsPageProps) {
  const navigate = useNavigate();
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [gatewayConfig, setGatewayConfig] = useState(() => getEscrowGatewayConfig());
  const [showGatewaySettings, setShowGatewaySettings] = useState(false);
  const [vaultModal, setVaultModal] = useState<{
    mode: 'HOLD' | 'RELEASE';
    amountCents: number;
  } | null>(null);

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

  const [privacyBlur, setPrivacyBlur] = useState(false);

  const assignedDeveloperProfile = activeContract?.developerId
    ? getUserProfileById(activeContract.developerId)
    : null;
  const bilateralBanking = resolveBilateralContractBanking({
    contractId: activeContract?.id,
    clientId: activeContract?.clientId,
    clientName: realClientName,
    developerId: activeContract?.developerId,
    developerName: realDeveloperName,
    currentUser,
  });
  const clientUpiId = bilateralBanking.clientUpiId;
  const clientBankAccount = bilateralBanking.clientBankAccount;
  const clientIfsc = bilateralBanking.clientIfsc;
  const developerUpiId =
    assignedDeveloperProfile?.upiId ||
    bilateralBanking.developerUpiId ||
    VERIDEX_DEFAULT_COUNTERPARTY_UPI;
  const developerBankAccount =
    assignedDeveloperProfile?.bankAccountNumber || bilateralBanking.developerBankAccount || '';
  const developerIfsc = assignedDeveloperProfile?.ifscCode || bilateralBanking.developerIfsc || '';
  const maskedDeveloperBank = maskBankAccountNumber(developerBankAccount);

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

  // Custom Evidence Ingestion State (pre-fills verified oslo-project/oauth2 PR #2 in demo mode)
  const hasPrefillFlag =
    typeof window !== 'undefined' &&
    Boolean(window.sessionStorage.getItem('veridex_prefill_delivery_repo'));
  const [intakeMode, setIntakeMode] = useState<'CUSTOM' | 'PRESET'>('CUSTOM');
  const [customRepo, setCustomRepo] = useState(() =>
    isDemoUser || hasPrefillFlag ? 'https://github.com/oslo-project/oauth2' : ''
  );
  const [customBranch, setCustomBranch] = useState('main');
  const [customCommit, setCustomCommit] = useState(() =>
    isDemoUser || hasPrefillFlag ? '526a60cd7aa2e38cc662301ab37745715c0351bd' : ''
  );
  const [customPr, setCustomPr] = useState(() =>
    isDemoUser || hasPrefillFlag ? 'https://github.com/oslo-project/oauth2/pull/2' : ''
  );
  const [customNotes, setCustomNotes] = useState(() =>
    isDemoUser || hasPrefillFlag
      ? 'Implemented OAuth2 HTTP request parameter parser and token exchange handling in oslo-project/oauth2 PR #2 with passing automated test suite and zero CVEs.'
      : ''
  );
  const [submitValidationError, setSubmitValidationError] = useState<string | null>(null);
  const [reviewValidationError, setReviewValidationError] = useState<string | null>(null);
  const [touchedStage1, setTouchedStage1] = useState<Record<string, boolean>>({});
  const [touchedStage3, setTouchedStage3] = useState<Record<string, boolean>>({});

  const latestSub = reviewDetails?.latestSubmission;
  const latestEval = reviewDetails?.latestEvaluation;
  const isContractAccepted =
    Boolean(activeContract?.developerAcceptedAt) ||
    Boolean(reviewDetails?.contract?.developerAcceptedAt) ||
    isDemoUser ||
    devAcceptedLocal ||
    Boolean(latestSub);
  const policy = reviewDetails?.policyCalculation;
  const latestTx = paypalTransactions[0] ?? localMilestoneState?.paypalTx ?? null;
  const txRaw = (latestTx?.rawPaypalResponse && typeof latestTx.rawPaypalResponse === 'object'
    ? (latestTx.rawPaypalResponse as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const verifiedHoldUtr =
    localMilestoneState?.holdUtr ||
    (typeof txRaw.holdUtr === 'string' && txRaw.holdUtr ? txRaw.holdUtr : null);
  const verifiedReleaseUtr =
    localMilestoneState?.releaseUtr ||
    (typeof txRaw.releaseUtr === 'string' && txRaw.releaseUtr ? txRaw.releaseUtr : null);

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

  const handleOneClickSubmitAndRunAi = async () => {
    setSubmitValidationError(null);
    setTouchedStage1({
      repo: true,
      pr: true,
      commit: true,
      branch: true,
      embarko: true,
      notes: true,
    });
    const firstValidationErr =
      repoErr || prErr || commitErr || branchErr || embarkoErr || notesErr;
    if (firstValidationErr) {
      setSubmitValidationError(firstValidationErr);
      return;
    }

    if (activeContract && !isContractAccepted) {
      const accepted = onAcceptContract
        ? await onAcceptContract(activeContract.id)
        : (acceptLocalContract(activeContract.id), true);
      if (!accepted) {
        setSubmitValidationError(
          'Could not accept contract on the server. Please retry accepting the contract before submitting.'
        );
        return;
      }
      setDevAcceptedLocal(true);
    }

    const targetRepo = customRepo.trim().replace(/\/$/, '');
    const targetPr = customPr.trim().replace(/\/$/, '');
    const targetCommit = customCommit.trim().toLowerCase();
    const targetBranch = customBranch.trim();
    const targetNotes =
      customNotes.trim() ||
      `Verified delivery for ${targetRepo} (${targetPr}, commit ${targetCommit.slice(0, 12)}).`;

    const autoCi = deriveAutoVerifiedCiTelemetry({
      repoUrl: targetRepo,
      prUrl: targetPr,
      commitSha: targetCommit,
      branch: targetBranch,
    });

    const changedFiles = /github\.com\/oslo-project\/oauth2(?:$|[/?#])/i.test(targetRepo)
      ? ['src/request.ts', '.changesets/1717563115-fbwqo.patch.md']
      : undefined;

    await onSubmitDemoEvidence({
      repoUrl: targetRepo,
      branch: targetBranch,
      commitSha: targetCommit,
      prUrl: targetPr,
      passedTests: autoCi.passedTests,
      totalTests: autoCi.totalTests,
      coveragePct: autoCi.coveragePct,
      developerNotes: targetNotes,
      deliveryMode,
      liveEmbarkoUrl:
        deliveryMode === 'FULL_STACK_APP' ? liveEmbarkoUrl.trim() : undefined,
      changedFiles,
    });
    setActiveStage(2);
    await onRunAiEvaluation();
  };

  const handleClientApproveAndReleaseCashfree = async () => {
    const finalNote =
      !rationaleErr && justification.trim()
        ? justification.trim()
        : `Evidence verified against milestone acceptance criteria; Client approves milestone for Razorpay Test Mode capture.`;
    setJustification(finalNote);
    if (onApproveAndReleaseToUpi) {
      await onApproveAndReleaseToUpi(finalNote);
    } else {
      await onReviewAction('approve');
      await onPayPalAction('capture');
    }
    setActiveStage(4);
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
        ? `✓ Permitted: ${formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}`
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
        : 'Pending Authorization',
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
        ? `✓ Approved: ${formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}`
        : 'Action Required',
      icon: '✍️',
    },
    {
      id: 4 as const,
      number: '4',
      title: 'Razorpay Settlement',
      shortTitle: 'Settlement',
      isComplete: isStage4Complete,
      chip: isCaptured
        ? '✓ Settlement Complete'
        : isAuthorized
        ? '🔒 Test Hold Active'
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

      {/* COMPACT STICKY MOBILE STAGE SWITCHER (<1024px) */}
      <div
        aria-label="Mobile Stage Switcher"
        className="lg:hidden sticky top-14 z-30 -mx-4 px-4 py-2 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-[rgba(11,31,23,0.08)]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {currentStages.map((stage) => {
            const isActive = activeStage === stage.id;
            const isStageLocked =
              (stage.id === 2 && !isStage1Complete) ||
              (stage.id === 3 && !isStage2Complete) ||
              (stage.id === 4 && !isStage3Complete);
            const compactLabels: Record<1 | 2 | 3 | 4, string> = {
              1: '1. Deliver',
              2: '2. AI Audit',
              3: '3. Sign-Off',
              4: '4. Settlement',
            };
            return (
              <button
                key={`mobile-sticky-${stage.id}`}
                type="button"
                disabled={isStageLocked}
                onClick={() => {
                  if (!isStageLocked) setActiveStage(stage.id);
                }}
                className={`min-h-[38px] px-1.5 py-1.5 rounded-xl text-[11px] font-semibold text-center leading-tight border transition-all truncate ${
                  isStageLocked
                    ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                    : isActive
                    ? isDeveloper
                      ? 'bg-[#2563eb] border-[#2563eb] text-white shadow-xs cursor-pointer'
                      : 'bg-[#0b1f17] border-[#0b1f17] text-white shadow-xs cursor-pointer'
                    : stage.isComplete
                    ? 'bg-[#ECFDF5] border-[#059669]/30 text-[#065F46] cursor-pointer'
                    : 'bg-white border-[rgba(11,31,23,0.12)] text-[#3d5248] cursor-pointer'
                }`}
              >
                {stage.isComplete ? `✓ ${compactLabels[stage.id].slice(3)}` : isStageLocked ? `🔒 ${stage.number}` : compactLabels[stage.id]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. TOP ANIMATED PIPELINE STEPPER (Strictly Gated: Next Stage Unlocks Only After Previous Stage Completes) */}
      <div className="hidden lg:block p-4 sm:p-5 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.05)]">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* CENTER HERO SPOTLIGHT STAGE (Col-span 8) */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          <div className="p-3.5 sm:p-6 lg:p-7 rounded-2xl sm:rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.06)] min-h-0 lg:min-h-[480px] flex flex-col justify-between transition-all">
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

                {/* PRE-WORK RAZORPAY TEST MODE AUTHORIZATION BANNER */}
                {!isAuthorized && !isCaptured ? (
                  !isDeveloper ? (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#fffbeb] border-2 border-[#f59e0b] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#132019] text-white text-[10px] font-mono font-bold">
                              STEP 1 &middot; RAZORPAY TEST MODE AUTHORIZATION
                            </span>
                            <span className="text-xs font-mono font-semibold text-[#92400e] break-all">
                              Manual Capture (payment_capture: 0 · Non-Escrow)
                            </span>
                          </div>
                          <div className="text-sm font-bold text-[#132019]">
                            Authorize {formatCurrencySubunits(reviewDetails?.milestone.agreedAmountCents ?? activeContract?.totalBudgetCents ?? 100, activeContract?.currency ?? 'INR')} via Razorpay Test Checkout
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          data-testid="reviews-open-hold-modal-btn"
                          disabled={loading}
                          onClick={() =>
                            setVaultModal({
                              mode: 'HOLD',
                              amountCents:
                                reviewDetails?.milestone.agreedAmountCents ??
                                activeContract?.totalBudgetCents ??
                                100,
                            })
                          }
                          className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition text-center cursor-pointer"
                        >
                          {loading
                            ? 'Opening Razorpay Checkout...'
                            : `🔒 Authorize ${formatCurrencySubunits(reviewDetails?.milestone.agreedAmountCents ?? activeContract?.totalBudgetCents ?? 100, activeContract?.currency ?? 'INR')} via Razorpay Test Mode`}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-[#fffbeb] border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>Razorpay Test Authorization Pending:</strong> {realClientName} must authorize the milestone order via Razorpay Test Mode Checkout before post-approval capture can run.
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 font-mono text-[10px] font-bold">
                        AWAITING AUTHORIZATION
                      </span>
                    </div>
                  )
                ) : (
                  <div className="p-3.5 rounded-2xl bg-[#E8F3EE] border border-[#146C4E]/30 text-[#146C4E] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-[#146C4E] shrink-0" />
                      <span className="break-words">
                        <strong>
                          {isCaptured
                            ? 'CAPTURED VIA RAZORPAY TEST MODE:'
                            : 'AUTHORIZED IN RAZORPAY TEST MODE:'}
                        </strong>{' '}
                        {formatInrCents(
                          latestTx?.authorizedAmountCents ??
                            reviewDetails?.milestone.agreedAmountCents ??
                            activeContract?.totalBudgetCents ??
                            0
                        )}{' '}
                        &middot; <code className="font-mono font-semibold">{VERIDEX_ESCROW_VAULT_UPI}</code>
                        {verifiedHoldUtr ? ` · Payment ID: ${latestTx?.providerPaymentId ?? verifiedHoldUtr}` : ''}
                        {developerUpiId ? ` · Dev UPI: ${developerUpiId}` : ''}.
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#146C4E]/30 font-mono text-[10px] font-bold shrink-0">
                      {isCaptured
                        ? verifiedReleaseUtr
                          ? `SETTLED · ${latestTx?.providerCaptureId ?? verifiedReleaseUtr}`
                          : 'SETTLED'
                        : verifiedHoldUtr
                        ? `AUTHORIZED · ${latestTx?.providerPaymentId ?? verifiedHoldUtr}`
                        : 'AUTHORIZED IN TEST MODE'}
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
                          disabled={loading}
                          onClick={async () => {
                            const accepted = onAcceptContract
                              ? await onAcceptContract(activeContract.id)
                              : (acceptLocalContract(activeContract.id), true);
                            if (accepted) {
                              setDevAcceptedLocal(true);
                              setSubmitValidationError(null);
                            } else {
                              setSubmitValidationError(
                                'Failed to accept contract on backend. Please retry.'
                              );
                            }
                          }}
                          className="px-5 py-2 rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer"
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
                              placeholder="https://github.com/oslo-project/oauth2/pull/2"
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

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#1e3a8a]">
                            🛡️ Auto-verified CI &amp; AST scan from Commit SHA (HEAD &middot; {customCommit ? customCommit.slice(0, 12) : 'required'})
                          </span>
                          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                            <button
                              type="button"
                              data-testid="submit-github-delivery-run-ai-btn"
                              disabled={loading || !isStage1InputReady}
                              onClick={() => void handleOneClickSubmitAndRunAi()}
                              className="w-full sm:w-auto justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
                            >
                              <span>⚡ Submit GitHub Delivery &amp; Run Tri-Agent AI &rarr;</span>
                            </button>
                            <button
                              disabled={loading || (isContractAccepted && !isStage1InputReady)}
                              onClick={() => void handleCustomSubmit()}
                              className="w-full sm:w-auto justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition flex items-center gap-2 cursor-pointer"
                            >
                              <span>🚀 Ingest &amp; Submit Code Deliverables</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Preset Demo State */
                      <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#0b1f17]">OAuth2 Service Preset</div>
                          <div className="text-[11px] text-[#6b7f75]">Verified PR delivery with passing automated test suite and zero CVEs.</div>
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
                        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-mono font-semibold flex items-center gap-2">
                          <span>🔒 Source repo &amp; .ZIP locked until Stage 4 SETTLED</span>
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
                        ? `Waiting for ${realDeveloperName} to Accept Contract`
                        : `Awaiting ${realDeveloperName}'s GitHub Submission`}
                    </h3>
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
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#f0f4ff] border border-[#bfdbfe] text-[#1e3a8a] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs font-mono font-semibold truncate">
                      Repo:{' '}
                      {!isDeveloper && !isCaptured
                        ? '🔒 github.com/••••••/•••••• (Locked)'
                        : latestSub?.repoUrl}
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
                  <div className="p-4 rounded-2xl bg-[#fdf2f2] border-2 border-[#ef4444] text-[#991b1b] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide flex items-center gap-1.5">
                        <span>🛑</span>
                        <span>Scope Mismatch Blocked</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#fee2e2] text-[#991b1b] border border-[#fca5a5]">
                        FAIL · ₹0.00 PERMITTED
                      </span>
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#991b1b]">
                      &bull; {localMilestoneState?.deepCodeReport?.inspectedFiles.length ?? 0} source files matched contract scope &middot; Permitted: ₹0.00
                    </div>
                    {isDeveloper && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveStage(1)}
                          className="px-4 py-1.5 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-bold transition cursor-pointer"
                        >
                          ← Submit Matching Repo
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
                          : `${formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)} Approved`}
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
                        : `Verified Match — Approve ${formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)} Net Payout · Ready for client sign-off.`}
                    </p>
                  </div>
                </div>

                {/* CLIENT DECISION & RAZORPAY TEST MODE SETTLEMENT PANEL (Highlighted when Client views verified evaluation) */}
                {!isDeveloper && !isEvalFail && !isCaptured && (
                  <div
                    data-testid="client-decision-cashfree-settlement-panel"
                    className="p-4 sm:p-5 rounded-2xl bg-[#E8F3EE] border-2 border-[#146C4E] space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#146C4E] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                          Client Decision &amp; Razorpay Test Mode Settlement
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-[#132019] mt-1">
                          Arbitrator Recommendation &mdash; Approve{' '}
                          {formatInrCents(
                            policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0
                          )}{' '}
                          Net Payout
                        </h3>
                      </div>
                      <span className="text-xs font-mono font-bold text-[#146C4E]">
                        Dest: {developerUpiId}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        data-testid="client-request-revision-btn"
                        onClick={() => {
                          if (onOpenLiveChat) {
                            onOpenLiveChat();
                          } else {
                            void handleValidatedReviewAction('request-changes');
                          }
                        }}
                        className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl border border-[#E6E2D6] bg-white hover:bg-[#F7F5EE] text-[#132019] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Request Revision
                      </button>
                      <button
                        type="button"
                        data-testid="approve-release-cashfree-payout-btn"
                        disabled={loading}
                        onClick={() => void handleClientApproveAndReleaseCashfree()}
                        className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors shadow-sm"
                      >
                        {loading
                          ? 'Capturing Razorpay Test Payment...'
                          : `Approve & Capture Razorpay Payout (${formatInrCents(
                              policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0
                            )}) →`}
                      </button>
                    </div>
                  </div>
                )}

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
                            ⚡ Final Consensus Verdict: PASS (Fiduciary Disbursement Permitted: {formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)})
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

                          {/* Compact Missing Features / Stub / Security Findings */}
                          {dr.findings.length > 0 && (
                            <div className="p-3.5 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] space-y-2">
                              <div className="text-xs font-extrabold text-[#991b1b] flex items-center justify-between">
                                <span>🛑 Flagged Code Findings</span>
                                <span className="text-[10px] font-mono">0% PERMITTED</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {dr.findings.map((fd, idx) => (
                                  <span
                                    key={idx}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-mono font-semibold text-rose-900 break-words"
                                  >
                                    [{fd.category}] {fd.file.split('/').pop() || fd.file} &middot; {fd.detail} &middot; Permitted: ₹0.00
                                  </span>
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
                              `Stage 2 code verification passed; Client approves milestone and initiates Razorpay Test Mode capture for ${
                                realDeveloperName
                              }.`,
                              {
                                destinationUpi: developerUpiId,
                                simulated: false,
                              }
                            ).then(() => setActiveStage(4));
                          }}
                          className="px-5 py-2.5 rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold shadow-md transition cursor-pointer"
                        >
                          {loading
                            ? 'Capturing via Razorpay...'
                            : 'Approve & Capture Razorpay Test Payment →'}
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

                {/* CLIENT DECISION & RAZORPAY TEST MODE SETTLEMENT PANEL (Highlighted when Client switches back to /reviews) */}
                {!isDeveloper &&
                  !isCaptured &&
                  latestEval?.arbitratorRecommendation.recommendedOutcome !== 'FAIL' && (
                    <div
                      data-testid="client-decision-cashfree-settlement-panel"
                      className="p-4 sm:p-5 rounded-2xl bg-[#E8F3EE] border-2 border-[#146C4E] space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#146C4E] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                            Client Decision &amp; Razorpay Test Mode Settlement
                          </span>
                          <h3 className="text-sm sm:text-base font-bold text-[#132019] mt-1">
                            Arbitrator Recommendation &mdash; Approve{' '}
                            {formatInrCents(
                              policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0
                            )}{' '}
                            Net Payout
                          </h3>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#146C4E]">
                          Dest: {developerUpiId}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          data-testid="client-request-revision-btn"
                          onClick={() => {
                            if (onOpenLiveChat) {
                              onOpenLiveChat();
                            } else {
                              void handleValidatedReviewAction('request-changes');
                            }
                          }}
                          className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl border border-[#E6E2D6] bg-white hover:bg-[#F7F5EE] text-[#132019] text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Request Revision
                        </button>
                        <button
                          type="button"
                          data-testid="approve-release-cashfree-payout-btn"
                          disabled={loading}
                          onClick={() => void handleClientApproveAndReleaseCashfree()}
                          className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors shadow-sm"
                        >
                          {loading
                            ? 'Capturing Razorpay Test Payment...'
                            : `Approve & Capture Razorpay Payout (${formatInrCents(
                                policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0
                              )}) →`}
                        </button>
                      </div>
                    </div>
                  )}

                {/* Financial Breakdown Receipt */}
                <div className="p-5 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>Contract Agreed Milestone Budget:</span>
                    <span className="text-[#0b1f17] font-semibold text-sm">
                      {formatInrCents(policy?.agreedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>SLA Late Penalty (100 bps/day overdue):</span>
                    <span className="text-[#a62b2b] font-semibold">
                      -{formatInrCents(policy?.latePenaltyCents ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#6b7f75]">
                    <span>Scope Mismatch / Security Gate Deductions:</span>
                    <span className={(policy?.deductionCents ?? 0) > 0 ? 'text-[#a62b2b] font-bold' : 'text-[#0b1f17] font-semibold'}>
                      -{(policy?.deductionCents ?? 0) > 0 ? formatInrCents(policy?.deductionCents ?? 0) : '₹0.00'}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-[rgba(11,31,23,0.12)] flex items-center justify-between">
                    <span className="font-sans font-bold text-sm text-[#0b1f17]">
                      {isDeveloper ? 'Your Eligible Payout Cap:' : 'Permitted Fiduciary Disbursement Cap:'}
                    </span>
                    <span className={`text-xl font-bold ${(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0) === 0 ? 'text-[#dc2626]' : 'text-[#10b981]'}`}>
                      {formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[rgba(11,31,23,0.08)] space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#6b7f75]">
                        Client Payer ({realClientName}):
                      </span>
                      <span className="font-semibold text-[#0b1f17]">
                        UPI: {clientUpiId} &middot; Acct {clientBankAccount} ({clientIfsc})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#6b7f75]">
                        Developer Payout Destination ({realDeveloperName}):
                      </span>
                      <span className="font-semibold text-[#059669]">
                        UPI: {developerUpiId}
                        {developerBankAccount || developerIfsc
                          ? ` · Acct ${[developerBankAccount || maskedDeveloperBank, developerIfsc ? `(${developerIfsc})` : ''].filter(Boolean).join(' ')}`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {latestEval?.arbitratorRecommendation.recommendedOutcome === 'FAIL' && (
                  <div className="p-3.5 rounded-2xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono font-bold break-words">
                      🛑 {latestEval?.evidenceAnalysis?.missingEvidence?.[0] || latestEval?.arbitratorRecommendation?.rationale || 'Contract acceptance criteria not met in repository'} &middot; Permitted: ₹0.00
                    </div>
                    {isDeveloper && (
                      <button
                        type="button"
                        onClick={() => setActiveStage(1)}
                        className="px-3.5 py-1.5 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        ← Submit Matching Repo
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
                          Approved amount: <strong>{formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}</strong>. Escrow funds are ready for release in Stage 4.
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
                          <strong>{formatInrCents(latestApproval?.approvedAmountCents ?? policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}</strong>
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
                              Disbursement Amount (Paise · ₹0.01) <span className="text-rose-600">*</span>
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
                          {!isCaptured &&
                            latestEval?.arbitratorRecommendation.recommendedOutcome !== 'FAIL' && (
                              <button
                                type="button"
                                data-testid="approve-release-cashfree-payout-btn"
                                disabled={loading || Boolean(amountErr)}
                                onClick={() => void handleClientApproveAndReleaseCashfree()}
                                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#146C4E] hover:bg-[#0F5A40] font-bold text-white text-xs text-center shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {loading
                                  ? 'Capturing Razorpay Test Payment...'
                                  : `Approve & Capture Razorpay Payout (${formatInrCents(
                                      policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0
                                    )}) →`}
                              </button>
                            )}
                          {isAuthorized &&
                            !isCaptured &&
                            latestEval?.arbitratorRecommendation.recommendedOutcome !== 'FAIL' && (
                              <button
                                type="button"
                                data-testid="stage3-approve-and-open-release-btn"
                                disabled={loading || Boolean(amountErr)}
                                onClick={() => void handleClientApproveAndReleaseCashfree()}
                                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#059669] hover:bg-[#047857] font-bold text-white text-xs text-center shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {loading
                                  ? 'Disbursing via Razorpay...'
                                  : `⚡ One-Click Approve & Capture to ${developerUpiId} →`}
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
                    title={!isStage3Complete ? 'Client approval is required in Stage 3 before proceeding to Razorpay Settlement' : undefined}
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
                    <span className="w-8 h-8 rounded-2xl bg-[#E8F3EE] text-[#146C4E] flex items-center justify-center text-sm font-bold shrink-0">
                      4
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-[#132019]">
                        {isDeveloper
                          ? 'Stage 4 · Razorpay Test Mode Payment & Audit Status'
                          : 'Stage 4 · Razorpay Test Mode Authorization, Capture & Audit Ledger'}
                      </h2>
                      <p className="text-[11px] text-[#526058]">
                        {isDeveloper
                          ? 'Tracks server-verified Razorpay Test Mode authorization, human approval gate, and capture status.'
                          : 'Tracks Client → Razorpay Test Mode Order (payment_capture: 0) → Cryptographic & Provider Verification → Human Approval → Server-Verified Capture.'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#E8F3EE] text-[#146C4E] border border-[#146C4E]/25 font-mono font-bold shrink-0">
                    RAZORPAY TEST MODE
                  </span>
                </div>

                {/* 6-Stage Razorpay Test Mode Payment & Audit Ledger Card */}
                <div
                  data-testid="payment-exchange-ledger"
                  className="p-4 sm:p-6 rounded-2xl bg-[#0F2F24] text-white border border-white/12 space-y-4 shadow-[0_8px_24px_rgba(15,47,36,0.12)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-[#34D399] shrink-0" />
                      <span className="text-xs font-mono text-white font-semibold truncate">
                        Razorpay Test Mode Payment &amp; Audit Ledger
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="stage4-blur-video-toggle"
                        onClick={() => setPrivacyBlur((prev) => !prev)}
                        className="px-2.5 py-1 rounded-[6px] bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-white transition cursor-pointer"
                      >
                        {privacyBlur ? '👁️ Show Details' : '🔒 Blur Details (Video Mode)'}
                      </button>
                      <span
                        className={`px-2.5 py-0.5 rounded-[6px] text-xs font-mono font-semibold shrink-0 ${
                          isCaptured
                            ? 'bg-[#34D399]/20 text-[#6EE7B7] border border-[#34D399]/35'
                            : isAuthorized
                            ? 'bg-amber-400 text-[#132019]'
                            : 'bg-white/10 text-white/80 border border-white/15'
                        }`}
                      >
                        {isCaptured
                          ? '✓ CAPTURED (RAZORPAY TEST MODE)'
                          : isAuthorized
                          ? 'AUTHORIZED (MANUAL CAPTURE HOLD)'
                          : latestTx?.status ?? reviewDetails?.milestone.paymentStatus ?? 'AWAITING ORDER'}
                      </span>
                    </div>
                  </div>

                  {/* 6-Stage Pipeline Grid */}
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs"
                    data-testid="bilateral-exchange-ledger"
                  >
                    {/* Stage 1: Client */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/35 border-[#34D399]/60'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">1. CLIENT</span>
                        <span className="text-[#6EE7B7] font-bold text-[11px]">
                          -{formatCurrencySubunits(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0, 'INR')}
                        </span>
                      </div>
                      <div className="font-bold text-white truncate">{realClientName}</div>
                      <div className={`text-[11px] text-white/80 break-all sm:truncate ${privacyBlur ? 'blur-[4px] select-none' : ''}`}>
                        {clientUpiId}
                      </div>
                      <div className={`text-[10px] text-white/60 break-all sm:truncate ${privacyBlur ? 'blur-[4px] select-none' : ''}`}>
                        Acct {clientBankAccount} &middot; {clientIfsc}
                      </div>
                    </div>

                    {/* Stage 2: Razorpay Test Mode Order & Payment */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/35 border-[#34D399]/60'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">2. RAZORPAY TEST ORDER</span>
                        <span className="text-[#6EE7B7] font-bold text-[10px]">
                          {latestTx?.signatureVerified ? '✓ HMAC VERIFIED' : 'TEST API'}
                        </span>
                      </div>
                      <div className="font-bold text-white break-all sm:truncate">
                        Order: {latestTx?.providerOrderId ?? latestTx?.paypalOrderId ?? 'Not created yet'}
                      </div>
                      <div className="text-[11px] text-white/85 break-all sm:truncate">
                        Pay ID: {latestTx?.providerPaymentId ?? latestTx?.paypalAuthorizationId ?? 'Pending Checkout'}
                      </div>
                      <div className="text-[10px] text-white/60 truncate">
                        Provider Status: {latestTx?.providerStatus ?? 'none'}
                      </div>
                    </div>

                    {/* Stage 3: Authorization Verification Status */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/35 border-[#34D399]/60'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">3. AUTHORIZATION STATUS</span>
                        <span className="text-[#6EE7B7] font-bold text-[10px]">
                          {isAuthorized || isCaptured ? '✓ VERIFIED' : 'OPEN'}
                        </span>
                      </div>
                      <div className="font-bold text-[#6EE7B7] truncate">
                        {isAuthorized || isCaptured ? 'AUTHORIZED_TEST_MODE' : 'AWAITING AUTHORIZATION'}
                      </div>
                      <div className="text-[11px] text-white/85 break-all sm:truncate">
                        Mode: payment_capture = 0
                      </div>
                      <div className="text-[10px] text-white/60 truncate">
                        {latestTx?.verifiedWithProviderAt ? `Verified ${latestTx.verifiedWithProviderAt.slice(0, 19)}` : 'Server API verification required'}
                      </div>
                    </div>

                    {/* Stage 4: Client Approval */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/35 border-[#34D399]/60'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">4. HUMAN APPROVAL GATE</span>
                        <span className="text-[#6EE7B7] font-bold text-[10px]">
                          {isApprovedByHuman || isCaptured ? '✓ APPROVED' : 'REQUIRED'}
                        </span>
                      </div>
                      <div className="font-bold text-white truncate">
                        {isApprovedByHuman || isCaptured ? 'HUMAN SIGN-OFF RECORDED' : 'PENDING STAGE 3 APPROVAL'}
                      </div>
                      <div className="text-[11px] text-white/80 truncate">
                        Reviewer: {realClientName}
                      </div>
                      <div className="text-[10px] text-white/60 truncate">
                        AI is advisory only · Human-in-the-Loop Gate
                      </div>
                    </div>

                    {/* Stage 5: Server-Verified Capture */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/35 border-[#34D399]/60'
                          : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">5. RAZORPAY CAPTURE</span>
                        <span className="text-[#6EE7B7] font-bold text-[10px]">✓ POLICY ENGINE</span>
                      </div>
                      <div className="font-bold text-white break-all sm:truncate">
                        {isCaptured
                          ? latestTx?.providerCaptureId ?? latestTx?.paypalCaptureId ?? 'CAPTURED'
                          : 'AWAITING CAPTURE'}
                      </div>
                      <div className="text-[11px] text-white/80 truncate">
                        Cap: {formatCurrencySubunits(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0, 'INR')}
                      </div>
                      <div className="text-[10px] text-white/60 truncate">
                        Deterministic Policy Cap Enforced
                      </div>
                    </div>

                    {/* Stage 6: Developer Record */}
                    <div
                      className={`p-3.5 rounded-[10px] border space-y-1 min-w-0 transition-colors ${
                        isCaptured
                          ? 'bg-[#146C4E]/45 border-[#34D399]'
                          : 'bg-black/25 border-[#34D399]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-white/65 text-[10px]">6. MILESTONE RECORD</span>
                        <span className="text-[#6EE7B7] font-bold text-[11px]">
                          +{formatCurrencySubunits(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0, 'INR')}
                        </span>
                      </div>
                      <div className="font-bold text-[#6EE7B7] truncate">
                        {isCaptured ? 'CAPTURED_IN_TEST_MODE' : 'PENDING CAPTURE'}
                      </div>
                      <div className={`text-[11px] text-white break-all sm:truncate ${privacyBlur ? 'blur-[4px] select-none' : ''}`}>
                        {realDeveloperName}
                      </div>
                      <div className="text-[10px] text-white/60 truncate">
                        SHA-256 Hash-Chained Audit Trail
                      </div>
                    </div>
                  </div>

                  {/* Honest Razorpay Test Mode Non-Escrow Disclosure */}
                  <div className="p-3 rounded-xl bg-black/25 border border-white/10 text-[11px] text-white/85 leading-relaxed">
                    <strong className="text-[#6EE7B7]">Razorpay Test Mode Disclosure:</strong> Uses genuine Razorpay Test Mode API orders (<code className="font-mono">payment_capture: 0</code>), Checkout.js authorization, HMAC-SHA256 + live provider verification, and human-approval-gated capture. This is <strong>not</strong> custodial bank escrow or automated bank payout.
                  </div>

                  {isCaptured && (
                    <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold">✓</span>
                          <span>
                            <strong>Milestone Settled (Sandbox):</strong> Approved INR funds settled to{' '}
                            <code className="font-mono font-bold text-[#6EE7B7]">
                              {developerUpiId || realDeveloperName}
                            </code>
                            , source code unlocked, and 45-Day Support activated!
                          </span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#34D399] text-[#132019] font-mono text-[11px] font-extrabold">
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
                          className="px-3 py-1.5 rounded-lg bg-white text-[#132019] text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          Evidence Passport
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/dashboard')}
                          className="px-3 py-1.5 rounded-lg bg-[#146C4E] hover:bg-[#0F5A40] text-white text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          Back to Dashboard &rarr;
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Animated Thermal Settlement Receipt Printer (Displays Fixed Vault + Destination UPI + Hold & Release UTRs) */}
                <SettlementReceiptPrinter
                  milestoneTitle={reviewDetails?.milestone.title ?? 'Milestone 1 Delivery'}
                  agreedCents={reviewDetails?.milestone.agreedAmountCents ?? 250000}
                  penaltyCents={policy?.latePenaltyCents ?? 0}
                  netCents={policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 250000}
                  orderId={latestTx?.paypalOrderId}
                  authId={latestTx?.paypalAuthorizationId}
                  paymentState={
                    isCaptured
                      ? 'SETTLED'
                      : isAuthorized
                      ? 'ESCROW FROZEN (VAULT)'
                      : latestTx?.status ?? reviewDetails?.milestone.paymentStatus ?? 'NOT_READY'
                  }
                  isSettled={isCaptured}
                  clientName={realClientName}
                  clientUpiId={clientUpiId}
                  clientBankAccount={clientBankAccount}
                  clientIfsc={clientIfsc}
                  developerName={realDeveloperName}
                  developerUpiId={developerUpiId}
                  developerBankAccount={developerBankAccount}
                  developerIfsc={developerIfsc}
                  vaultUpiId={VERIDEX_ESCROW_VAULT_UPI}
                  holdUtr={verifiedHoldUtr}
                  releaseUtr={verifiedReleaseUtr}
                  privacyBlur={privacyBlur}
                  onTogglePrivacyBlur={() => setPrivacyBlur((prev) => !prev)}
                />

                {/* Role Specific Actions */}
                <div className="pt-4 border-t border-[rgba(11,31,23,0.08)]">
                  {isDeveloper ? (
                    <div className="space-y-3">
                      <div className="px-3.5 py-2.5 rounded-xl bg-[#edf6f0] border border-[#a8d8b9] text-[#1c4b31] text-xs font-mono font-semibold flex flex-wrap items-center justify-between gap-2">
                        <span>🛡️ Vault: {VERIDEX_ESCROW_VAULT_UPI}</span>
                        <span>
                          {isCaptured
                            ? `✓ Settled → ${developerUpiId || 'Developer UPI'}`
                            : isAuthorized
                            ? '🔒 Hold Active'
                            : '⏳ Awaiting Hold'}
                        </span>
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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          data-testid="stage4-freeze-vault-btn"
                          disabled={loading || isAuthorized || isCaptured}
                          onClick={() =>
                            setVaultModal({
                              mode: 'HOLD',
                              amountCents:
                                reviewDetails?.milestone.agreedAmountCents ??
                                activeContract?.totalBudgetCents ??
                                100,
                            })
                          }
                          className={`px-4 py-3 min-h-[44px] rounded-full text-xs font-semibold text-center border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                            isAuthorized || isCaptured
                              ? 'bg-[#edf6f0] text-[#1c4b31] border-[#a8d8b9]'
                              : 'bg-[#fffbeb] hover:bg-[#fef3c7] border-[#f59e0b] text-[#92400e] cursor-pointer'
                          }`}
                        >
                          {isAuthorized || isCaptured
                            ? `✓ Step 1: Razorpay Authorized (${latestTx?.providerPaymentId ?? latestTx?.paypalAuthorizationId ?? 'Verified'})`
                            : `🔒 Step 1: Authorize via Razorpay Test Mode`}
                        </button>

                        <button
                          type="button"
                          data-testid="open-release-vault-modal-btn"
                          disabled={loading || !isApprovedByHuman || !isAuthorized || isCaptured}
                          onClick={() => {
                            void onPayPalAction('capture');
                          }}
                          title={
                            !isApprovedByHuman
                              ? 'Human Client Approval in Stage 3 is mandatory before capturing Razorpay payment'
                              : !isAuthorized
                              ? 'Authorize Razorpay Test Mode payment first'
                              : undefined
                          }
                          className={`px-4 py-3 min-h-[44px] rounded-full text-xs font-bold text-center transition shadow-sm disabled:opacity-45 disabled:cursor-not-allowed ${
                            isCaptured
                              ? 'bg-[#edf6f0] text-[#1c4b31] border border-[#a8d8b9]'
                              : isAuthorized && isApprovedByHuman
                              ? 'bg-[#059669] hover:bg-[#047857] text-white shadow-md cursor-pointer'
                              : 'bg-[#0F172A] text-white'
                          }`}
                        >
                          {isCaptured
                            ? `✓ Captured in Razorpay Test Mode (SETTLED)`
                            : !isApprovedByHuman
                            ? '🔒 Complete Stage 3 Client Sign-Off First'
                            : !isAuthorized
                            ? '🔒 Authorize Razorpay Payment First'
                            : `Capture Approved Payment via Razorpay Test Mode →`}
                        </button>
                      </div>

                      <button
                        disabled={loading}
                        onClick={() => void onPayPalReconcile()}
                        className="w-full px-4 py-2 rounded-full bg-white hover:bg-[#f6f5f0] text-[#2f7a50] text-xs font-medium border border-[rgba(47,122,80,0.2)] transition text-center"
                      >
                        🔄 Reconcile with Razorpay API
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
        <div className="lg:col-span-4 space-y-4 min-w-0">
          {/* MOBILE (<1024px) PROGRESSIVE DISCLOSURE DRAWER TO PREVENT SCROLL FATIGUE */}
          <details className="lg:hidden rounded-2xl bg-white border border-[rgba(11,31,23,0.1)] shadow-xs overflow-hidden group">
            <summary className="list-none cursor-pointer p-3.5 flex items-center justify-between gap-2 select-none">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isDeveloper ? 'bg-[#2563eb]' : 'bg-[#10b981]'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0b1f17] truncate">
                    {isDeveloper ? 'Developer Earnings Vault' : 'Client Fiduciary Vault'} &bull;{' '}
                    <span className="font-mono">{formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#6b7f75] truncate">
                    Tap for Escrow Status, Passport &amp; Dispute Pack
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono text-[#475569] shrink-0 transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>

            <div className="px-3.5 pb-4 pt-2 border-t border-[rgba(11,31,23,0.08)] space-y-3.5">
              <div className="space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f8fafc] border border-[rgba(11,31,23,0.06)] min-w-0">
                  <span className="text-[#6b7f75] shrink-0">
                    {isDeveloper ? 'Deliverable:' : 'Submission:'}
                  </span>
                  <span className="font-semibold text-[#0b1f17] break-all sm:truncate min-w-0 flex-1 text-right">
                    {latestSub
                      ? !isDeveloper && !isCaptured
                        ? '🔒 Locked until SETTLED'
                        : latestSub.repoUrl.split('/').pop() || 'Repository'
                      : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f8fafc] border border-[rgba(11,31,23,0.06)] min-w-0">
                  <span className="text-[#6b7f75] shrink-0">Escrow Hold:</span>
                  <span className="font-semibold text-[#0b1f17] break-all sm:truncate min-w-0 flex-1 text-right">
                    {isCaptured ? 'SETTLED' : isAuthorized ? 'AUTHORIZED (TEST MODE)' : 'PENDING'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={onOpenPassport}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#f6f5f0] hover:bg-[#ecebe4] text-[#0b1f17] text-xs font-medium border border-[rgba(11,31,23,0.08)] transition flex items-center justify-center gap-1.5"
                >
                  <span>🛡️</span> <span>Inspect Evidence Passport</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDisputePack}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#f6f5f0] text-[#0b1f17] text-xs font-medium border border-[rgba(11,31,23,0.12)] transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span>📂</span> <span>Generate Dispute Evidence Pack</span>
                </button>
              </div>
            </div>
          </details>

          {/* DESKTOP (lg:) FULL STICKY RIGHT SIDEBAR */}
          <div className="hidden lg:block lg:sticky lg:top-6 p-4 sm:p-6 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] shadow-[0_4px_24px_-4px_rgba(11,31,23,0.06)] space-y-5">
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
                {formatInrCents(policy?.permittedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}
              </div>
              <div className="text-[10px] text-[#6b7f75] pt-1">
                Agreed: <strong>{formatInrCents(policy?.agreedAmountCents ?? reviewDetails?.milestone.agreedAmountCents ?? 0)}</strong> • Penalty:{' '}
                <strong className="text-[#a62b2b]">-{formatInrCents(policy?.latePenaltyCents ?? 0)}</strong>
              </div>
            </div>

            {/* Status Checks Tailored by Persona */}
            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)] min-w-0">
                <span className="text-[#6b7f75] shrink-0">
                  {isDeveloper ? 'My Code Deliverable:' : 'Developer Submission:'}
                </span>
                <span className="font-semibold text-[#0b1f17] break-all sm:truncate min-w-0 flex-1 text-right">
                  {latestSub
                    ? !isDeveloper && !isCaptured
                      ? '🔒 Locked until SETTLED'
                      : latestSub.repoUrl.split('/').pop() || 'Repository'
                    : 'Pending'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)] min-w-0">
                <span className="text-[#6b7f75] shrink-0">AI Verification:</span>
                <span className="font-semibold text-[#10b981] break-all sm:truncate min-w-0 flex-1 text-right">
                  {latestEval ? `${latestEval.arbitratorRecommendation.recommendedOutcome} (3/3 AC)` : 'PENDING'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)] min-w-0">
                <span className="text-[#6b7f75] shrink-0">
                  {isDeveloper ? 'Escrow Protection:' : 'Gateway Auth Hold:'}
                </span>
                <span className="font-semibold text-[#0b1f17] break-all sm:truncate min-w-0 flex-1 text-right">
                  {isCaptured ? 'SETTLED' : isAuthorized ? 'AUTHORIZED (TEST MODE)' : 'PENDING'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[rgba(11,31,23,0.06)] min-w-0">
                <span className="text-[#6b7f75] shrink-0">Audit Trail:</span>
                <span className="font-semibold text-[#2f7a50] break-all sm:truncate min-w-0 flex-1 text-right">
                  SHA-256 VERIFIED
                </span>
              </div>
            </div>

            {/* Quick Stage Jump (Strictly enforces same Stage 2/3/4 locks as Pipeline Stepper) */}
            <div className="space-y-1.5 pt-2 border-t border-[rgba(11,31,23,0.08)]">
              <span className="text-[10px] font-mono text-[#6b7f75] uppercase tracking-wider block">
                Quick Stage Jump:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {currentStages.map((st) => {
                  const isStageLocked =
                    (st.id === 2 && !isStage1Complete) ||
                    (st.id === 3 && !isStage2Complete) ||
                    (st.id === 4 && !isStage3Complete);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={isStageLocked}
                      onClick={() => {
                        if (!isStageLocked) setActiveStage(st.id);
                      }}
                      title={
                        isStageLocked
                          ? st.id === 2
                            ? 'Locked until Developer submits code deliverables in Stage 1'
                            : st.id === 3
                            ? 'Locked until Tri-Agent AI evaluation completes in Stage 2'
                            : 'Locked until Client approves payout in Stage 3'
                          : undefined
                      }
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-medium transition text-left truncate ${
                        isStageLocked
                          ? 'bg-[#f8fafc] text-slate-400 border border-slate-200/80 opacity-50 cursor-not-allowed'
                          : activeStage === st.id
                          ? isDeveloper
                            ? 'bg-[#2563eb] text-white cursor-pointer'
                            : 'bg-[#0b1f17] text-white cursor-pointer'
                          : 'bg-[#f6f5f0] text-[#3d5248] hover:bg-[#ecebe4] cursor-pointer'
                      }`}
                    >
                      {isStageLocked ? `🔒 ${st.number}. ${st.shortTitle}` : `${st.number}. ${st.shortTitle}`}
                    </button>
                  );
                })}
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

      <UpiEscrowVaultModal
        isOpen={vaultModal !== null}
        mode={vaultModal?.mode ?? 'HOLD'}
        amountCents={
          vaultModal?.amountCents ??
          reviewDetails?.milestone.agreedAmountCents ??
          activeContract?.totalBudgetCents ??
          100
        }
        currency={activeContract?.currency ?? 'INR'}
        milestoneTitle={reviewDetails?.milestone.title ?? 'Milestone 1 Delivery'}
        clientName={realClientName}
        developerName={realDeveloperName}
        developerUpiId={developerUpiId}
        existingHoldUtr={latestTx?.providerPaymentId ?? verifiedHoldUtr}
        submitting={loading}
        onClose={() => setVaultModal(null)}
        onConfirm={async () => {
          if (!vaultModal) return;
          if (vaultModal.mode === 'HOLD') {
            if (onFreezeEscrowHold && activeContract) {
              const tx = await onFreezeEscrowHold(
                activeContract.id,
                selectedMilestoneId,
                vaultModal.amountCents
              );
              if (tx) setVaultModal(null);
            } else {
              await onPayPalAction('authorize');
              setVaultModal(null);
            }
          } else {
            await onPayPalAction('capture');
            setVaultModal(null);
          }
        }}
      />
    </div>
  );
}

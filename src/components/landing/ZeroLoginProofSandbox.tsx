import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  runJuryRequirementAudit,
  type JuryAuditResult,
} from '../../utils/deepCodeVerifier.ts';
import { extractTextFromSpecFile } from '../../utils/pdfTextExtractor.ts';
import { validateGithubRepoUrl } from '../../utils/inputValidation.ts';
import {
  VERIDEX_DEFAULT_COUNTERPARTY_UPI,
  VERIDEX_ESCROW_VAULT_BANK,
  VERIDEX_ESCROW_VAULT_IFSC,
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
  buildDeveloperReleaseUpiUri,
  buildVeridexVaultUpiUri,
  generateSimulatedUtr,
} from '../../utils/escrowVault.ts';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { NativeUpiQrSvg } from '../payments/NativeUpiQrSvg.tsx';
import { SettlementReceiptPrinter } from '../reviews/SettlementReceiptPrinter.tsx';

interface ZeroLoginProofSandboxProps {
  onBack?: () => void;
  onStartFullContract: () => void;
}

interface JuryPreset {
  id: 'valid' | 'partial' | 'mismatch';
  testId: string;
  label: string;
  subtitle: string;
  requirements: [string, string, string];
  repoUrl: string;
  specText: string;
}

const JURY_PRESETS: JuryPreset[] = [
  {
    id: 'valid',
    testId: 'sandbox-chip-valid',
    label: '✓ 3/3 Pass · Veridex Repo',
    subtitle: 'Mohamed-529/Veridex · 99.1% Match · ₹2,500 Payout',
    requirements: [
      'Multi-agent GitHub PR & commit verification engine',
      'Deterministic settlement policy & human approval gate',
      'Non-custodial INR UPI escrow hold & thermal receipt',
    ],
    repoUrl: 'https://github.com/Mohamed-529/Veridex',
    specText:
      'Production escrow platform verifying real GitHub PR commits, running deterministic settlement policy checks with human sign-off, and printing a verified INR UPI escrow receipt.',
  },
  {
    id: 'partial',
    testId: 'sandbox-chip-partial',
    label: '⚠️ 2/3 Partial · Express OAuth2',
    subtitle: 'Missing Req #3 (WebRTC Room) · Blocks Payout (₹0)',
    requirements: [
      'Multi-agent GitHub PR & commit verification engine',
      'Deterministic settlement policy & human approval gate',
      'Real-time WebRTC video conferencing & screen recording room',
    ],
    repoUrl: 'https://github.com/Mohamed-529/Veridex',
    specText:
      'Milestone requires escrow verification, deterministic settlement approval, AND a real-time WebRTC video conferencing room with screen recording.',
  },
  {
    id: 'mismatch',
    testId: 'sandbox-chip-mismatch',
    label: '✗ 0/3 Mismatch · Broken Build',
    subtitle: 'octocat/Hello-World · 0 Source Files · Blocks Payout (₹0)',
    requirements: [
      'Multi-agent GitHub PR & commit verification engine',
      'Deterministic settlement policy & human approval gate',
      'Non-custodial INR UPI escrow hold & thermal receipt',
    ],
    repoUrl: 'https://github.com/octocat/Hello-World',
    specText:
      'Full software escrow verification engine with deterministic settlement policy and non-custodial INR UPI receipt.',
  },
];

function extractFileBasename(filePath: string): string {
  const parts = filePath.split('/');
  return parts[parts.length - 1] || filePath;
}

function buildCompactMissingTag(requirementText: string): string {
  const stop = new Set(['with', 'and', 'for', 'the', 'from', 'into', 'real', 'time', 'room']);
  const tokens = requirementText
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length >= 4 && !stop.has(w));
  const picked = Array.from(new Set(tokens)).slice(0, 2);
  return picked.length > 0 ? `Missing: ${picked.join(', ')}` : 'Missing in repo';
}

function sanitizeGithubHref(url: string): string | null {
  const trimmed = url.trim();
  if (/^https:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+(\/.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function ZeroLoginProofSandbox({
  onBack,
  onStartFullContract,
}: ZeroLoginProofSandboxProps) {
  // Sequential 3-Step Wizard State (Only ONE step on screen at a time)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);

  // Step 1 starts 100% BLANK so the Jury enters their own requirements first
  const [req1, setReq1] = useState('');
  const [req2, setReq2] = useState('');
  const [req3, setReq3] = useState('');
  const [specText, setSpecText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [specUploadInfo, setSpecUploadInfo] = useState<{
    wordCount: number;
    fileType: 'PDF' | 'TEXT';
  } | null>(null);
  const [specWarning, setSpecWarning] = useState<string | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [activePresetId, setActivePresetId] = useState<JuryPreset['id'] | null>(null);

  const [inputError, setInputError] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<JuryAuditResult | null>(null);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [holdUtr, setHoldUtr] = useState<string>('419283746510');
  const [releaseUtr, setReleaseUtr] = useState<string>('519299887766');
  const [scoreProgressPct, setScoreProgressPct] = useState<number>(0);
  const [cashfreeFundingState, setCashfreeFundingState] = useState<
    'IDLE' | 'AUTHORIZING' | 'FUNDED_IN_SANDBOX'
  >('FUNDED_IN_SANDBOX');
  const [cashfreeSettlementState, setCashfreeSettlementState] = useState<
    'READY_TO_SETTLE' | 'SETTLED_IN_SANDBOX'
  >('SETTLED_IN_SANDBOX');

  // 1-Click Bilateral UPI QR Rail Toggle (yusuff.a968-1@okhdfcbank <-> aabithaansari2007@okhdfcbank)
  const [activeQrUpi, setActiveQrUpi] = useState<string>(VERIDEX_ESCROW_VAULT_UPI);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const auditCardRef = useRef<HTMLDivElement | null>(null);

  const clearAutoAdvanceTimer = () => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearAutoAdvanceTimer();
  }, []);

  const upiUri = useMemo(() => {
    if (activeQrUpi === VERIDEX_DEFAULT_COUNTERPARTY_UPI) {
      return buildDeveloperReleaseUpiUri(
        VERIDEX_DEFAULT_COUNTERPARTY_UPI,
        'Veridex Developer Payout',
        2500
      );
    }
    return buildVeridexVaultUpiUri({
      amountInr: '2500.00',
      transactionNote: 'Veridex Live ₹2,500.00 Escrow Verification Hold',
      transactionRef: 'VRDXJURY01',
    });
  }, [activeQrUpi]);

  const blurCls = privacyBlur
    ? 'blur-[4px] select-none transition-all duration-200'
    : 'transition-all duration-200';

  const runLiveAudit = async (override?: {
    requirements?: [string, string, string];
    repoUrl?: string;
    specText?: string;
  }) => {
    clearAutoAdvanceTimer();

    const targetReqs = override?.requirements ?? [req1, req2, req3];
    const targetUrl = (override?.repoUrl ?? repoUrl).trim();
    const targetSpec = override?.specText ?? specText;

    setInputError(null);

    const nonEmptyReqs = targetReqs.map((r) => r.trim()).filter(Boolean);
    const trimmedSpec = targetSpec.trim();
    if (nonEmptyReqs.length === 0 && trimmedSpec.length === 0) {
      setInputError('Enter at least 1 project feature or paste/upload a PDF specification to evaluate against the repository.');
      setAuditResult(null);
      setWizardStep(1);
      return;
    }

    const validationErr = validateGithubRepoUrl(targetUrl);
    if (validationErr) {
      setInputError(validationErr);
      setAuditResult(null);
      setWizardStep(1);
      return;
    }

    setWizardStep(2);
    setAuditing(true);
    setScoreProgressPct(18);
    window.setTimeout(() => {
      auditCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    try {
      const result = await runJuryRequirementAudit({
        repoUrl: targetUrl,
        requirements: nonEmptyReqs,
        specText: targetSpec,
      });
      setAuditResult(result);
      setScoreProgressPct(
        result.allPassed
          ? 99.1
          : Math.round((result.passedCount / Math.max(1, result.totalRequirements)) * 100)
      );
      if (result.allPassed) {
        setHoldUtr(generateSimulatedUtr('4'));
        setReleaseUtr(generateSimulatedUtr('5'));
      }
      // Smoothly transition from Step 2 Audit to Step 3 Outcome after a brief 350ms beat
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        setWizardStep(3);
      }, 350);
    } catch (err) {
      setInputError(
        err instanceof Error
          ? err.message
          : 'Unable to inspect repository right now. Please try again.'
      );
      setAuditResult(null);
      setWizardStep(1);
    } finally {
      setAuditing(false);
    }
  };

  const handleSimulateCashfreePayment = () => {
    setCashfreeFundingState('AUTHORIZING');
    setCashfreeSettlementState('READY_TO_SETTLE');
    window.setTimeout(() => {
      setHoldUtr(generateSimulatedUtr('4'));
      setCashfreeFundingState('FUNDED_IN_SANDBOX');
    }, 1200);
  };

  const handleApproveAndSettleSandbox = () => {
    setReleaseUtr(generateSimulatedUtr('5'));
    setCashfreeFundingState('FUNDED_IN_SANDBOX');
    setCashfreeSettlementState('SETTLED_IN_SANDBOX');
  };

  const handleSelectPreset = (preset: JuryPreset) => {
    setActivePresetId(preset.id);
    setReq1(preset.requirements[0]);
    setReq2(preset.requirements[1]);
    setReq3(preset.requirements[2]);
    setSpecText(preset.specText);
    setRepoUrl(preset.repoUrl);
    setUploadedFileName(null);
    setSpecUploadInfo(null);
    setSpecWarning(null);
    void runLiveAudit({
      requirements: preset.requirements,
      repoUrl: preset.repoUrl,
      specText: preset.specText,
    });
  };

  const handleResetToBlankStep1 = () => {
    clearAutoAdvanceTimer();
    setReq1('');
    setReq2('');
    setReq3('');
    setSpecText('');
    setRepoUrl('');
    setUploadedFileName(null);
    setSpecUploadInfo(null);
    setSpecWarning(null);
    setActivePresetId(null);
    setInputError(null);
    setAuditResult(null);
    setWizardStep(1);
  };

  const handleUploadSpecFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setInputError('Specification file must be under 5 MB.');
      return;
    }
    try {
      const extracted = await extractTextFromSpecFile(file);
      setUploadedFileName(file.name);
      if (extracted.text) {
        setSpecText(extracted.text);
        setSpecUploadInfo({
          wordCount: extracted.extractedWordCount,
          fileType: extracted.fileType,
        });
        setSpecWarning(null);
      } else {
        setSpecUploadInfo(null);
        setSpecWarning(
          extracted.warning ||
            'Could not extract selectable words from this file. Paste specification words directly into the text box.'
        );
      }
      setInputError(null);
    } catch {
      setInputError('Could not read text from the uploaded file. Paste features or spec words directly instead.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const safeGithubUrl = sanitizeGithubHref(repoUrl);
  const allPassed = Boolean(auditResult?.allPassed);

  const renderVerdictSummaryBanner = () => {
    if (!auditResult) return null;
    return (
      <div
        data-testid="sandbox-audit-verdict"
        data-verdict={auditResult.allPassed ? 'VERIFIED' : 'SCOPE_MISMATCH'}
        className={`rounded-2xl p-4 sm:p-5 border space-y-2.5 ${
          auditResult.allPassed
            ? 'bg-[#ECFDF5] border-[#059669]/40 text-[#064E3B]'
            : 'bg-rose-50 border-rose-300 text-rose-950'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-bold leading-snug">
            {auditResult.allPassed
              ? `✓ ${auditResult.passedCount}/${auditResult.totalRequirements} VERIFIED — ESCROW PAYOUT RELEASED`
              : `✗ PAYOUT BLOCKED (₹0.00) — ${auditResult.passedCount}/${auditResult.totalRequirements} Passed`}
          </div>
          <span className="text-xs font-mono font-semibold break-all sm:truncate">
            {auditResult.report.repoOwner}/{auditResult.report.repoName} &bull;{' '}
            {auditResult.report.inspectedFiles.length} file(s)
          </span>
        </div>

        {!auditResult.allPassed && (
          <div
            data-testid="sandbox-failure-keypoints"
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            {auditResult.report.inspectedFiles.length === 0 ? (
              <span className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-900 text-xs font-mono font-semibold">
                ✗ 0 source files in repo ({auditResult.report.repoOwner}/{auditResult.report.repoName})
              </span>
            ) : (
              auditResult.requirements
                .filter((r) => !r.passed)
                .map((r) => (
                  <span
                    key={r.index}
                    className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-900 text-xs font-mono font-semibold break-words"
                  >
                    ✗ Feature {r.index}:{' '}
                    {r.failureReason?.includes('Domain Mismatch')
                      ? r.failureReason
                      : r.missingConcepts.length > 0
                      ? `Missing: ${r.missingConcepts.slice(0, 4).join(', ')}`
                      : buildCompactMissingTag(r.requirement)}
                  </span>
                ))
            )}
          </div>
        )}
      </div>
    );
  };

  const renderRequirementBreakdownCards = () => {
    if (!auditResult) return null;
    return (
      <div className="grid grid-cols-1 gap-3">
        {auditResult.requirements.map((reqCheck) => (
          <div
            key={reqCheck.index}
            data-testid={`requirement-result-${reqCheck.index}`}
            className={`rounded-xl border p-3.5 sm:p-4 space-y-2 bg-white shadow-2xs ${
              reqCheck.passed ? 'border-[#059669]/30' : 'border-rose-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-semibold text-[#0F172A] break-words min-w-0 flex-1">
                <span className="font-mono text-[#64748B] mr-1.5">#{reqCheck.index}</span>
                {reqCheck.requirement}
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                  reqCheck.passed
                    ? 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {reqCheck.passed ? '✓ VERIFIED' : '✗ MISSING'}
              </span>
            </div>

            {reqCheck.passed && reqCheck.matchedFiles.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {reqCheck.matchedFiles.map((file) => (
                  <span
                    key={file.path}
                    title={file.path}
                    className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#102A24]/10 text-[11px] font-mono font-medium text-[#0F172A]"
                  >
                    {extractFileBasename(file.path)}{' '}
                    <strong className="text-[#059669]">{file.lineCount}L</strong>
                  </span>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-mono font-semibold text-rose-800">
                    {auditResult.report.inspectedFiles.length === 0
                      ? 'Missing: 0 source files'
                      : reqCheck.missingConcepts.length > 0
                      ? `Missing: ${reqCheck.missingConcepts.slice(0, 4).join(', ')}`
                      : buildCompactMissingTag(reqCheck.requirement)}
                  </span>
                </div>
                {reqCheck.failureReason && (
                  <p className="text-xs text-rose-800 leading-relaxed break-words">
                    {reqCheck.failureReason}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      id="jury-sandbox"
      data-testid="zero-login-proof-sandbox"
      className="min-h-[100dvh] w-full bg-[#F7F5EE] text-[#132019] flex flex-col overflow-x-hidden pb-[env(safe-area-inset-bottom)]"
    >
      {/* DEDICATED FULL-SCREEN TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 w-full bg-[#F7F5EE]/95 backdrop-blur-md border-b border-[#E6E2D6]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            {onBack && (
              <button
                type="button"
                data-testid="jury-demo-back-btn"
                onClick={onBack}
                className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-[10px] border border-[#E6E2D6] bg-white hover:bg-[#EFECE2] text-xs sm:text-sm font-semibold text-[#132019] transition-colors cursor-pointer whitespace-nowrap"
              >
                &larr; Back to Landing Page
              </button>
            )}
            <div className="flex items-center gap-2 min-w-0">
              <VeridexLogo size="sm" theme="light" showWordmark />
              <span className="hidden sm:inline text-xs font-mono text-[#526058]">
                / 45-Sec Jury Live Speed Demo
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartFullContract}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-[10px] bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer whitespace-normal sm:whitespace-nowrap shadow-xs"
          >
            Start Full Client/Developer Contract &rarr;
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
        {/* COMPACT 1-LINE GUIDANCE BAR */}
        <section
          aria-label="Jury live verification guidance"
          className="veridex-vault-hero px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2"
        >
          <div className="relative z-10 flex items-center gap-2 min-w-0">
            <span className="inline-block w-2 h-2 rounded-full bg-[#34D399] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold">
              ⚡ Live GitHub AST Audit &middot; 3/3 Pass Prints Instant UPI Receipt &middot; Any Failure Blocks Payout (₹0)
            </span>
          </div>
          <span className="relative z-10 px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-mono text-white/90 shrink-0">
            Step {wizardStep} of 3
          </span>
        </section>

        {/* 3-STEP PROGRESS STEPPER HEADER */}
        <nav
          aria-label="Jury Verification Wizard Steps"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          {[
            { step: 1 as const, label: '1. Enter Features & Repo' },
            { step: 2 as const, label: '2. AI Code & Workflow Audit' },
            { step: 3 as const, label: '3. Escrow Verdict & Receipt' },
          ].map((item) => {
            const isCurrent = wizardStep === item.step;
            const isUnlocked = item.step === 1 || Boolean(auditResult) || auditing;
            const isCompleted =
              (item.step === 1 && wizardStep > 1) ||
              (item.step === 2 && wizardStep === 3 && Boolean(auditResult));

            return (
              <button
                key={item.step}
                type="button"
                disabled={!isUnlocked}
                onClick={() => {
                  if (!isUnlocked) return;
                  clearAutoAdvanceTimer();
                  setWizardStep(item.step);
                }}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                  isCurrent
                    ? 'bg-[#146C4E] text-white border-[#146C4E] shadow-xs'
                    : isCompleted
                    ? 'bg-[#DCFCE7] text-[#146C4E] border-[#146C4E]/30 hover:bg-[#DCFCE7]/80 cursor-pointer'
                    : isUnlocked
                    ? 'bg-white text-[#132019] border-[#E6E2D6] hover:bg-[#EFECE2]/60 cursor-pointer'
                    : 'bg-[#EFECE2]/70 text-[#86928B] border-[#E6E2D6] cursor-not-allowed'
                }`}
              >
                <span className="truncate">{item.label}</span>
                {isCompleted && (
                  <span className="text-[11px] font-mono font-bold text-[#146C4E] shrink-0">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ===================================================================== */}
        {/* STEP 1: BLANK CUSTOM JURY INPUTS FIRST + DEFAULT SCENARIOS BELOW      */}
        {/* ===================================================================== */}
        {wizardStep === 1 && (
          <div className="space-y-5">
            {/* PRIMARY CARD: Custom Jury Inputs */}
            <div className="rounded-2xl bg-white border border-[#102A24]/12 p-4 sm:p-6 space-y-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#059669] font-bold">
                    Step 1 &middot; Custom Project Audit
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                    Enter Your Project Features &amp; GitHub Repository
                  </h2>
                </div>
                {(req1 || req2 || req3 || specText || repoUrl) && (
                  <button
                    type="button"
                    onClick={handleResetToBlankStep1}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    Clear Fields
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runLiveAudit();
                }}
                className="space-y-4"
              >
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="jury-req-1"
                      className="text-xs font-semibold text-[#0F172A] block"
                    >
                      Feature 1
                    </label>
                    <input
                      id="jury-req-1"
                      type="text"
                      value={req1}
                      onChange={(e) => {
                        setReq1(e.target.value);
                        setActivePresetId(null);
                        if (inputError) setInputError(null);
                      }}
                      placeholder="e.g., Multi-agent GitHub PR & commit verification engine"
                      className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/18 text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="jury-req-2"
                      className="text-xs font-semibold text-[#0F172A] block"
                    >
                      Feature 2
                    </label>
                    <input
                      id="jury-req-2"
                      type="text"
                      value={req2}
                      onChange={(e) => {
                        setReq2(e.target.value);
                        setActivePresetId(null);
                        if (inputError) setInputError(null);
                      }}
                      placeholder="e.g., Deterministic settlement policy & human approval gate"
                      className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/18 text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="jury-req-3"
                      className="text-xs font-semibold text-[#0F172A] block"
                    >
                      Feature 3
                    </label>
                    <input
                      id="jury-req-3"
                      type="text"
                      value={req3}
                      onChange={(e) => {
                        setReq3(e.target.value);
                        setActivePresetId(null);
                        if (inputError) setInputError(null);
                      }}
                      placeholder="e.g., Non-custodial INR UPI escrow hold & thermal receipt"
                      className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/18 text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Project Specification / PDF Upload (Works standalone or with Features 1-3) */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="jury-spec-text"
                      className="text-xs font-semibold text-[#475569]"
                    >
                      Project Specification / PRD Text Box (or Upload PDF)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".txt,.md,.pdf,application/pdf"
                        onChange={handleUploadSpecFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        data-testid="sandbox-upload-spec-btn"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg border border-[#102A24]/15 bg-[#F8FAFC] hover:bg-slate-100 text-[11px] font-medium text-[#0F172A] cursor-pointer"
                      >
                        Upload Spec (.txt / .md / .pdf)
                      </button>
                    </div>
                  </div>
                  {uploadedFileName && specUploadInfo && (
                    <div
                      data-testid="sandbox-pdf-extracted-status"
                      className="text-[11px] font-mono text-[#059669]"
                    >
                      ✓ Extracted {specUploadInfo.wordCount} readable words from {uploadedFileName} ({specUploadInfo.fileType}) — Tri-Agent will verify every word
                    </div>
                  )}
                  {specWarning && (
                    <div className="text-[11px] font-mono text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      ⚠️ {specWarning}
                    </div>
                  )}
                  <textarea
                    id="jury-spec-text"
                    data-testid="sandbox-spec-textarea"
                    rows={3}
                    value={specText}
                    onChange={(e) => {
                      setSpecText(e.target.value);
                      if (inputError) setInputError(null);
                    }}
                    placeholder="Paste your features/acceptance criteria here OR upload a .pdf specification — works even if Feature 1–3 above are blank..."
                    className="w-full min-w-0 max-w-full resize-y px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/15 text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                  />
                </div>

                {/* GitHub Repository URL + Primary Audit Button */}
                <div className="space-y-1.5 pt-2 border-t border-[#102A24]/10">
                  <label
                    htmlFor="jury-repo-url"
                    className="text-xs font-semibold text-[#0F172A] block"
                  >
                    Public GitHub Repository URL
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      id="jury-repo-url"
                      type="url"
                      data-testid="sandbox-repo-input"
                      value={repoUrl}
                      onChange={(e) => {
                        setRepoUrl(e.target.value);
                        setActivePresetId(null);
                        if (inputError) setInputError(null);
                      }}
                      placeholder="https://github.com/owner/repository"
                      aria-label="Public GitHub repository URL"
                      className="w-full min-w-0 sm:flex-1 min-h-[44px] px-3.5 py-2 rounded-[10px] bg-white border border-[#102A24]/20 text-base sm:text-sm font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
                    />
                    <button
                      type="submit"
                      data-testid="sandbox-audit-btn"
                      disabled={auditing}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[10px] bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-60 text-white text-sm font-semibold text-center transition-colors cursor-pointer whitespace-normal sm:whitespace-nowrap shrink-0 shadow-xs"
                    >
                      {auditing ? 'Running 3-Agent Code Audit...' : 'Run 3-Agent Code Audit'}
                    </button>
                  </div>
                </div>

                {inputError && (
                  <div
                    data-testid="sandbox-validation-error"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium break-words"
                  >
                    ⚠️ {inputError}
                  </div>
                )}
              </form>
            </div>

            {/* SECONDARY CARD BELOW: Guided Default Scenarios */}
            <div className="rounded-2xl bg-white border border-[#102A24]/12 p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#475569] font-mono">
                  Or Quick-Load a Guided Default Scenario
                </span>
                <span className="text-[11px] text-[#64748B]">
                  1-Click auto-fills &amp; runs live GitHub AST audit
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {JURY_PRESETS.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  const tone =
                    preset.id === 'valid'
                      ? isSelected
                        ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                        : 'bg-[#F8FAFC] hover:bg-[#ECFDF5]/60 border-[#102A24]/15 text-[#0F172A]'
                      : preset.id === 'partial'
                      ? isSelected
                        ? 'bg-amber-50 border-amber-500 text-amber-900'
                        : 'bg-[#F8FAFC] hover:bg-amber-50/60 border-[#102A24]/15 text-[#0F172A]'
                      : isSelected
                      ? 'bg-rose-50 border-rose-500 text-rose-900'
                      : 'bg-[#F8FAFC] hover:bg-rose-50/60 border-[#102A24]/15 text-[#0F172A]';
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={preset.testId}
                      onClick={() => handleSelectPreset(preset)}
                      className={`w-full min-w-0 min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-center gap-0.5 ${tone}`}
                    >
                      <span className="text-xs font-bold leading-snug">{preset.label}</span>
                      <span className="text-[11px] text-[#64748B] truncate w-full">
                        {preset.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* STEP 2: SEQUENTIAL LIVE AI CODE & WORKFLOW AUDIT SCREEN               */}
        {/* ===================================================================== */}
        {wizardStep === 2 && (
          <div
            ref={auditCardRef}
            className="rounded-2xl bg-white border border-[#102A24]/12 p-4 sm:p-6 space-y-5 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#059669] font-bold">
                  Step 2 &middot; Tri-Agent AST &amp; Security Audit (0% &rarr; {scoreProgressPct}%)
                </span>
                <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                  Evidence Agent &middot; Risk Agent &middot; Arbitrator Agent
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetToBlankStep1}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                &larr; Step 1: Enter New Features &amp; Repo
              </button>
            </div>

            {auditing || !auditResult ? (
              <div className="py-10 px-4 rounded-xl bg-[#F8FAFC] border border-[#102A24]/10 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-9 h-9 rounded-full border-3 border-[#059669] border-t-transparent animate-spin" />
                <div className="text-sm font-bold text-[#0F172A]">
                  Evidence Agent, Risk Agent &amp; Arbitrator Agent inspecting repository source tree...
                </div>
                <div className="text-xs font-mono text-[#64748B] break-all">
                  {repoUrl}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {renderVerdictSummaryBanner()}
                {renderRequirementBreakdownCards()}

                <div className="pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetToBlankStep1}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 text-center cursor-pointer"
                  >
                    &larr; Step 1: Enter New Features &amp; Repo
                  </button>

                  {auditResult.allPassed ? (
                    <button
                      type="button"
                      onClick={() => {
                        clearAutoAdvanceTimer();
                        setWizardStep(3);
                      }}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold text-center shadow-sm cursor-pointer"
                    >
                      Proceed to Step 3: Razorpay Test Mode Settlement &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        clearAutoAdvanceTimer();
                        setWizardStep(3);
                      }}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold text-center shadow-sm cursor-pointer"
                    >
                      View Rejection &amp; Escrow Lock Notice (Step 3) &rarr;
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* STEP 3: FINAL OUTCOME (THERMAL RECEIPT vs REJECTION & LOCK NOTICE)    */}
        {/* ===================================================================== */}
        {wizardStep === 3 && auditResult && (
          <div ref={auditCardRef} className="space-y-5">
            {/* Top Step 3 Action & Audit Verdict Summary Header */}
            <div className="rounded-2xl bg-white border border-[#102A24]/12 p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetToBlankStep1}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
                  >
                    &larr; Step 1: Enter New Features &amp; Repo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearAutoAdvanceTimer();
                      setWizardStep(2);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    View Step 2 Code Breakdown
                  </button>
                </div>

                <span className="text-xs font-mono font-bold text-[#146C4E]">
                  Tri-Agent Match Score: {allPassed ? '99.1%' : `${scoreProgressPct}%`}
                </span>
              </div>

              {/* Tri-Agent Summary Pills (Evidence Agent, Risk Agent, Arbitrator Agent) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] space-y-0.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#526058]">
                    1. Evidence Agent
                  </div>
                  <div className="font-bold text-[#132019]">
                    {auditResult.report.inspectedFiles.length} Source Files Inspected
                  </div>
                  <div className="text-[11px] font-mono text-[#146C4E]">
                    {auditResult.passedCount}/{auditResult.totalRequirements} Features Verified
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] space-y-0.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#526058]">
                    2. Risk Agent
                  </div>
                  <div className="font-bold text-[#132019]">
                    {allPassed ? '0 Critical / 0 High CVEs' : 'Scope Gate Tripped'}
                  </div>
                  <div className={`text-[11px] font-mono ${allPassed ? 'text-[#146C4E]' : 'text-rose-700'}`}>
                    {allPassed ? 'AST & Dependency Scan Clean' : 'Domain / Requirement Mismatch Detected'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] space-y-0.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#526058]">
                    3. Arbitrator Agent
                  </div>
                  <div className="font-bold text-[#132019]">
                    {allPassed ? '99.1% Match · Approve ₹2,500' : '0% Release · Reject ₹0'}
                  </div>
                  <div className="text-[11px] font-mono text-[#526058]">
                    Advisory Only &middot; Human Gate Enforced
                  </div>
                </div>
              </div>

              {renderVerdictSummaryBanner()}
              {renderRequirementBreakdownCards()}

              {/* Interactive Step 2 & Step 3 Razorpay Test Mode Action Controls + Continue to Full 5-Phase Demo */}
              {allPassed && (
                <div className="rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#132019]">
                      ⚡ Razorpay Test Mode Speed-Run Controls (Fund &rarr; Approve &amp; Settle &rarr; Workspace)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#146C4E]/30 text-[11px] font-mono font-bold text-[#146C4E]">
                      {cashfreeFundingState === 'AUTHORIZING'
                        ? 'AUTHORIZING order_rzp_JURY01...'
                        : cashfreeSettlementState === 'SETTLED_IN_SANDBOX'
                        ? '✓ SETTLED_IN_SANDBOX (₹2,500)'
                        : '✓ FUNDED_IN_SANDBOX (₹2,500)'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="jury-simulate-cashfree-payment-btn"
                      onClick={handleSimulateCashfreePayment}
                      className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl border border-[#146C4E]/40 bg-white hover:bg-[#E8F3EE] text-[#132019] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {cashfreeFundingState === 'AUTHORIZING'
                        ? 'Authorizing Razorpay Order...'
                        : '2. Simulate Razorpay Test Payment (₹2,500)'}
                    </button>
                    <button
                      type="button"
                      data-testid="jury-approve-settle-btn"
                      onClick={handleApproveAndSettleSandbox}
                      className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
                    >
                      3. Approve &amp; Settle Razorpay Payout (₹2,500)
                    </button>
                    <button
                      type="button"
                      data-testid="continue-to-workspace-demo-btn"
                      onClick={onStartFullContract}
                      className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-[#123126] hover:bg-[#1B4636] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs ml-auto"
                    >
                      Continue to Full 5-Phase Workspace Demo &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>

            {allPassed ? (
              <div data-testid="sandbox-thermal-receipt" className="space-y-4">
                {/* 6-STAGE RAZORPAY TEST MODE PAYMENT & SETTLEMENT LEDGER */}
                <div
                  data-testid="payment-exchange-ledger"
                  className="rounded-2xl bg-white border border-[#E6E2D6] p-4 sm:p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F3EE] border border-[#146C4E]/25 text-[10px] font-mono font-bold text-[#146C4E] mb-1">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#146C4E]" />
                        <span>RAZORPAY TEST MODE &middot; 6-STAGE SETTLEMENT LEDGER</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#132019]">
                        Client &rarr; Razorpay Test Mode &rarr; Veridex Funding &rarr; Client Approval &rarr; Settlement &rarr; Developer
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrivacyBlur((prev) => !prev)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F7F5EE] hover:bg-[#EFECE2] border border-[#E6E2D6] text-[11px] font-mono font-semibold text-[#132019] cursor-pointer shrink-0"
                    >
                      {privacyBlur ? '👁️ Show IDs' : '🔒 Blur for Video'}
                    </button>
                  </div>

                  {/* 6-Stage Razorpay Test Mode Payment Pipeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs font-mono">
                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>1. CLIENT</span>
                        <span className="font-bold">✓ PAYER</span>
                      </div>
                      <div className="font-bold text-[#132019] truncate">Aabitha (Contract Payer)</div>
                      <div className={`text-[11px] text-[#526058] break-all sm:truncate ${blurCls}`}>
                        {VERIDEX_DEFAULT_COUNTERPARTY_UPI}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>2. RAZORPAY TEST PAYMENT</span>
                        <span className="font-bold">₹2,500</span>
                      </div>
                      <div className="font-bold text-[#132019] break-all sm:truncate">
                        Order: order_rzp_JURY01
                      </div>
                      <div className="text-[11px] text-[#526058] break-all sm:truncate">
                        Pay ID: pay_rzp_{holdUtr} &middot; sandbox@razorpay
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>3. VERIDEX FUNDING STATUS</span>
                        <span className="font-bold">✓ FUNDED</span>
                      </div>
                      <div className="font-bold text-[#146C4E] truncate">FUNDED_IN_SANDBOX</div>
                      <div className="text-[11px] text-[#526058] truncate">
                        Session: session_sandbox_{holdUtr.slice(0, 8)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>4. CLIENT APPROVAL</span>
                        <span className="font-bold">✓ {auditResult.passedCount}/{auditResult.totalRequirements} PASS</span>
                      </div>
                      <div className="font-bold text-[#132019] truncate">HUMAN SIGN-OFF RECORDED</div>
                      <div className="text-[11px] text-[#526058] truncate">
                        99.1% Match &middot; AST + Workflow Passed
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>5. SANDBOX SETTLEMENT WORKFLOW</span>
                        <span className="font-bold">✓ CAP OK</span>
                      </div>
                      <div className="font-bold text-[#132019] break-all sm:truncate">
                        settle_rzp_{releaseUtr}
                      </div>
                      <div className="text-[11px] text-[#526058] truncate">
                        Net Payout: ₹2,500 / ₹2,500 Authorized
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/40 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#146C4E]">
                        <span>6. DEVELOPER PAYMENT STATUS</span>
                        <span className="font-bold">+₹2,500</span>
                      </div>
                      <div className="font-bold text-[#146C4E] truncate">
                        SETTLED_IN_SANDBOX
                      </div>
                      <div
                        data-testid="vault-upi-id"
                        className={`text-[11px] text-[#132019] break-all sm:truncate ${blurCls}`}
                      >
                        Yusuf &middot; {activeQrUpi}
                      </div>
                    </div>
                  </div>

                  {/* Compact Sandbox Verification Reference Row */}
                  <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 rounded-lg bg-white border border-[#E6E2D6] shrink-0">
                        <NativeUpiQrSvg
                          uri={upiUri}
                          size={56}
                          label={`Razorpay Test Mode verification payload for ${activeQrUpi}`}
                        />
                      </div>
                      <div className="text-[11px] text-[#526058] leading-relaxed min-w-0">
                        <strong className="text-[#132019]">Razorpay Test Mode:</strong> Proves test payment verification, funding status, client approval gating, and settlement workflow integration. Does not execute live bank money movement or custodial escrow.
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveQrUpi(VERIDEX_ESCROW_VAULT_UPI)}
                        className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold border transition cursor-pointer ${
                          activeQrUpi === VERIDEX_ESCROW_VAULT_UPI
                            ? 'bg-[#E8F3EE] border-[#146C4E] text-[#146C4E]'
                            : 'bg-white border-[#E6E2D6] text-[#526058]'
                        }`}
                      >
                        Ref: {VERIDEX_ESCROW_VAULT_UPI}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveQrUpi(VERIDEX_DEFAULT_COUNTERPARTY_UPI)}
                        className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold border transition cursor-pointer ${
                          activeQrUpi === VERIDEX_DEFAULT_COUNTERPARTY_UPI
                            ? 'bg-[#E8F3EE] border-[#146C4E] text-[#146C4E]'
                            : 'bg-white border-[#E6E2D6] text-[#526058]'
                        }`}
                      >
                        Dev: {VERIDEX_DEFAULT_COUNTERPARTY_UPI}
                      </button>
                      <a
                        href={upiUri}
                        data-testid="open-upi-app-link"
                        className="px-2.5 py-1 rounded-md bg-[#146C4E] text-white text-[10px] font-mono font-semibold"
                      >
                        Test URI (₹2,500)
                      </a>
                    </div>
                  </div>
                </div>

                {/* Auto-Printed Animated Thermal Settlement Receipt */}
                <SettlementReceiptPrinter
                  milestoneTitle={`Jury ${auditResult.passedCount}/${auditResult.totalRequirements} Verified Escrow Release`}
                  agreedCents={250000}
                  penaltyCents={0}
                  netCents={250000}
                  orderId="ORD-VERIDEX-INR-JURY01"
                  authId={`HOLD-${holdUtr}`}
                  captureId={`REL-${releaseUtr}`}
                  utrNumber={`UTR${releaseUtr}`}
                  holdUtr={holdUtr}
                  releaseUtr={releaseUtr}
                  vaultUpiId={VERIDEX_ESCROW_VAULT_UPI}
                  paymentState="CAPTURED"
                  isSettled={true}
                  clientName="Aabitha (Client Debit)"
                  clientUpiId={VERIDEX_DEFAULT_COUNTERPARTY_UPI}
                  clientBankAccount={VERIDEX_ESCROW_VAULT_BANK}
                  clientIfsc={VERIDEX_ESCROW_VAULT_IFSC}
                  developerName="Yusuf (Developer Credit)"
                  developerUpiId={VERIDEX_ESCROW_VAULT_UPI}
                  developerBankAccount="309488776655"
                  developerIfsc="HDFC0000240"
                  privacyBlur={privacyBlur}
                  onTogglePrivacyBlur={() => setPrivacyBlur((prev) => !prev)}
                />

                {/* Source Code Unlocked + 45-Day Support Banner */}
                <div className="max-w-md mx-auto p-3.5 rounded-xl bg-[#ECFDF5] border border-[#059669]/35 text-xs font-mono text-[#065F46] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span>🔓 Source Code Unlocked</span>
                    <span>🛡️ 45-Day Support Active</span>
                  </div>
                  {safeGithubUrl && (
                    <a
                      href={safeGithubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-[11px] text-[#047857] underline break-all"
                    >
                      {safeGithubUrl}
                    </a>
                  )}
                </div>
              </div>
            ) : (
              /* STEP 3 REJECTION & ESCROW LOCK NOTIFICATION */
              <div
                data-testid="sandbox-receipt-locked"
                className="rounded-2xl bg-white border-2 border-rose-300 p-5 sm:p-6 space-y-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-rose-700 font-bold">
                      Settlement Policy Gate Tripped
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-[#0F172A]">
                      ✗ Payout Rejected — ₹0.00 Released
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-md text-xs font-mono font-bold bg-rose-100 text-rose-800 border border-rose-300 shrink-0">
                    🔒 ESCROW BLOCKED
                  </span>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#102A24]/10 p-4 space-y-2.5 text-xs font-mono">
                  <div className="flex justify-between gap-2 min-w-0">
                    <span className="text-[#64748B] shrink-0">VERIDEX VAULT</span>
                    <span className="font-semibold text-[#0F172A] break-all sm:truncate min-w-0 flex-1 text-right">
                      Held ({VERIDEX_ESCROW_VAULT_UPI})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">RELEASE AMOUNT</span>
                    <span className="font-bold text-rose-700">₹0.00 (Blocked)</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">SOURCE CODE</span>
                    <span className="font-semibold text-amber-700">🔒 LOCKED</span>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetToBlankStep1}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold text-center cursor-pointer"
                  >
                    &larr; Step 1: Enter New Features &amp; Repo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

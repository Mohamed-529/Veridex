import React, { useMemo, useRef, useState } from 'react';
import {
  runJuryRequirementAudit,
  type JuryAuditResult,
} from '../../utils/deepCodeVerifier.ts';
import { validateGithubRepoUrl } from '../../utils/inputValidation.ts';
import {
  VERIDEX_ESCROW_VAULT_BANK,
  VERIDEX_ESCROW_VAULT_IFSC,
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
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
  requirements: [string, string, string];
  repoUrl: string;
  specText: string;
}

const JURY_PRESETS: JuryPreset[] = [
  {
    id: 'valid',
    testId: 'sandbox-chip-valid',
    label: '✓ 100% Working Match (Mohamed-529/TrustChain)',
    requirements: [
      'Multi-agent GitHub PR & commit verification engine',
      'Deterministic settlement policy & human approval gate',
      'Non-custodial INR UPI escrow hold & thermal receipt',
    ],
    repoUrl: 'https://github.com/Mohamed-529/TrustChain',
    specText:
      'Production escrow platform verifying real GitHub PR commits, running deterministic settlement policy checks with human sign-off, and printing a bilateral INR UPI escrow receipt.',
  },
  {
    id: 'partial',
    testId: 'sandbox-chip-partial',
    label: '⚠️ Half-Finished / Partial Match Test (2/3 Pass → Blocked)',
    requirements: [
      'Multi-agent GitHub PR & commit verification engine',
      'Deterministic settlement policy & human approval gate',
      'Real-time WebRTC video conferencing & screen recording room',
    ],
    repoUrl: 'https://github.com/Mohamed-529/TrustChain',
    specText:
      'Milestone requires escrow verification, deterministic settlement approval, AND a real-time WebRTC video conferencing room with screen recording.',
  },
  {
    id: 'mismatch',
    testId: 'sandbox-chip-mismatch',
    label: '✗ Complete Scope Mismatch (octocat/Hello-World → Blocked)',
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
  const [req1, setReq1] = useState(JURY_PRESETS[0].requirements[0]);
  const [req2, setReq2] = useState(JURY_PRESETS[0].requirements[1]);
  const [req3, setReq3] = useState(JURY_PRESETS[0].requirements[2]);
  const [specText, setSpecText] = useState(JURY_PRESETS[0].specText);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [repoUrl, setRepoUrl] = useState(JURY_PRESETS[0].repoUrl);
  const [activePresetId, setActivePresetId] = useState<JuryPreset['id'] | null>('valid');

  const [inputError, setInputError] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<JuryAuditResult | null>(null);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [holdUtr, setHoldUtr] = useState<string>('419283746510');
  const [releaseUtr, setReleaseUtr] = useState<string>('519299887766');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const upiUri = useMemo(
    () =>
      buildVeridexVaultUpiUri({
        amountInr: '1.00',
        transactionNote: 'Veridex Live ₹1.00 Escrow Verification Hold',
        transactionRef: 'VRDXJURY01',
      }),
    []
  );

  const blurCls = privacyBlur
    ? 'blur-[4px] select-none transition-all duration-200'
    : 'transition-all duration-200';

  const runLiveAudit = async (override?: {
    requirements?: [string, string, string];
    repoUrl?: string;
    specText?: string;
  }) => {
    const targetReqs = override?.requirements ?? [req1, req2, req3];
    const targetUrl = (override?.repoUrl ?? repoUrl).trim();
    const targetSpec = override?.specText ?? specText;

    setInputError(null);

    const nonEmptyReqs = targetReqs.map((r) => r.trim()).filter(Boolean);
    if (nonEmptyReqs.length === 0) {
      setInputError('Enter at least 1 project requirement to evaluate against the repository.');
      setAuditResult(null);
      return;
    }

    const validationErr = validateGithubRepoUrl(targetUrl);
    if (validationErr) {
      setInputError(validationErr);
      setAuditResult(null);
      return;
    }

    setAuditing(true);
    try {
      const result = await runJuryRequirementAudit({
        repoUrl: targetUrl,
        requirements: nonEmptyReqs,
        specText: targetSpec,
      });
      setAuditResult(result);
      if (result.allPassed) {
        setHoldUtr(generateSimulatedUtr('4'));
        setReleaseUtr(generateSimulatedUtr('5'));
      }
    } catch (err) {
      setInputError(
        err instanceof Error
          ? err.message
          : 'Unable to inspect repository right now. Please try again.'
      );
      setAuditResult(null);
    } finally {
      setAuditing(false);
    }
  };

  const handleSelectPreset = (preset: JuryPreset) => {
    setActivePresetId(preset.id);
    setReq1(preset.requirements[0]);
    setReq2(preset.requirements[1]);
    setReq3(preset.requirements[2]);
    setSpecText(preset.specText);
    setRepoUrl(preset.repoUrl);
    setUploadedFileName(null);
    void runLiveAudit({
      requirements: preset.requirements,
      repoUrl: preset.repoUrl,
      specText: preset.specText,
    });
  };

  const handleUploadSpecFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setInputError('Specification file must be under 2 MB.');
      return;
    }
    try {
      const rawText = await file.text();
      const cleaned = rawText
        .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .slice(0, 2400);
      setUploadedFileName(file.name);
      if (cleaned.length >= 12) {
        setSpecText(cleaned);
      }
      setInputError(null);
    } catch {
      setInputError('Could not read text from the uploaded file. Paste requirements directly instead.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const safeGithubUrl = sanitizeGithubHref(repoUrl);
  const allPassed = Boolean(auditResult?.allPassed);

  return (
    <div
      data-testid="zero-login-proof-sandbox"
      className="min-h-[100dvh] w-full bg-[#F8FAFC] text-[#0F172A] flex flex-col overflow-x-hidden pb-[env(safe-area-inset-bottom)]"
    >
      {/* DEDICATED FULL-SCREEN TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#102A24]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            {onBack && (
              <button
                type="button"
                data-testid="jury-demo-back-btn"
                onClick={onBack}
                className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-[10px] border border-[#102A24]/15 bg-[#F8FAFC] hover:bg-slate-100 text-xs sm:text-sm font-semibold text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
              >
                &larr; Back to Landing Page
              </button>
            )}
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <VeridexLogo size="sm" theme="light" showWordmark />
              <span className="text-xs font-mono text-[#64748B] truncate">
                / 45-Sec Jury Live Speed Demo
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartFullContract}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer whitespace-normal sm:whitespace-nowrap"
          >
            Start Full Client/Developer Contract &rarr;
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {/* TOP JURY GUIDANCE BANNER */}
        <section
          aria-label="Jury live verification guidance"
          className="rounded-2xl bg-[#0B1F17] text-white p-3.5 sm:p-6 border border-[#059669]/35 shadow-sm space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#4CC38A] font-semibold">
              Zero-Login Interactive Verification &bull; Live GitHub Source Audit
            </span>
            <span className="text-[11px] font-mono text-white/75">
              Strict 3/3 Gate &bull; No Fake Passes
            </span>
          </div>
          <p className="text-sm sm:text-[15px] leading-relaxed text-white/95">
            <strong className="text-white font-semibold">
              Jury 45-Second Live Verification Test:
            </strong>{' '}
            Enter 3 project requirements (or paste/upload a project specification) and provide a
            public GitHub repository URL. Veridex AI inspects real repository source files,
            interactive workflow wiring, and error-free code against every requirement. 100%
            verified repositories automatically print the INR Escrow Payout Receipt; incomplete,
            half-finished, or mismatched repositories are blocked (₹0.00) with exact failure
            keypoints.
          </p>
        </section>

        {/* MAIN 2-COLUMN WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (Cols 1-7): Presets, 3 Requirement Inputs, Repo URL, & Per-Requirement Breakdown */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="rounded-2xl bg-white border border-[#102A24]/12 p-3.5 sm:p-6 space-y-5 shadow-2xs">
              {/* 1-Tap Jury Presets */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569] font-mono">
                    1-Tap Jury Scenarios (Or Enter Your Own Below)
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    Runs live against GitHub source files
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                        className={`w-full min-w-0 min-h-[48px] px-3 py-2 rounded-xl border text-xs font-semibold text-left leading-snug whitespace-normal break-words transition-colors cursor-pointer ${tone}`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Editable Requirement Inputs */}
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
                      Requirement 1
                    </label>
                    <input
                      id="jury-req-1"
                      type="text"
                      value={req1}
                      onChange={(e) => {
                        setReq1(e.target.value);
                        setActivePresetId(null);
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
                      Requirement 2
                    </label>
                    <input
                      id="jury-req-2"
                      type="text"
                      value={req2}
                      onChange={(e) => {
                        setReq2(e.target.value);
                        setActivePresetId(null);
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
                      Requirement 3
                    </label>
                    <input
                      id="jury-req-3"
                      type="text"
                      value={req3}
                      onChange={(e) => {
                        setReq3(e.target.value);
                        setActivePresetId(null);
                      }}
                      placeholder="e.g., Non-custodial INR UPI escrow hold & thermal receipt"
                      className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/18 text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Optional Project Specification / PDF Upload */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="jury-spec-text"
                      className="text-xs font-semibold text-[#475569]"
                    >
                      Optional Project Specification / PRD Notes
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".txt,.md,.pdf"
                        onChange={handleUploadSpecFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg border border-[#102A24]/15 bg-[#F8FAFC] hover:bg-slate-100 text-[11px] font-medium text-[#0F172A] cursor-pointer"
                      >
                        Upload Spec (.txt / .md / .pdf)
                      </button>
                    </div>
                  </div>
                  {uploadedFileName && (
                    <div className="text-[11px] font-mono text-[#059669]">
                      Loaded specification file: {uploadedFileName}
                    </div>
                  )}
                  <textarea
                    id="jury-spec-text"
                    rows={2}
                    value={specText}
                    onChange={(e) => setSpecText(e.target.value)}
                    placeholder="Optional: paste technical acceptance criteria or upload a specification..."
                    className="w-full min-w-0 max-w-full resize-y px-3.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#102A24]/15 text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#059669] focus:bg-white"
                  />
                </div>

                {/* GitHub Repository URL + Primary Audit Button */}
                <div className="space-y-1.5 pt-1 border-t border-[#102A24]/10">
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
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-semibold text-center transition-colors cursor-pointer whitespace-normal sm:whitespace-nowrap shrink-0 shadow-xs"
                    >
                      {auditing ? 'Inspecting Source Code...' : 'Run AI Code & Workflow Check'}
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

            {/* PER-REQUIREMENT BREAKDOWN CARDS */}
            {auditResult && (
              <div className="space-y-4">
                {/* Verdict Banner */}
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
                    <div className="text-sm sm:text-base font-bold leading-snug">
                      {auditResult.allPassed
                        ? '✓ 3/3 REQUIREMENTS & WORKFLOWS VERIFIED (100% MATCH) — ESCROW PAYOUT RELEASED'
                        : `✗ PAYOUT BLOCKED (₹0.00 PERMITTED) — ${auditResult.passedCount}/${auditResult.totalRequirements} Requirements Verified`}
                    </div>
                    <span className="text-xs font-mono font-semibold break-all sm:truncate">
                      {auditResult.report.repoOwner}/{auditResult.report.repoName} &bull;{' '}
                      {auditResult.report.inspectedFiles.length} source file(s)
                    </span>
                  </div>

                  {/* Keypoints of Failure (shown strictly when blocked) */}
                  {!auditResult.allPassed && auditResult.failureKeypoints.length > 0 && (
                    <div
                      data-testid="sandbox-failure-keypoints"
                      className="rounded-xl bg-white/90 border border-rose-200 p-3.5 space-y-1.5"
                    >
                      <div className="text-xs font-bold uppercase tracking-wider text-rose-800 font-mono">
                        Keypoints of Failure (Payout Frozen at ₹0.00)
                      </div>
                      <ul className="space-y-1 text-xs text-rose-950 list-disc pl-4">
                        {auditResult.failureKeypoints.map((point, i) => (
                          <li key={i} className="break-words leading-relaxed">
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Individual Requirement 1, 2, 3 Breakdown Cards */}
                <div className="space-y-3">
                  {auditResult.requirements.map((reqCheck) => (
                    <div
                      key={reqCheck.index}
                      data-testid={`requirement-result-${reqCheck.index}`}
                      className={`rounded-2xl border p-4 space-y-2.5 bg-white ${
                        reqCheck.passed
                          ? 'border-[#059669]/30'
                          : 'border-rose-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
                            Requirement {reqCheck.index}
                          </div>
                          <div className="text-sm font-semibold text-[#0F172A] break-words">
                            {reqCheck.requirement}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                            reqCheck.passed
                              ? 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30'
                              : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {reqCheck.passed ? '✓ WORKFLOW VERIFIED' : '✗ FAILED / MISSING IN CODE'}
                        </span>
                      </div>

                      <p
                        className={`text-xs leading-relaxed break-words ${
                          reqCheck.passed ? 'text-[#334155]' : 'text-rose-800 font-medium'
                        }`}
                      >
                        {reqCheck.passed ? reqCheck.evidenceSummary : reqCheck.failureReason}
                      </p>

                      {reqCheck.matchedFiles.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {reqCheck.matchedFiles.map((file) => (
                            <div
                              key={file.path}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#102A24]/10 flex items-center justify-between gap-2 text-[11px] font-mono min-w-0"
                            >
                              <span className="truncate text-[#0F172A] font-medium">
                                {file.path}
                              </span>
                              <span className="text-[10px] text-[#059669] font-bold shrink-0">
                                {file.lineCount}L
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (Cols 8-12): Strictly Gated 3-Party Escrow Payout & Automatic Thermal Receipt */}
          <div className="lg:col-span-5 space-y-4 min-w-0">
            {allPassed && auditResult ? (
              <div data-testid="sandbox-thermal-receipt" className="space-y-4">
                {/* 3-Party Escrow Flow & Live 0ms Native SVG Vault QR Card */}
                <div className="rounded-2xl bg-white border border-[#059669]/35 p-4 sm:p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#059669] font-bold">
                        3-Party Bilateral Escrow Released
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                        Client &rarr; Veridex Vault &rarr; Developer UPI
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrivacyBlur((prev) => !prev)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#102A24]/15 text-[11px] font-mono font-semibold text-[#0F172A] cursor-pointer shrink-0"
                    >
                      {privacyBlur ? '👁️ Show UPI/Bank' : '🔒 Blur for Video'}
                    </button>
                  </div>

                  {/* 0ms Native SVG QR + Deep Link */}
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#102A24]/10 flex flex-col sm:flex-row items-center gap-3.5">
                    <div className="p-2 rounded-xl bg-white border border-[#102A24]/12 shrink-0">
                      <NativeUpiQrSvg
                        uri={upiUri}
                        size={120}
                        label={`Scannable UPI QR for ${VERIDEX_ESCROW_VAULT_UPI}`}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left w-full">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#059669] font-bold">
                        {VERIDEX_ESCROW_VAULT_NAME}
                      </div>
                      <div
                        data-testid="vault-upi-id"
                        className={`text-xs font-mono font-bold text-[#0F172A] break-all sm:truncate ${blurCls}`}
                      >
                        {VERIDEX_ESCROW_VAULT_UPI}
                      </div>
                      <div className={`text-[11px] font-mono text-[#64748B] ${blurCls}`}>
                        IFSC: {VERIDEX_ESCROW_VAULT_IFSC}
                      </div>
                      <a
                        href={upiUri}
                        data-testid="open-upi-app-link"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold text-center inline-flex items-center justify-center gap-1.5 transition-colors mt-1"
                      >
                        Open GPay / PhonePe (₹1.00)
                      </a>
                    </div>
                  </div>
                </div>

                {/* Auto-Printed Animated Thermal Settlement Receipt */}
                <SettlementReceiptPrinter
                  milestoneTitle="Jury 3/3 Verified Escrow Release"
                  agreedCents={100}
                  penaltyCents={0}
                  netCents={100}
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
                  clientUpiId="aabithaansari2007@okhdfcbank"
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
              /* STRICTLY LOCKED ESCROW PANEL (No Receipt Printed Until 3/3 Pass) */
              <div
                data-testid="sandbox-receipt-locked"
                className="rounded-2xl bg-white border border-[#102A24]/12 p-3.5 sm:p-6 space-y-4 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#102A24]/10 pb-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                      Escrow Payout Gate
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">
                      {auditResult
                        ? 'Receipt Locked — ₹0.00 Released'
                        : 'Awaiting 3/3 Live Code Verification'}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                      auditResult
                        ? 'bg-rose-100 text-rose-800 border border-rose-300'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {auditResult ? '🔒 BLOCKED' : '⏳ STANDBY'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                  {auditResult
                    ? `Veridex Policy Engine blocked disbursement because only ${auditResult.passedCount}/${auditResult.totalRequirements} requirements passed live source code & workflow inspection. Client funds remain safely held (₹0.00 released) and the thermal settlement receipt is locked.`
                    : 'Click any 1-tap Jury Preset or enter 3 custom requirements + a public GitHub URL and press "Run AI Code & Workflow Check". The animated INR Thermal Settlement Receipt prints automatically only when 100% of requirements and workflows are verified.'}
                </p>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#102A24]/10 p-3.5 space-y-2 text-xs font-mono">
                  <div className="flex justify-between gap-2 min-w-0">
                    <span className="text-[#64748B] shrink-0">VERIDEX VAULT</span>
                    <span className="font-semibold text-[#0F172A] break-all sm:truncate min-w-0 flex-1 text-right">
                      {VERIDEX_ESCROW_VAULT_UPI}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">PERMITTED RELEASE</span>
                    <span
                      className={`font-bold ${
                        auditResult ? 'text-rose-700' : 'text-[#475569]'
                      }`}
                    >
                      ₹0.00
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#64748B]">SOURCE CODE ACCESS</span>
                    <span className="font-semibold text-amber-700">🔒 LOCKED</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

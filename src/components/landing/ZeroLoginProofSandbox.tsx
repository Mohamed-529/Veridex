import React, { useState } from 'react';
import { runStrictDeepCodeVerification } from '../../utils/deepCodeVerifier.ts';
import { validateGithubRepoUrl } from '../../utils/inputValidation.ts';
import type { DeepCodeInspectionReport } from '../../utils/localWorkflowStore.ts';
import {
  VERIDEX_ESCROW_VAULT_BANK,
  VERIDEX_ESCROW_VAULT_IFSC,
  VERIDEX_ESCROW_VAULT_UPI,
  buildVeridexVaultUpiUri,
} from '../../utils/escrowVault.ts';
import { SettlementReceiptPrinter } from '../reviews/SettlementReceiptPrinter.tsx';

interface ZeroLoginProofSandboxProps {
  onStartFullContract: () => void;
}

const TARGET_SCOPE_TITLE =
  'Autonomous milestone verification & escrow payout engine';
const TARGET_SCOPE_DESC =
  'Multi-agent GitHub PR and commit verification, deterministic settlement policy calculation, and non-custodial escrow payment authorization and capture.';

/**
 * Crisp inline 21x21 QR Code SVG with real QR finder patterns and deterministic data modules
 * so it renders in 0ms on both mobile and desktop even under strict CSP or offline network rules,
 * paired with a live scannable qrserver image + fallback.
 */
function VaultUpiQrGraphic({ upiUri }: { upiUri: string }) {
  const [imgFailed, setImgFailed] = useState(false);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(
    upiUri
  )}`;

  const size = 21;
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const isFinderDark = (r: number, c: number) => {
    const lr = r >= size - 7 ? r - (size - 7) : r;
    const lc = c >= size - 7 ? c - (size - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const isModuleDark = (r: number, c: number) => {
    if (isFinder(r, c)) return isFinderDark(r, c);
    if (r === 6 || c === 6) return (r + c) % 2 === 0;
    const idx = r * size + c;
    const ch = upiUri.charCodeAt(idx % upiUri.length);
    return ((ch + r * 17 + c * 31) & 3) !== 0;
  };

  return (
    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl bg-white p-2 border border-[#102A24]/15 shadow-xs flex items-center justify-center shrink-0 mx-auto sm:mx-0">
      {!imgFailed ? (
        <img
          src={qrUrl}
          alt={`Scannable UPI QR for ${VERIDEX_ESCROW_VAULT_UPI}`}
          className="w-full h-full object-contain"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-full"
          role="img"
          aria-label={`UPI QR for ${VERIDEX_ESCROW_VAULT_UPI}`}
        >
          <rect width={size} height={size} fill="#ffffff" />
          {Array.from({ length: size }).map((_, r) =>
            Array.from({ length: size }).map((__, c) =>
              isModuleDark(r, c) ? (
                <rect
                  key={`${r}-${c}`}
                  x={c}
                  y={r}
                  width={1}
                  height={1}
                  fill="#0b1f17"
                />
              ) : null
            )
          )}
        </svg>
      )}
    </div>
  );
}

export function ZeroLoginProofSandbox({
  onStartFullContract,
}: ZeroLoginProofSandboxProps) {
  const [repoUrl, setRepoUrl] = useState('https://github.com/Mohamed-529/TrustChain');
  const [inputError, setInputError] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<DeepCodeInspectionReport | null>(
    null
  );
  const [escrowStep, setEscrowStep] = useState<'IDLE' | 'HELD' | 'SETTLED'>('IDLE');
  const [privacyBlur, setPrivacyBlur] = useState(false);

  const upiUri = buildVeridexVaultUpiUri({
    amountInr: '1.00',
    transactionNote: 'Veridex Live ₹1.00 Escrow Verification Hold',
    transactionRef: 'VRDXLIVE01',
  });

  const holdUtr = 'UTR419283746510';
  const releaseUtr = 'UTR419299887766';
  const isAuditPassed = Boolean(auditReport && auditReport.passedZeroTolerance);

  const runLiveRepoAudit = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? repoUrl).trim();
    if (overrideUrl !== undefined) {
      setRepoUrl(overrideUrl);
    }
    setInputError(null);

    const validationErr = validateGithubRepoUrl(targetUrl);
    if (validationErr) {
      setInputError(validationErr);
      setAuditReport(null);
      setEscrowStep('IDLE');
      return;
    }

    setAuditing(true);
    setEscrowStep('IDLE');
    try {
      const report = await runStrictDeepCodeVerification({
        repoUrl: targetUrl,
        commitSha: '0f8a49dfe7a43578',
        branch: 'main',
        contractTitle: TARGET_SCOPE_TITLE,
        contractDescription: TARGET_SCOPE_DESC,
        milestoneTitle: 'Milestone 1: Verification & Escrow Settlement Engine',
        milestoneDescription: TARGET_SCOPE_DESC,
      });
      setAuditReport(report);
    } catch (err) {
      setInputError(
        err instanceof Error
          ? err.message
          : 'Unable to inspect repository right now. Please try again.'
      );
      setAuditReport(null);
    } finally {
      setAuditing(false);
    }
  };

  const handleSimulateHoldAndRelease = () => {
    if (!isAuditPassed) return;
    setEscrowStep('SETTLED');
  };

  const blurCls = privacyBlur
    ? 'blur-[4px] select-none transition-all duration-200'
    : 'transition-all duration-200';

  return (
    <section
      data-testid="zero-login-proof-sandbox"
      className="w-full bg-white border-b border-[#102A24]/[0.08] py-8 sm:py-12 px-3 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Compact Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#059669]/10 text-[#059669] border border-[#059669]/25 font-mono text-[11px] font-semibold">
                ZERO-LOGIN LIVE SANDBOX
              </span>
              <span className="text-xs font-mono text-[#64748B]">
                10-Second Real GitHub Audit + Live ₹1.00 UPI Escrow Vault
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              Try Live Code Verification &amp; ₹1 UPI Escrow Hold Instantly
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartFullContract}
            className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer shrink-0"
          >
            Start Full Client/Developer Contract &rarr;
          </button>
        </div>

        {/* Main 2-Column Interactive Card (Stacks cleanly on 360px-430px mobile, side-by-side on lg desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (Cols 1-7): Real Requirement-to-Repo Verification */}
          <div className="lg:col-span-7 rounded-2xl bg-[#F8FAFC] border border-[#102A24]/12 p-4 sm:p-6 space-y-4 min-w-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#102A24]/10 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-[#059669] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                    Instant Live GitHub Requirement-to-Repo Audit
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Evidence Agent + Risk Agent + Policy Engine inspect real repository source files
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#102A24]/12 text-[10px] font-mono font-semibold text-[#0F172A] shrink-0">
                NO FAKE PASSES
              </span>
            </div>

            {/* Target Scope Pill */}
            <div className="p-3 rounded-xl bg-white border border-[#102A24]/10 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#059669]">
                  Contract Target Scope
                </span>
                <span className="text-[10px] font-mono text-[#64748B]">
                  Zero-Tolerance Source File Gate
                </span>
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                &ldquo;{TARGET_SCOPE_TITLE}&rdquo;
              </div>
            </div>

            {/* 1-Tap Repo Test Chips */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#475569] block">
                Tap a preset repository or paste any public GitHub repository URL:
              </span>
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="sandbox-chip-valid"
                  onClick={() =>
                    void runLiveRepoAudit('https://github.com/Mohamed-529/TrustChain')
                  }
                  className="w-full sm:w-auto min-w-0 max-w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#059669]/30 text-[#065F46] text-xs font-mono font-semibold text-left sm:text-center whitespace-normal break-words transition cursor-pointer"
                >
                  ✓ Mohamed-529/TrustChain (Valid Match)
                </button>
                <button
                  type="button"
                  data-testid="sandbox-chip-mismatch"
                  onClick={() =>
                    void runLiveRepoAudit('https://github.com/octocat/Hello-World')
                  }
                  className="w-full sm:w-auto min-w-0 max-w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-rose-300 text-rose-800 text-xs font-mono font-semibold text-left sm:text-center whitespace-normal break-words transition cursor-pointer"
                >
                  ✗ octocat/Hello-World (Mismatch Test)
                </button>
              </div>
            </div>

            {/* GitHub Repo URL Input + Audit Live Repo CTA */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="url"
                  data-testid="sandbox-repo-input"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    if (inputError) setInputError(null);
                  }}
                  placeholder="https://github.com/owner/repository"
                  aria-label="Public GitHub repository URL"
                  className="w-full min-w-0 sm:flex-1 min-h-[44px] px-3.5 py-2 rounded-[10px] bg-white border border-[#102A24]/20 text-base sm:text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
                />
                <button
                  type="button"
                  data-testid="sandbox-audit-btn"
                  disabled={auditing}
                  onClick={() => void runLiveRepoAudit()}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold text-center transition cursor-pointer shrink-0 shadow-xs"
                >
                  {auditing ? 'Auditing Source Files...' : 'Audit Live Repo'}
                </button>
              </div>

              {inputError && (
                <div
                  data-testid="sandbox-validation-error"
                  className="p-3 rounded-xl bg-[#FEF2F2] border border-rose-300 text-rose-800 text-xs font-medium"
                >
                  ⚠️ {inputError}
                </div>
              )}
            </div>

            {/* Live Audit Verdict Card */}
            {auditReport && (
              <div
                data-testid="sandbox-audit-verdict"
                data-verdict={
                  auditReport.passedZeroTolerance ? 'VERIFIED' : 'SCOPE_MISMATCH'
                }
                className={`p-4 rounded-xl border space-y-3 ${
                  auditReport.passedZeroTolerance
                    ? 'bg-[#ECFDF5]/90 border-[#059669]/35 text-[#064E3B]'
                    : 'bg-[#FEF2F2] border-rose-300 text-rose-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                        auditReport.passedZeroTolerance
                          ? 'bg-[#059669] text-white'
                          : 'bg-rose-700 text-white'
                      }`}
                    >
                      {auditReport.passedZeroTolerance
                        ? '✓ VERIFIED · 100% SCOPE MATCH'
                        : '✗ SCOPE MISMATCH (₹0.00 PAYOUT)'}
                    </span>
                    <span className="text-xs font-mono font-semibold break-all sm:truncate">
                      {auditReport.repoOwner}/{auditReport.repoName}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold">
                    {auditReport.passedZeroTolerance
                      ? 'Permitted: ₹1.00 (100%)'
                      : 'Permitted: ₹0.00 (Blocked)'}
                  </span>
                </div>

                {/* Inspected Source Files List */}
                {auditReport.inspectedFiles.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono font-semibold opacity-85">
                      Real Inspected Source Files ({auditReport.inspectedFiles.length}{' '}
                      files verified from GitHub):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {auditReport.inspectedFiles.slice(0, 4).map((f) => (
                        <div
                          key={f.path}
                          className="px-2.5 py-1.5 rounded-lg bg-white/90 border border-black/10 flex items-center justify-between gap-2 text-[11px] font-mono"
                        >
                          <span className="truncate text-[#0F172A] font-medium">
                            {f.path}
                          </span>
                          <span className="text-[10px] text-[#059669] font-bold shrink-0">
                            {f.lineCount}L ✓
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed">
                    {auditReport.findings[0]?.detail ??
                      'Zero matching application source files found in this repository.'}
                  </p>
                )}

                {!auditReport.passedZeroTolerance && auditReport.findings.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-white/80 border border-rose-200 text-[11px] font-mono text-rose-900 space-y-1">
                    <div className="font-bold">
                      Policy Gate Blocked ({auditReport.findings.length} critical finding
                      {auditReport.findings.length > 1 ? 's' : ''}):
                    </div>
                    <div className="break-words">
                      &bull; {auditReport.findings[0].detail}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (Cols 8-12): Live ₹1 Veridex Vault QR & Thermal Receipt */}
          <div className="lg:col-span-5 rounded-2xl bg-[#F8FAFC] border border-[#102A24]/12 p-4 sm:p-6 space-y-4 min-w-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#102A24]/10 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-[#0F172A] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                    Live ₹1.00 Veridex Escrow Vault &amp; Receipt
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Scannable UPI QR + Bilateral Hold &rarr; Developer Release Proof
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyBlur((prev) => !prev)}
                className="px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 border border-[#102A24]/15 text-[10px] font-mono font-semibold text-[#0F172A] cursor-pointer shrink-0"
              >
                {privacyBlur ? '👁️ Show UPI/Bank' : '🔒 Blur for Video'}
              </button>
            </div>

            {/* Scannable UPI QR + Vault Details Box */}
            <div className="p-3.5 rounded-xl bg-white border border-[#102A24]/10 flex flex-col sm:flex-row items-center sm:items-start gap-3.5">
              <VaultUpiQrGraphic upiUri={upiUri} />

              <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left w-full">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#059669] font-bold block">
                    Veridex Non-Custodial Escrow Vault
                  </span>
                  <div
                    data-testid="vault-upi-id"
                    className={`text-xs sm:text-sm font-mono font-bold text-[#0F172A] break-all ${blurCls}`}
                  >
                    {VERIDEX_ESCROW_VAULT_UPI}
                  </div>
                  <div className={`text-[11px] font-mono text-[#64748B] ${blurCls}`}>
                    Acct: {VERIDEX_ESCROW_VAULT_BANK} &bull; IFSC: {VERIDEX_ESCROW_VAULT_IFSC}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <a
                    href={upiUri}
                    data-testid="open-upi-app-link"
                    className="w-full sm:w-auto min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold text-center flex items-center justify-center gap-1.5 transition"
                  >
                    <span>📲</span>
                    <span>Open GPay / PhonePe (₹1.00)</span>
                  </a>
                </div>
              </div>
            </div>

            {/* 1-Tap Simulate Hold -> Release & Print Receipt Button (Enabled ONLY when audit passes) */}
            <div className="space-y-2">
              <button
                type="button"
                data-testid="sandbox-release-receipt-btn"
                disabled={!isAuditPassed}
                onClick={handleSimulateHoldAndRelease}
                title={
                  !isAuditPassed
                    ? 'Run a passing GitHub Repo Audit in Step 1 first to unlock escrow payout release'
                    : 'Simulate ₹1.00 Hold -> Release to Developer UPI & Print Thermal Receipt'
                }
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-[10px] text-xs sm:text-sm font-bold text-center transition shadow-xs ${
                  isAuditPassed
                    ? 'bg-[#059669] hover:bg-[#047857] text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {escrowStep === 'SETTLED' && isAuditPassed
                  ? '✓ ₹1.00 Released & Thermal Receipt Printed Below'
                  : isAuditPassed
                  ? '⚡ Simulate Hold → Release & Print Thermal Receipt (₹1.00)'
                  : '🔒 Pass Live Repo Audit in Step 1 to Unlock ₹1 UPI Release'}
              </button>
            </div>

            {/* Animated Thermal Receipt Output */}
            {escrowStep === 'SETTLED' && isAuditPassed && (
              <div data-testid="sandbox-thermal-receipt" className="pt-1 space-y-2">
                <SettlementReceiptPrinter
                  milestoneTitle="Live Sandbox Verification & ₹1 Escrow"
                  agreedCents={100}
                  penaltyCents={0}
                  netCents={100}
                  orderId="ORD-VERIDEX-INR-LIVE01"
                  authId={`HOLD-${holdUtr}`}
                  captureId={`REL-${releaseUtr}`}
                  utrNumber={releaseUtr}
                  holdUtr={holdUtr}
                  releaseUtr={releaseUtr}
                  vaultUpiId={VERIDEX_ESCROW_VAULT_UPI}
                  paymentState="CAPTURED"
                  isSettled={true}
                  clientName={`Client -> Vault (${VERIDEX_ESCROW_VAULT_UPI})`}
                  clientUpiId={VERIDEX_ESCROW_VAULT_UPI}
                  clientBankAccount={VERIDEX_ESCROW_VAULT_BANK}
                  clientIfsc={VERIDEX_ESCROW_VAULT_IFSC}
                  developerName="Verified Repository Developer"
                  developerUpiId="arjun.dev@okhdfcbank"
                  developerBankAccount="309488776655"
                  developerIfsc="HDFC0000240"
                  privacyBlur={privacyBlur}
                  onTogglePrivacyBlur={() => setPrivacyBlur((prev) => !prev)}
                />
                <div className="p-2.5 rounded-xl bg-[#ECFDF5] border border-[#059669]/30 text-[11px] font-mono text-[#065F46] flex flex-wrap items-center justify-between gap-2">
                  <span>🔓 Source Code Unlocked: {auditReport?.repoOwner}/{auditReport?.repoName}</span>
                  <span className="font-bold">🛡️ 45-Day Support Active</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

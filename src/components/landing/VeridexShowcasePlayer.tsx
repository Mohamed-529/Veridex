import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface VeridexShowcasePlayerProps {
  onGetStarted: () => void;
  onLaunchJuryDemo?: () => void;
}

interface SpotlightStage {
  id: 1 | 2 | 3 | 4;
  tabLabel: string;
  shortLabel: string;
  durationMs: number;
  headline: string;
  client: {
    persona: string;
    upi: string;
    actionLabel: string;
    amountTag: string;
    statusLabel: string;
    statusTone: 'emerald' | 'amber' | 'rose';
    telemetry: string[];
  };
  core: {
    engineTitle: string;
    vaultOrGate: string;
    verdictLabel: string;
    verdictTone: 'emerald' | 'both' | 'slate';
    negativeCheck?: {
      label: string;
      detail: string;
    };
    positiveCheck: {
      label: string;
      detail: string;
    };
    metrics: { label: string; value: string }[];
  };
  developer: {
    persona: string;
    upi: string;
    workspaceState: string;
    stateTone: 'emerald' | 'amber' | 'slate';
    deliverableOrCredit: string;
    telemetry: string[];
  };
}

const SPOTLIGHT_STAGES: SpotlightStage[] = [
  {
    id: 1,
    tabLabel: '01 · Freeze Hold',
    shortLabel: '01 · Hold',
    durationMs: 6500,
    headline: 'Client freezes milestone ₹ into Veridex Vault before Developer writes code',
    client: {
      persona: 'Aabitha · Client Buyer',
      upi: 'aabithaansari2007@okhdfcbank',
      actionLabel: 'Pre-Work UPI Escrow Hold',
      amountTag: '-₹25,000.00',
      statusLabel: 'HOLD UTR VERIFIED',
      statusTone: 'emerald',
      telemetry: [
        'Vault Target: yusuff.a968-1@okhdfcbank',
        'Hold UTR: 419283746510 (12-Digit NPCI)',
        'Hold Window: 29-Day Non-Custodial Lock',
      ],
    },
    core: {
      engineTitle: 'Veridex Escrow Vault Ledger',
      vaultOrGate: 'yusuff.a968-1@okhdfcbank',
      verdictLabel: 'ESCROW FROZEN · 29D HOLD',
      verdictTone: 'emerald',
      negativeCheck: {
        label: '✗ Unverified / <12-Digit UTR Rejected',
        detail: 'Malformed UTR strings cannot unlock Developer start state',
      },
      positiveCheck: {
        label: '✓ ₹25,000.00 Frozen in Platform Vault',
        detail: 'Zero-dependency Native SVG UPI QR + 12-digit Hold UTR sealed',
      },
      metrics: [
        { label: 'VAULT STATE', value: 'FROZEN' },
        { label: 'HOLD CAP', value: '₹25,000.00' },
        { label: 'REPO ACCESS', value: 'LOCKED' },
      ],
    },
    developer: {
      persona: 'Yusuf · Assigned Developer',
      upi: 'yusuff.a968-1@okhdfcbank',
      workspaceState: '✓ Escrow Locked — Safe to Code',
      stateTone: 'emerald',
      deliverableOrCredit: 'Milestone 1 Unlocked for Delivery',
      telemetry: [
        'Guaranteed Vault Backing: ₹25,000.00',
        'Source Protection: Client Locked Until Payout',
        'Stage 1 GitHub PR & SHA Intake Ready',
      ],
    },
  },
  {
    id: 2,
    tabLabel: '02 · AI Code Audit (Pass vs Fail)',
    shortLabel: '02 · AI Audit',
    durationMs: 7500,
    headline: '5-Layer Tri-Agent Deep Code Audit blocks mismatches (₹0) & verifies 3/3 workflows',
    client: {
      persona: 'Aabitha · Client Buyer',
      upi: 'aabithaansari2007@okhdfcbank',
      actionLabel: 'Live Verification Telemetry',
      amountTag: '₹25,000.00 HELD',
      statusLabel: 'SOURCE CODE PROTECTED',
      statusTone: 'amber',
      telemetry: [
        'Client sees file-level proof & line counts',
        'Raw repository archive stays locked until payout',
        'Zero risk of paying for stub or empty repos',
      ],
    },
    core: {
      engineTitle: 'Tri-Agent Deep Source & AST Engine',
      vaultOrGate: 'Evidence · Risk · Deterministic Policy',
      verdictLabel: 'PASS VS FAIL GATE',
      verdictTone: 'both',
      negativeCheck: {
        label: '✗ Mismatch Blocked (₹0.00 Permitted)',
        detail: 'octocat/Hello-World or TODO stubs → 0/3 Pass · Stage 3 Locked',
      },
      positiveCheck: {
        label: '✓ 3/3 Verified (100% Match · 0 CVEs)',
        detail: 'Mohamed-529/Veridex · SHA 3e4e90ce6cee · 210+ files audited',
      },
      metrics: [
        { label: 'AST / DIFF', value: '3/3 PASS' },
        { label: 'CVE SCAN', value: '0 CRIT/HIGH' },
        { label: 'PAYOUT CAP', value: '100% (₹25K)' },
      ],
    },
    developer: {
      persona: 'Yusuf · Assigned Developer',
      upi: 'yusuff.a968-1@okhdfcbank',
      workspaceState: '✓ PR #1 & SHA 3e4e90ce6cee Verified',
      stateTone: 'emerald',
      deliverableOrCredit: 'ReviewsPage.tsx +135 · deepCodeVerifier.ts +94',
      telemetry: [
        'Repo: github.com/Mohamed-529/Veridex',
        'Evidence Agent: 3/3 Requirements Mapped',
        'Policy Engine: ₹25,000.00 Eligible for Sign-Off',
      ],
    },
  },
  {
    id: 3,
    tabLabel: '03 · Fiduciary Sign-Off',
    shortLabel: '03 · Sign-Off',
    durationMs: 6000,
    headline: 'Human fiduciary approval gate prevents autonomous AI capture without Client sign-off',
    client: {
      persona: 'Aabitha · Client Reviewer',
      upi: 'aabithaansari2007@okhdfcbank',
      actionLabel: 'Stage 3 Fiduciary Approval',
      amountTag: 'APPROVE ₹25,000.00',
      statusLabel: 'HUMAN SIGN-OFF RECORDED',
      statusTone: 'emerald',
      telemetry: [
        'Reviewed 3/3 verified requirements & file diffs',
        'Signed fiduciary rationale on audit ledger',
        'Unlocked Client-Controlled Stage 4 UPI Release',
      ],
    },
    core: {
      engineTitle: 'Deterministic Settlement Policy Gate',
      vaultOrGate: 'Human-in-the-Loop Fiduciary Lock',
      verdictLabel: 'RELEASE AUTHORIZED',
      verdictTone: 'emerald',
      negativeCheck: {
        label: '✗ Zero Autonomous AI Payout Capture',
        detail: 'AI agents can recommend, never transfer or capture funds',
      },
      positiveCheck: {
        label: '✓ Client Fiduciary Signature Sealed',
        detail: 'Destination UPI locked to yusuff.a968-1@okhdfcbank',
      },
      metrics: [
        { label: 'AI VERDICT', value: 'APPROVE' },
        { label: 'HUMAN GATE', value: 'SIGNED' },
        { label: 'RELEASE CAP', value: '₹25,000.00' },
      ],
    },
    developer: {
      persona: 'Yusuf · Assigned Developer',
      upi: 'yusuff.a968-1@okhdfcbank',
      workspaceState: '✓ Client Signed Off — Payout Queued',
      stateTone: 'emerald',
      deliverableOrCredit: 'Registered UPI QR Active for Instant Credit',
      telemetry: [
        'Beneficiary UPI: yusuff.a968-1@okhdfcbank',
        'Bank Rail: HDFC0001234 · 9182••••4821',
        'Awaiting 12-Digit Release UTR Confirmation',
      ],
    },
  },
  {
    id: 4,
    tabLabel: '04 · UPI Release & Receipt',
    shortLabel: '04 · Settlement',
    durationMs: 7000,
    headline: 'Bilateral UPI release prints thermal receipt, unlocks GitHub code & starts 45-day warranty',
    client: {
      persona: 'Aabitha · Client Buyer',
      upi: 'aabithaansari2007@okhdfcbank',
      actionLabel: 'Delivery & Warranty Unlocked',
      amountTag: 'SETTLED · ₹25,000.00',
      statusLabel: '🔓 SOURCE CODE UNLOCKED',
      statusTone: 'emerald',
      telemetry: [
        'Unlocked: Mohamed-529/Veridex Full Source Archive',
        '45-Day Post-Settlement Warranty Active (45d left)',
        'SHA-256 Cryptographic Evidence Passport Sealed',
      ],
    },
    core: {
      engineTitle: 'Thermal Settlement Receipt Printer',
      vaultOrGate: 'HOLD 419283746510 → REL 519299887766',
      verdictLabel: 'SETTLED · BILATERAL PROOF',
      verdictTone: 'emerald',
      positiveCheck: {
        label: '✓ 3-Party Bilateral Exchange Sealed',
        detail: 'Client Debit → Veridex Vault → Developer Credit (+🔒 Video Blur Toggle)',
      },
      metrics: [
        { label: 'HOLD UTR', value: '419283746510' },
        { label: 'RELEASE UTR', value: '519299887766' },
        { label: 'WARRANTY', value: '45 DAYS' },
      ],
    },
    developer: {
      persona: 'Yusuf · Assigned Developer',
      upi: 'yusuff.a968-1@okhdfcbank',
      workspaceState: '+₹25,000.00 CREDITED TO UPI',
      stateTone: 'emerald',
      deliverableOrCredit: 'Release UTR: 519299887766 · Instant INR Payout',
      telemetry: [
        'Credited: +₹25,000.00 to yusuff.a968-1@okhdfcbank',
        'Thermal Receipt & Audit Ledger Exported',
        '45-Day Defect & Support SLA Timer Running',
      ],
    },
  },
];

export function VeridexShowcasePlayer({
  onGetStarted,
  onLaunchJuryDemo,
}: VeridexShowcasePlayerProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [stageProgress, setStageProgress] = useState(0);
  const [privacyBlur, setPrivacyBlur] = useState(false);

  const currentStage = SPOTLIGHT_STAGES[activeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = 50;
    const increment = (stepMs / currentStage.durationMs) * 100;

    const timer = window.setInterval(() => {
      setStageProgress((prev) => {
        if (prev + increment >= 100) {
          setActiveIdx((idx) => (idx + 1) % SPOTLIGHT_STAGES.length);
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, activeIdx, currentStage.durationMs]);

  const handleSelectStage = (index: number) => {
    setActiveIdx(index);
    setStageProgress(0);
  };

  const maskValue = (val: string) => {
    if (!privacyBlur) return val;
    return val
      .replace(/([a-zA-Z0-9._-]{3})[a-zA-Z0-9._-]+(@[a-zA-Z0-9]+)/g, '$1••••$2')
      .replace(/\b(\d{4})\d{4}(\d{4})\b/g, '$1••••$2');
  };

  return (
    <div className="w-full max-w-7xl mx-auto">
      <div className="rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#171717]/[0.08] shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)]">
        {/* TOP STUDIO HEADER BAR: Quiet Pause/Restart Dot + 4 Minimal Magnetic Stage Tabs with Live Progress Fill */}
        <div className="bg-[#0F172A] text-[#F8FAFC] px-3.5 sm:px-5 py-3 border-b border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Quiet one-click pause/restart dot + stage label */}
            <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={isPlaying ? 'Pause bilateral simulation' : 'Resume bilateral simulation'}
                title={isPlaying ? 'Pause auto-cycle' : 'Resume auto-cycle'}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-mono text-[#E2E8F0] transition-colors cursor-pointer shrink-0"
              >
                <span
                  className={`w-2 h-2 rounded-full transition-colors ${
                    isPlaying ? 'bg-[#10B981]' : 'bg-amber-400'
                  }`}
                />
                <span>{isPlaying ? 'LIVE SYNC' : 'PAUSED'}</span>
              </button>

              <span className="text-[11px] font-mono text-[#94A3B8] truncate">
                Bilateral Client ⇄ Veridex Core ⇄ Developer Telemetry
              </span>
            </div>

            {/* Right: 4 Minimal Magnetic Pill Tabs with Live Progress Fill */}
            <div
              role="tablist"
              aria-label="Veridex 4-Gate Bilateral Spotlight"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full lg:w-auto"
            >
              {SPOTLIGHT_STAGES.map((stage, idx) => {
                const isActive = idx === activeIdx;
                const isCompleted = idx < activeIdx;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectStage(idx)}
                    className={`relative overflow-hidden min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg text-left border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#1E293B] border-[#059669] text-white shadow-2xs'
                        : isCompleted
                        ? 'bg-white/[0.04] border-white/15 text-[#CBD5E1] hover:bg-white/[0.08]'
                        : 'bg-white/[0.03] border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Live magnetic progress bar along the bottom edge */}
                    <span
                      className="absolute bottom-0 left-0 h-[2px] bg-[#10B981] transition-all duration-75"
                      style={{
                        width: isActive ? `${stageProgress}%` : isCompleted ? '100%' : '0%',
                      }}
                    />
                    <span className="block text-[11px] font-mono font-semibold tabular-nums truncate">
                      <span className="hidden xl:inline">{stage.tabLabel}</span>
                      <span className="xl:hidden">{stage.tabLabel}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* STAGE SUBHEADER BAR: Active Gate Headline + Optional Privacy Blur Toggle on Stage 4 */}
        <div className="px-4 sm:px-6 py-3 bg-[#FAFAFA] border-b border-[#171717]/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-mono font-semibold text-[#059669] tabular-nums shrink-0">
              GATE 0{currentStage.id} / 04
            </span>
            <span className="text-[#171717]/20" aria-hidden="true">
              ·
            </span>
            <p className="text-xs sm:text-sm font-medium text-[#0F172A] truncate">
              {currentStage.headline}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPrivacyBlur((prev) => !prev)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors cursor-pointer ${
                privacyBlur
                  ? 'bg-[#0F172A] border-[#0F172A] text-white'
                  : 'bg-white border-[#171717]/15 text-[#525252] hover:text-[#0F172A]'
              }`}
            >
              {privacyBlur ? '🔒 UTR/UPI Blurred' : '🔒 Blur for Video'}
            </button>
          </div>
        </div>

        {/* MAIN SYNCHRONIZED BILATERAL STAGE: Client (Left) ⇄ Veridex Core (Center) ⇄ Developer (Right) */}
        <div className="p-3.5 sm:p-6 bg-[#FAFAFA]">
          <motion.div
            key={currentStage.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch"
          >
            {/* COLUMN 1 (Cols 1-4): CLIENT WORKSPACE */}
            <div className="lg:col-span-4 rounded-xl bg-white border border-[#171717]/[0.08] p-3.5 sm:p-5 flex flex-col justify-between gap-4 min-w-0 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#171717]/[0.06]">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">
                      CLIENT SIDE · PAYER
                    </div>
                    <div className="text-sm font-semibold text-[#0F172A] truncate">
                      {currentStage.client.persona}
                    </div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#059669] tabular-nums shrink-0">
                    {currentStage.client.amountTag}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#64748B] break-all sm:truncate">
                    UPI: {maskValue(currentStage.client.upi)}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-medium text-[#0F172A]">
                      {currentStage.client.actionLabel}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-semibold tabular-nums ${
                        currentStage.client.statusTone === 'emerald'
                          ? 'text-[#059669]'
                          : currentStage.client.statusTone === 'amber'
                          ? 'text-amber-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {currentStage.client.statusLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#171717]/[0.06]">
                {currentStage.client.telemetry.map((line, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[11px] font-mono text-[#334155] leading-relaxed min-w-0"
                  >
                    <span className="text-[#059669] shrink-0">→</span>
                    <span className="min-w-0 break-words">{maskValue(line)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* COLUMN 2 (Cols 5-8): VERIDEX CORE / ESCROW VAULT & AI GATE */}
            <div className="lg:col-span-4 rounded-xl bg-[#0F172A] text-[#F8FAFC] border border-[#0F172A] p-3.5 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.25)]">
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#6EE7B7]">
                      VERIDEX CORE ENGINE
                    </div>
                    <div className="text-sm font-semibold text-white truncate">
                      {currentStage.core.engineTitle}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-semibold text-[#6EE7B7] tabular-nums shrink-0">
                    {currentStage.core.verdictLabel}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-[#94A3B8] break-all sm:truncate">
                  {maskValue(currentStage.core.vaultOrGate)}
                </div>

                {/* Negative vs Positive Verification Proof Cards */}
                <div className="space-y-2">
                  {currentStage.core.negativeCheck && (
                    <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/30 space-y-0.5">
                      <div className="text-[11px] font-mono font-semibold text-rose-300">
                        {currentStage.core.negativeCheck.label}
                      </div>
                      <div className="text-[11px] text-rose-200/80 leading-snug">
                        {currentStage.core.negativeCheck.detail}
                      </div>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg bg-[#059669]/15 border border-[#10B981]/35 space-y-0.5">
                    <div className="text-[11px] font-mono font-semibold text-[#6EE7B7]">
                      {currentStage.core.positiveCheck.label}
                    </div>
                    <div className="text-[11px] text-[#E2E8F0] leading-snug">
                      {maskValue(currentStage.core.positiveCheck.detail)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabular-nums Telemetry Footer */}
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/10">
                {currentStage.core.metrics.map((m) => (
                  <div key={m.label} className="min-w-0">
                    <div className="text-[9px] font-mono text-[#94A3B8] truncate">{m.label}</div>
                    <div className="text-[11px] font-mono font-semibold text-white tabular-nums truncate">
                      {maskValue(m.value)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* COLUMN 3 (Cols 9-12): DEVELOPER WORKSPACE */}
            <div className="lg:col-span-4 rounded-xl bg-white border border-[#171717]/[0.08] p-3.5 sm:p-5 flex flex-col justify-between gap-4 min-w-0 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#171717]/[0.06]">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">
                      DEVELOPER SIDE · PAYEE
                    </div>
                    <div className="text-sm font-semibold text-[#0F172A] truncate">
                      {currentStage.developer.persona}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-semibold text-[#059669] tabular-nums shrink-0">
                    VERIFIED DEV
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#64748B] break-all sm:truncate">
                    UPI: {maskValue(currentStage.developer.upi)}
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#059669] pt-1">
                    {currentStage.developer.workspaceState}
                  </div>
                  <div className="text-[11px] font-mono text-[#0F172A] break-words">
                    {maskValue(currentStage.developer.deliverableOrCredit)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#171717]/[0.06]">
                {currentStage.developer.telemetry.map((line, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[11px] font-mono text-[#334155] leading-relaxed min-w-0"
                  >
                    <span className="text-[#059669] shrink-0">✓</span>
                    <span className="min-w-0 break-words">{maskValue(line)}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* BOTTOM RIM ACTION BAR: Single Clean Bar with Two Direct Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-[#171717]/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs font-mono text-[#525252] truncate">
            Vault ID: <span className="text-[#0F172A] font-semibold">yusuff.a968-1@okhdfcbank</span> · 100% deterministic policy gate
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onLaunchJuryDemo) {
                  onLaunchJuryDemo();
                } else {
                  window.location.hash = '#jury-speed-demo';
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }
              }}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold text-center whitespace-normal sm:whitespace-nowrap transition-colors cursor-pointer"
            >
              ⚡ Try Live with Any GitHub Repo (45s) &rarr;
            </button>

            <button
              type="button"
              onClick={onGetStarted}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-[10px] bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold text-center whitespace-normal sm:whitespace-nowrap transition-colors cursor-pointer"
            >
              Start Full Contract &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

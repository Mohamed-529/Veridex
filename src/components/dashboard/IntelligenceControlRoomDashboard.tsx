import React from 'react';
import type { FinancialLedgerRow, ContractScheduleResponse } from '../../types/domain';

interface IntelligenceControlRoomDashboardProps {
  ledgerRows: FinancialLedgerRow[];
  scheduleData: ContractScheduleResponse | null;
  onSelectQuickFilter?: (filterType: string) => void;
}

function formatInrCents(cents: number): string {
  const rupees = Math.round(cents / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export function IntelligenceControlRoomDashboard({
  ledgerRows,
  onSelectQuickFilter,
}: IntelligenceControlRoomDashboardProps) {
  const totalMilestones = ledgerRows.length;
  const approvedMilestones = ledgerRows.filter(
    (r) =>
      r.stateMachineStatus === 'SETTLED' ||
      r.stateMachineStatus === 'APPROVED' ||
      r.milestoneStatus === 'SETTLED' ||
      r.milestoneStatus === 'APPROVED' ||
      r.paymentStatus === 'CAPTURED' ||
      r.paymentStatus === 'SIMULATED_CAPTURED'
  ).length;
  const pendingReviewMilestones = ledgerRows.filter(
    (r) => r.stateMachineStatus === 'SUBMITTED' || r.stateMachineStatus === 'PENDING_REVIEW'
  ).length;
  const settledCount = ledgerRows.filter(
    (r) =>
      r.paymentStatus === 'CAPTURED' ||
      r.paymentStatus === 'SIMULATED_CAPTURED' ||
      r.stateMachineStatus === 'SETTLED'
  ).length;

  const totalAgreedBudgetCents = ledgerRows.reduce((sum, r) => sum + r.agreedAmountCents, 0);
  const totalPermittedCents = ledgerRows.reduce(
    (sum, r) => sum + (r.evaluationId ? r.permittedAmountCents ?? 0 : 0),
    0
  );
  const totalApprovedCents = ledgerRows.reduce((sum, r) => sum + (r.approvedAmountCents ?? 0), 0);
  const totalCapturedCents = ledgerRows
    .filter(
      (r) =>
        r.paymentStatus === 'CAPTURED' ||
        r.paymentStatus === 'SIMULATED_CAPTURED' ||
        r.stateMachineStatus === 'SETTLED'
    )
    .reduce((sum, r) => sum + (r.approvedAmountCents ?? r.agreedAmountCents), 0);

  const criticalRiskCount = ledgerRows.filter((r) => r.riskSeverity === 'CRITICAL').length;
  const highRiskCount = ledgerRows.filter((r) => r.riskSeverity === 'HIGH').length;
  const progressPct =
    totalMilestones > 0 ? Math.round((approvedMilestones / totalMilestones) * 100) : 0;

  const nextActionTitle =
    settledCount === totalMilestones && totalMilestones > 0
      ? 'All Milestones Settled ✓'
      : pendingReviewMilestones > 0
      ? 'Review & Approve Payout'
      : approvedMilestones > settledCount
      ? 'Release Escrow Hold'
      : 'Submit Milestone Code';

  const nextActionSub =
    settledCount === totalMilestones && totalMilestones > 0
      ? '45-Day Post-Payout Support active'
      : pendingReviewMilestones > 0
      ? `${pendingReviewMilestones} milestone ready for review`
      : approvedMilestones > settledCount
      ? 'Ready for Stage 4 capture'
      : 'Awaiting GitHub PR & Commit proof';

  return (
    <section className="space-y-4 font-sans">
      {/* 3 CLEAN KPI CARDS (3-Second Scan Rule: Large 24px-32px bold typography, generous 28px padding) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* KPI 1: Escrow Locked */}
        <div className="bg-white rounded-3xl p-7 border border-[#0b1f17]/10 shadow-sm space-y-2">
          <div className="text-sm font-semibold text-[#3d5248]">Escrow Locked</div>
          <div className="text-3xl font-extrabold text-[#0b1f17] tracking-tight tabular-nums">
            {formatInrCents(totalAgreedBudgetCents)}
          </div>
          <div className="text-sm font-medium text-[#2f7a50]">
            Released: <strong>{formatInrCents(totalCapturedCents)}</strong> ({settledCount} settled)
          </div>
        </div>

        {/* KPI 2: Milestones Verified */}
        <div className="bg-white rounded-3xl p-7 border border-[#0b1f17]/10 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#3d5248]">Milestones Verified</span>
            <span className="text-sm font-bold text-[#2f7a50]">{progressPct}%</span>
          </div>
          <div className="text-3xl font-extrabold text-[#0b1f17] tracking-tight tabular-nums">
            {approvedMilestones} / {totalMilestones}
          </div>
          <div className="w-full bg-[#e9efe6] h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-[#059669] h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* KPI 3: Next Action */}
        <div className="bg-white rounded-3xl p-7 border border-[#0b1f17]/10 shadow-sm space-y-2">
          <div className="text-sm font-semibold text-[#3d5248]">Next Action</div>
          <div className="text-2xl font-extrabold text-[#059669] tracking-tight">
            {nextActionTitle}
          </div>
          <div className="text-sm text-[#3d5248] line-clamp-1">{nextActionSub}</div>
        </div>
      </div>

      {/* Collapsible Secondary Metadata ("View technical details") */}
      <details className="rounded-2xl bg-white/80 border border-[#0b1f17]/10 px-6 py-4 text-sm">
        <summary className="font-semibold text-[#3d5248] cursor-pointer select-none hover:text-[#0b1f17]">
          View technical details (Policy cap, risk breakdown &amp; ledger filters)
        </summary>
        <div className="pt-4 mt-3 border-t border-[#0b1f17]/10 flex flex-wrap items-center justify-between gap-4 text-sm text-[#3d5248]">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              AI Permitted Cap: <strong className="text-[#0b1f17]">{formatInrCents(totalPermittedCents)}</strong>
            </span>
            <span>•</span>
            <span>
              Human Approved: <strong className="text-[#2f7a50]">{formatInrCents(totalApprovedCents)}</strong>
            </span>
            <span>•</span>
            <span>
              Security Alerts: <strong className="text-[#0b1f17]">{criticalRiskCount + highRiskCount}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('ALL')}
              className="px-3 py-1 rounded-full bg-[#f6f5f0] hover:bg-[#e9efe6] text-[#0b1f17] text-xs font-semibold border border-[#0b1f17]/10 cursor-pointer"
            >
              All ({totalMilestones})
            </button>
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('PENDING_REVIEW')}
              className="px-3 py-1 rounded-full bg-[#f6f5f0] hover:bg-[#e9efe6] text-[#0b1f17] text-xs font-semibold border border-[#0b1f17]/10 cursor-pointer"
            >
              Pending ({pendingReviewMilestones})
            </button>
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('SETTLED')}
              className="px-3 py-1 rounded-full bg-[#e9efe6] text-[#116329] text-xs font-bold border border-[#2f7a50]/30 cursor-pointer"
            >
              Settled ({settledCount})
            </button>
          </div>
        </div>
      </details>
    </section>
  );
}

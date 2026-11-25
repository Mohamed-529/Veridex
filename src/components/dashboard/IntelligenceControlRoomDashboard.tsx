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
      ? 'All milestones settled'
      : pendingReviewMilestones > 0
      ? 'Review & approve payout'
      : approvedMilestones > settledCount
      ? 'Release escrow hold'
      : 'Submit milestone code';

  const nextActionSub =
    settledCount === totalMilestones && totalMilestones > 0
      ? '45-day post-payout support active'
      : pendingReviewMilestones > 0
      ? `${pendingReviewMilestones} milestone ready for review`
      : approvedMilestones > settledCount
      ? 'Ready for Stage 4 capture'
      : 'Awaiting GitHub PR & commit proof';

  return (
    <section className="space-y-4 font-sans">
      {/* 3 UNSLOP STAT CARDS: Numbers only, tabular-nums, 16px card radius, 8% hairline border */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Stat 1: Escrow Locked */}
        <div className="bg-white rounded-2xl p-6 border border-[#171717]/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-2">
          <div className="text-xs text-[#737373]">Escrow locked</div>
          <div className="text-3xl font-medium text-[#171717] tracking-tight tabular-nums">
            {formatInrCents(totalAgreedBudgetCents)}
          </div>
          <div className="text-xs text-[#525252] tabular-nums">
            {formatInrCents(totalCapturedCents)} released across {settledCount} settled
          </div>
        </div>

        {/* Stat 2: Milestones Verified */}
        <div className="bg-white rounded-2xl p-6 border border-[#171717]/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#737373]">Milestones verified</span>
            <span className="text-xs font-mono text-[#16a34a] tabular-nums">{progressPct}%</span>
          </div>
          <div className="text-3xl font-medium text-[#171717] tracking-tight tabular-nums">
            {approvedMilestones} / {totalMilestones}
          </div>
          <div className="w-full bg-[#f4f4f5] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-[#16a34a] h-full rounded-full transition-colors duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Stat 3: Next Action */}
        <div className="bg-white rounded-2xl p-6 border border-[#171717]/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-2">
          <div className="text-xs text-[#737373]">Next action</div>
          <div className="text-2xl font-medium text-[#171717] tracking-tight">
            {nextActionTitle}
          </div>
          <div className="text-xs text-[#525252] line-clamp-1">{nextActionSub}</div>
        </div>
      </div>

      {/* Collapsible Secondary Metadata ("View technical details") */}
      <details className="rounded-2xl bg-white border border-[#171717]/[0.08] px-5 py-3.5 text-xs">
        <summary className="font-medium text-[#525252] cursor-pointer select-none hover:text-[#171717]">
          View technical details (Policy cap, risk breakdown &amp; ledger filters)
        </summary>
        <div className="pt-3.5 mt-3 border-t border-[#171717]/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-[#525252]">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              Permitted cap: <strong className="text-[#171717] font-medium">{formatInrCents(totalPermittedCents)}</strong>
            </span>
            <span>·</span>
            <span>
              Approved: <strong className="text-[#16a34a] font-medium">{formatInrCents(totalApprovedCents)}</strong>
            </span>
            <span>·</span>
            <span>
              Security alerts: <strong className="text-[#171717] font-medium">{criticalRiskCount + highRiskCount}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('ALL')}
              className="px-3 py-1 rounded-[8px] bg-[#f4f4f5] hover:bg-[#e4e4e7] text-[#171717] text-xs font-medium border border-[#171717]/[0.08] cursor-pointer"
            >
              All ({totalMilestones})
            </button>
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('PENDING_REVIEW')}
              className="px-3 py-1 rounded-[8px] bg-[#f4f4f5] hover:bg-[#e4e4e7] text-[#171717] text-xs font-medium border border-[#171717]/[0.08] cursor-pointer"
            >
              Pending ({pendingReviewMilestones})
            </button>
            <button
              type="button"
              onClick={() => onSelectQuickFilter?.('SETTLED')}
              className="px-3 py-1 rounded-[8px] bg-[#16a34a]/10 text-[#16a34a] text-xs font-medium border border-[#16a34a]/20 cursor-pointer"
            >
              Settled ({settledCount})
            </button>
          </div>
        </div>
      </details>
    </section>
  );
}

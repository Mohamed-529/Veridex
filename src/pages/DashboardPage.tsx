import React from 'react';
import { useNavigate } from '../router/Router.tsx';
import { IntelligenceControlRoomDashboard } from '../components/dashboard/IntelligenceControlRoomDashboard.tsx';
import type { FinancialLedgerRow, ContractScheduleResponse, User, Contract } from '../types/domain.ts';

interface DashboardPageProps {
  currentUser: User | null;
  ledgerRows: FinancialLedgerRow[];
  scheduleData: ContractScheduleResponse | null;
  contracts: Contract[];
  selectedContractId?: string;
  onSelectContract?: (contractId: string) => void;
  onSelectQuickFilter: (filter: string) => void;
  onOpenCreateProject: () => void;
  onOpenWalkthrough: () => void;
  onResetDemoContract: () => Promise<void>;
  onSelectMilestone: (id: string) => void;
}

export function DashboardPage({
  currentUser,
  ledgerRows,
  scheduleData,
  contracts,
  selectedContractId,
  onSelectContract,
  onSelectQuickFilter,
  onOpenCreateProject,
  onSelectMilestone,
}: DashboardPageProps) {
  const navigate = useNavigate();
  const isClient = currentUser?.role === 'CLIENT';
  const isDev = currentUser?.role === 'DEVELOPER';

  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null;

  const handleFilterAndJump = (filterType: string) => {
    onSelectQuickFilter(filterType);
    navigate('/intelligence');
  };

  const milestoneCount =
    ledgerRows.length > 0 ? ledgerRows.length : activeContract?.milestones?.length ?? 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 font-sans">
      {/* 1. SIMPLIFIED ENTERPRISE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#059669] font-semibold tracking-tight">
            <span className="w-2 h-2 rounded-full bg-[#059669]" />
            <span>
              {isClient
                ? 'CONTRACTS · MANAGE & MONITOR'
                : isDev
                ? 'DEVELOPER CONTRACTS · DELIVERY TRACKER'
                : 'PORTFOLIO CONTRACTS'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            {isClient ? 'Contracts Dashboard' : 'My Assigned Contracts'}
          </h1>
          <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
            {isClient
              ? 'Monitor active contracts, milestone deadlines, budget allocation, and open any deliverable for verification and payout.'
              : 'Track assigned milestones, deadlines, and payout status across your active client contracts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isClient && (
            <>
              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold transition cursor-pointer"
              >
                Find Developers
              </button>
              <button
                type="button"
                onClick={onOpenCreateProject}
                className="px-4 py-2.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition shadow-xs cursor-pointer"
              >
                + New Project
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. PROJECT SWITCHER BAR */}
      {contracts.length > 1 && (
        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <span className="font-semibold text-[#0F172A]">Active Contract:</span>
            <div className="flex flex-wrap gap-1.5">
              {contracts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectContract?.(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeContract?.id === c.id
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </div>
          {isClient && (
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 transition shrink-0 cursor-pointer"
            >
              + New Project
            </button>
          )}
        </div>
      )}

      {/* 3. PROMINENT ACTIVE CONTRACT HERO (Answers: Status, Developer, Budget, Next Action) */}
      {activeContract ? (
        <div className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200">
                {activeContract.status}
              </span>
              <span className="text-xs font-mono text-[#64748B]">{activeContract.id}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
              {activeContract.title}
            </h2>
            <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
              {activeContract.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#475569] pt-1">
              <span>
                Total Budget:{' '}
                <strong className="text-[#0F172A] font-bold tabular-nums">
                  $
                  {(activeContract.totalBudgetCents / 100).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}{' '}
                  USD
                </strong>
              </span>
              <span>
                Developer: <strong className="text-[#0F172A] font-semibold">Marcus Chen</strong>
              </span>
              <span>
                Client: <strong className="text-[#0F172A] font-semibold">Elena Vance</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="w-full md:w-auto px-5 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
            >
              {isDev ? 'Submit Delivery →' : 'Open Review & Pay →'}
            </button>
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-white border border-dashed border-[#CBD5E1] text-center space-y-3">
          <h2 className="text-base font-bold text-[#0F172A]">No Active Contracts</h2>
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            {isClient
              ? 'Visit the Developer Directory to generate a project spec, select an engineer, and create your first funded contract.'
              : 'Once a client assigns you to a milestone contract, it will appear here with live budget and deadline tracking.'}
          </p>
          {isClient && (
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="px-5 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] transition cursor-pointer"
            >
              Go to Developer Directory &rarr;
            </button>
          )}
        </div>
      )}

      {/* 4. PORTFOLIO KPI & RISK SUMMARY */}
      {activeContract && (
        <IntelligenceControlRoomDashboard
          ledgerRows={ledgerRows}
          scheduleData={scheduleData}
          onSelectQuickFilter={handleFilterAndJump}
        />
      )}

      {/* 5. PROMINENT MILESTONES & DELIVERABLES GRID */}
      {activeContract && (
        <div className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Milestones &amp; Deliverables
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Select any milestone to inspect delivery evidence, AI verification results, and payout authorization.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#0F172A] bg-[#F8FAFC] px-3 py-1 rounded-lg border border-[#E2E8F0] tabular-nums">
              {milestoneCount} {milestoneCount === 1 ? 'Milestone' : 'Milestones'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ledgerRows.map((row) => {
              const isApproved =
                row.milestoneStatus === 'APPROVED' || row.stateMachineStatus === 'APPROVED';
              const isPendingReview = row.stateMachineStatus === 'PENDING_REVIEW';

              return (
                <div
                  key={row.milestoneId}
                  onClick={() => {
                    onSelectMilestone(row.milestoneId);
                    navigate('/reviews');
                  }}
                  className="p-5 rounded-xl bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-[#059669]/60 transition cursor-pointer space-y-3 group shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-md bg-white text-[#475569] border border-[#E2E8F0] font-semibold">
                      Milestone {row.sequenceOrder}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold border ${
                        isApproved
                          ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                          : isPendingReview
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-white text-[#475569] border-[#E2E8F0]'
                      }`}
                    >
                      {row.stateMachineStatus}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-[#0F172A] group-hover:text-[#059669] transition">
                      {row.milestoneTitle}
                    </h4>
                    <div className="text-xs text-[#64748B] font-mono mt-1">
                      Due: {row.deadlineIso?.slice(0, 10) ?? 'TBD'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] text-xs">
                    <span className="text-[#64748B]">Milestone Budget</span>
                    <span className="text-[#0F172A] font-bold text-sm tabular-nums">
                      ${(row.agreedAmountCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. SECONDARY SUPPORTING DESTINATIONS (Subtle weight below Milestones) */}
      <div className="pt-2 space-y-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
          Supporting Tools
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => navigate('/intelligence')}
            className="p-4 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#94A3B8] transition text-left flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Financial Ledger</div>
              <div className="text-[11px] text-[#64748B] mt-0.5">Full payout &amp; audit table</div>
            </div>
            <span className="text-xs font-mono text-[#475569] group-hover:translate-x-0.5 transition">
              &rarr;
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/timeline')}
            className="p-4 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#94A3B8] transition text-left flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Delivery Timeline</div>
              <div className="text-[11px] text-[#64748B] mt-0.5">Milestone schedule &amp; dependencies</div>
            </div>
            <span className="text-xs font-mono text-[#475569] group-hover:translate-x-0.5 transition">
              &rarr;
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/trust')}
            className="p-4 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#94A3B8] transition text-left flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Evidence Passport</div>
              <div className="text-[11px] text-[#64748B] mt-0.5">SHA-256 proofs &amp; audit trail</div>
            </div>
            <span className="text-xs font-mono text-[#475569] group-hover:translate-x-0.5 transition">
              &rarr;
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { useNavigate } from '../router/Router.tsx';
import { IntelligenceControlRoomDashboard } from '../components/dashboard/IntelligenceControlRoomDashboard.tsx';
import type { FinancialLedgerRow, ContractScheduleResponse, User, Contract } from '../types/domain.ts';
import { isDemoSandboxUser } from '../utils/developerProfiles.ts';
import { getContractPartyNames, getContractSupportWarrantyStatus } from '../utils/localWorkflowStore.ts';
import { getMilestoneLayerBadge } from '../utils/inputValidation.ts';

interface DashboardPageProps {
  currentUser: User | null;
  ledgerRows: FinancialLedgerRow[];
  scheduleData: ContractScheduleResponse | null;
  contracts: Contract[];
  selectedContractId?: string;
  onSelectContract?: (contractId: string) => void;
  onSelectQuickFilter: (filter: string) => void;
  onOpenCreateProject: () => void;
  onDeleteContract?: (contractId: string) => Promise<void> | void;
  onOpenAssignDeveloper?: (contractId: string) => void;
  onOpenWalkthrough?: () => void;
  onResetDemoContract?: () => Promise<void>;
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
  onDeleteContract,
  onOpenAssignDeveloper,
  onSelectMilestone,
}: DashboardPageProps) {
  const navigate = useNavigate();
  const isClient = currentUser?.role === 'CLIENT';
  const isDev = currentUser?.role === 'DEVELOPER';
  const isDemoUser = isDemoSandboxUser(currentUser);

  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null;
  const partyNames = activeContract ? getContractPartyNames(activeContract.id) : null;
  const isUnassigned = activeContract?.developerId === 'unassigned_open_bidding';
  const hasUnassignedProject = contracts.some(
    (c) => c.developerId === 'unassigned_open_bidding'
  );
  const contractorDisplayName = isUnassigned
    ? 'Unassigned (Pending Developer Selection)'
    : partyNames?.developerName ??
      (isDev ? currentUser?.name : isDemoUser ? 'Marcus Chen' : 'Assigned Developer');
  const clientDisplayName =
    partyNames?.clientName ??
    (isClient ? currentUser?.name : isDemoUser ? 'Elena Vance' : 'Client');

  const handleFilterAndJump = (filterType: string) => {
    onSelectQuickFilter(filterType);
    navigate('/intelligence');
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Cascrow Editorial Header: Monospace kicker with green bar + Light weight 400 heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-[#0b1f17]/10 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#2f7a50] font-medium tracking-tight">
            <span className="w-5 h-[1.5px] bg-[#2f7a50] inline-block" />
            <span>
              {isClient ? 'CLIENT FIDUCIARY OVERVIEW' : isDev ? 'DEVELOPER DELIVERY WORKSPACE' : 'PORTFOLIO INTELLIGENCE'}
            </span>
          </div>
          <h1 className="text-3xl font-normal text-[#0b1f17] tracking-tight">
            {isClient
              ? `Welcome back, ${currentUser?.name ?? 'Client'}`
              : isDev
              ? `Engineering Workspace — ${currentUser?.name ?? 'Developer'}`
              : `Executive Intelligence Control Room`}
          </h1>
          <p className="text-sm text-[#3d5248] max-w-2xl leading-relaxed">
            {isClient
              ? 'Verify software delivery proof against contractual acceptance criteria before releasing payment.'
              : isDev
              ? 'Deliver technical commits and CI evidence, inspect multi-agent AI verification reports, and track PayPal payment releases.'
              : 'Real-time portfolio telemetry aggregated from active contracts, GitHub telemetry, and PayPal payment records.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isClient && (
            <button
              type="button"
              onClick={onOpenCreateProject}
              title={
                hasUnassignedProject
                  ? 'Assign a developer to your current project or delete it before creating a new project.'
                  : 'Create project & choose developer in Developer Directory'
              }
              className={`px-4 py-2 rounded-full text-xs font-medium transition shadow-sm cursor-pointer ${
                hasUnassignedProject
                  ? 'bg-[#f6f5f0] border border-amber-300 text-amber-900 hover:bg-amber-50'
                  : 'bg-[#0b1f17] hover:bg-[#183528] text-white'
              }`}
            >
              + Create Project
            </button>
          )}
        </div>
      </div>

      {/* 1-Project Rule Notice when Client has an Unassigned Project */}
      {isClient && hasUnassignedProject && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Pending Developer Assignment:</strong> Assign a developer to your current project or delete it before creating a new project.
          </span>
        </div>
      )}

      {!activeContract && !isDemoUser ? (
        <div className="p-10 rounded-[28px] bg-white border border-dashed border-[#0b1f17]/15 text-center space-y-3">
          <div className="text-3xl">📋</div>
          <h2 className="text-lg font-bold text-[#0b1f17]">No Active Contracts Yet</h2>
          <p className="text-xs text-[#3d5248] max-w-md mx-auto">
            {isClient
              ? 'Define your project idea and assign a verified developer in Developer Directory to lock your first contract.'
              : 'Once a client assigns you a contract, your milestone breakdown and delivery pipeline will appear here.'}
          </p>
          {isClient && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="px-5 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#183528] text-white text-xs font-semibold transition cursor-pointer"
              >
                Go to Developer Directory &rarr;
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Project Switcher Bar */}
          {contracts.length > 1 && (
            <div className="p-3 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#0b1f17]">Active Contract:</span>
                <div className="flex flex-wrap gap-1.5">
                  {contracts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectContract?.(c.id)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                        activeContract?.id === c.id
                          ? 'bg-[#0b1f17] text-white shadow-sm'
                          : 'bg-[#f6f5f0] text-[#3d5248] hover:bg-[#e9efe6]'
                      }`}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              </div>
              {isClient && (
                <button
                  onClick={onOpenCreateProject}
                  className="px-3.5 py-1 rounded-full bg-[#e9efe6] text-[#2f7a50] text-xs font-semibold hover:bg-[#dbe7d7] transition shrink-0"
                >
                  + Create New Project
                </button>
              )}
            </div>
          )}

          {/* Cascrow Hero Card: Sage surface with rounded-3xl container */}
          <div className="p-7 rounded-[28px] bg-[#e9efe6] border border-[#0b1f17]/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_1px_rgba(11,31,23,0.05),0_20px_40px_-25px_rgba(11,31,23,0.15)]">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#2f7a50] border border-[#0b1f17]/10">
                  {isUnassigned ? 'AWAITING DEVELOPER' : 'ACTIVE CONTRACT'}
                </span>
                <span className="text-xs font-mono text-[#3d5248]">
                  {activeContract?.id ?? 'contract_seed_01'}
                </span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#edf6f0] text-[#1c4b31] border border-[#a8d8b9]">
                  {activeContract?.status ?? 'ACTIVE'}
                </span>
              </div>
              <h2 className="text-xl font-normal text-[#0b1f17]">
                {activeContract?.title}
              </h2>
              <p className="text-xs text-[#3d5248] max-w-2xl leading-relaxed">
                {activeContract?.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#3d5248] pt-1">
                <span>
                  Total Budget:{' '}
                  <strong className="text-[#0b1f17] font-semibold">
                    ${((activeContract?.totalBudgetCents ?? 0) / 100).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                    })}{' '}
                    USD
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Contractor:{' '}
                  <span className={`font-semibold ${isUnassigned ? 'text-amber-800' : 'text-[#0b1f17]'}`}>
                    {contractorDisplayName}
                  </span>
                </span>
                <span>•</span>
                <span>Client Fiduciary: <span className="text-[#0b1f17] font-semibold">{clientDisplayName}</span></span>
              </div>

              {/* Source Code Lock & 45-Day Post-Payout Support Warranty Banner */}
              {activeContract && (() => {
                const warranty = getContractSupportWarrantyStatus(
                  activeContract.id,
                  activeContract.milestones
                );
                return (
                  <div className="pt-2 flex flex-wrap items-center gap-2.5 text-xs">
                    {warranty.isSettled ? (
                      <>
                        <span className="px-3 py-1.5 rounded-full bg-[#116329] text-white font-mono text-[11px] font-bold flex items-center gap-1.5 shadow-xs">
                          <span>🛡️</span>
                          <span>
                            45-Day Post-Payout Support Active ({warranty.daysRemaining} days remaining)
                          </span>
                        </span>
                        {warranty.unlockedRepoUrl && (
                          <a
                            href={warranty.unlockedRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-full bg-white hover:bg-[#f6f5f0] text-[#0b1f17] border border-[#2f7a50] font-mono text-[11px] font-bold flex items-center gap-1.5 transition"
                          >
                            <span>🔓</span>
                            <span>Full Source Code Unlocked: {warranty.unlockedRepoUrl} ↗</span>
                          </a>
                        )}
                      </>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-mono text-[11px] font-semibold flex items-center gap-1.5">
                        <span>🔒</span>
                        <span>
                          Source Code Locked Until Escrow Settlement (45-Day Support activates on SETTLED)
                        </span>
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isClient && isUnassigned && activeContract && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAssignDeveloper
                        ? onOpenAssignDeveloper(activeContract.id)
                        : navigate('/marketplace')
                    }
                    className="px-5 py-2.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-md transition whitespace-nowrap cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                  {onDeleteContract && (
                    <button
                      type="button"
                      onClick={() => void onDeleteContract(activeContract.id)}
                      className="px-4 py-2.5 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
                    >
                      Delete Project
                    </button>
                  )}
                </>
              )}
              <button
                onClick={() => navigate('/reviews')}
                className="px-5 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#183528] text-white text-xs font-medium shadow-md transition whitespace-nowrap cursor-pointer"
              >
                {isDev ? 'Submit Delivery Evidence →' : 'Open Review & Pay →'}
              </button>
            </div>
          </div>

          {/* KPI & Risk Summary Section */}
          <IntelligenceControlRoomDashboard
            ledgerRows={ledgerRows}
            scheduleData={scheduleData}
            onSelectQuickFilter={handleFilterAndJump}
          />

          {/* Active Milestones Grid: Pure White Elevated Cards with 24px Radius */}
          <div className="p-7 rounded-[28px] bg-[#edf1ea] border border-[#0b1f17]/10 space-y-4">
            <div className="flex items-center justify-between border-b border-[#0b1f17]/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-[1.5px] bg-[#2f7a50] inline-block" />
                  <h3 className="text-lg font-normal text-[#0b1f17]">
                    Milestones & Agreed Deliverables
                  </h3>
                </div>
                <p className="text-xs text-[#3d5248] mt-0.5">
                  Select any milestone to inspect technical delivery evidence, AI reasoning, and release authorization.
                </p>
              </div>
              <span className="text-xs font-mono text-[#3d5248] bg-white px-3 py-1 rounded-full border border-[#0b1f17]/10 shadow-sm">
                {ledgerRows.length} {ledgerRows.length === 1 ? 'Milestone' : 'Milestones'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ledgerRows.map((row) => {
                const isApproved =
                  row.milestoneStatus === 'APPROVED' ||
                  row.stateMachineStatus === 'APPROVED' ||
                  row.stateMachineStatus === 'SETTLED';
                const isPendingReview = row.stateMachineStatus === 'PENDING_REVIEW';
                const layerBadge = getMilestoneLayerBadge(row.milestoneTitle, row.sequenceOrder);

                return (
                  <div
                    key={row.milestoneId}
                    onClick={() => {
                      onSelectMilestone(row.milestoneId);
                      navigate('/reviews');
                    }}
                    className="p-5 rounded-[22px] bg-white border border-[#0b1f17]/10 hover:border-[#2f7a50]/40 transition cursor-pointer space-y-3 group shadow-[0_1px_rgba(11,31,23,0.04),0_12px_24px_-16px_rgba(11,31,23,0.08)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#f6f5f0] text-[#3d5248] border border-[#0b1f17]/10 font-semibold">
                          Milestone {row.sequenceOrder}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold border ${layerBadge.colorClass}`}
                        >
                          {layerBadge.label}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold border ${
                          isApproved
                            ? 'bg-[#e9efe6] text-[#2f7a50] border-[#2f7a50]/30'
                            : isPendingReview
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#f6f5f0] text-[#3d5248] border-[#0b1f17]/10'
                        }`}
                      >
                        {row.stateMachineStatus}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-medium text-[#0b1f17] group-hover:text-[#2f7a50] transition">
                        {row.milestoneTitle}
                      </h4>
                      <div className="text-[11px] text-[#3d5248] font-mono mt-1">
                        Deadline: {row.deadlineIso?.slice(0, 10) ?? '2026-11-20'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#0b1f17]/10 text-xs font-mono">
                      <span className="text-[#3d5248] text-[11px]">Agreed Budget:</span>
                      <span className="text-[#0b1f17] font-semibold text-sm">
                        ${(row.agreedAmountCents / 100).toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supporting Destinations (Crisp project views) */}
          <div className="space-y-2.5 pt-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#3d5248]">
              Project Views
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div
                onClick={() => navigate('/intelligence')}
                className="p-4 rounded-[20px] bg-[#e9efe6] border border-[#0b1f17]/10 hover:border-[#2f7a50]/40 transition cursor-pointer space-y-1.5 group shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#0b1f17]">⚡ Financial Ledger</span>
                  <span className="text-xs text-[#2f7a50] font-mono group-hover:translate-x-1 transition font-medium">
                    View →
                  </span>
                </div>
                <p className="text-xs text-[#3d5248]">
                  Milestone payout cap, approval, and settlement ledger for this project.
                </p>
              </div>

              <div
                onClick={() => navigate('/timeline')}
                className="p-4 rounded-[20px] bg-[#e9efe6] border border-[#0b1f17]/10 hover:border-[#2f7a50]/40 transition cursor-pointer space-y-1.5 group shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#0b1f17]">◷ Delivery Timeline</span>
                  <span className="text-xs text-[#2f7a50] font-mono group-hover:translate-x-1 transition font-medium">
                    View →
                  </span>
                </div>
                <p className="text-xs text-[#3d5248]">
                  Contract milestone dates, dependencies, and schedule status.
                </p>
              </div>

              <div
                onClick={() => navigate('/trust')}
                className="p-4 rounded-[20px] bg-[#e9efe6] border border-[#0b1f17]/10 hover:border-[#2f7a50]/40 transition cursor-pointer space-y-1.5 group shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#0b1f17]">🛡 Evidence Passport</span>
                  <span className="text-xs text-[#2f7a50] font-mono group-hover:translate-x-1 transition font-medium">
                    View →
                  </span>
                </div>
                <p className="text-xs text-[#3d5248]">
                  SHA-256 commit, CI test proof, and verification receipt for this project.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

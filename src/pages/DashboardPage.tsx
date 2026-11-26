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

function formatInr(cents: number): string {
  return `₹${Math.round((cents || 0) / 100).toLocaleString('en-IN')}`;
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
    ? 'Unassigned'
    : partyNames?.developerName ?? (isDev ? currentUser?.name : 'Assigned Developer');
  const clientDisplayName =
    partyNames?.clientName ?? (isClient ? currentUser?.name : 'Client');

  const handleFilterAndJump = (filterType: string) => {
    onSelectQuickFilter(filterType);
    navigate('/intelligence');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Unslop Page Header (Context title, no greeting, 10px primary button) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#171717]/[0.08] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium text-[#171717] tracking-tight">
            {isClient ? 'Client contracts' : 'Engineering workspace'}
          </h1>
          <p className="text-sm text-[#525252]">
            {isClient
              ? 'Verify software deliverables against contract milestones before releasing escrow holds'
              : 'Submit GitHub pull requests and track milestone escrow payouts'}
          </p>
        </div>

        {isClient && (
          <button
            type="button"
            onClick={onOpenCreateProject}
            style={{
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(0,0,0,0.06)',
            }}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs font-medium text-center transition-colors cursor-pointer shrink-0"
          >
            + New Project
          </button>
        )}
      </div>

      {isClient && hasUnassignedProject && (
        <div className="p-4 rounded-[12px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] text-xs font-medium flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span>
            <strong>Pending developer assignment:</strong> Assign an engineer to your current project or delete it before creating a new one
          </span>
        </div>
      )}

      {!activeContract && !isDemoUser ? (
        <div className="p-10 rounded-2xl bg-white border border-[#171717]/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.05)] text-center space-y-4">
          <div className="w-11 h-11 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
            </svg>
          </div>
          <h2 className="text-xl font-medium text-[#171717]">No active contracts yet</h2>
          <p className="text-sm text-[#525252] max-w-md mx-auto">
            {isClient
              ? 'Define your project scope and select a developer in the Developer Directory'
              : 'Assigned client contracts appear here automatically'}
          </p>
          {isClient && (
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="px-5 py-2.5 rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Open Developer Directory &rarr;
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Project Switcher (if multiple) */}
          {contracts.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {contracts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onSelectContract?.(c.id)}
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-medium transition-colors cursor-pointer ${
                    activeContract?.id === c.id
                      ? 'bg-[#171717] text-white'
                      : 'bg-white text-[#525252] hover:bg-[#f4f4f5] border border-[#171717]/[0.08]'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {/* Primary Contract Summary Card (Unslop 16px card, 8% hairline, quiet status dot) */}
          <div className="p-4 sm:p-6 lg:p-7 rounded-2xl bg-white border border-[#171717]/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <div className="space-y-3 max-w-3xl min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-[6px] bg-[#f4f4f5] text-[#171717] border border-[#171717]/[0.08]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                  <span>{isUnassigned ? 'Awaiting developer' : 'Contract active'}</span>
                </span>

                {activeContract && (() => {
                  const warranty = getContractSupportWarrantyStatus(
                    activeContract.id,
                    activeContract.milestones
                  );
                  return warranty.isSettled ? (
                    <span className="px-2.5 py-1 rounded-[6px] bg-[#16a34a]/10 text-[#16a34a] border border-[#16a34a]/20 text-xs font-medium">
                      45-day support active ({warranty.daysRemaining}d left)
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-[6px] bg-[#f4f4f5] text-[#525252] border border-[#171717]/[0.08] text-xs font-mono">
                      Source code locked until settled
                    </span>
                  );
                })()}
              </div>

              <h2 className="text-2xl font-medium text-[#171717] tracking-tight">
                {activeContract?.title}
              </h2>
              <p className="text-sm text-[#525252] line-clamp-2">
                {activeContract?.description}
              </p>

              {/* 3 Primary Data Points + Collapsible Technical ID */}
              <div className="flex flex-wrap items-center gap-5 pt-1 text-sm text-[#525252] tabular-nums">
                <span>
                  Budget: <strong className="font-medium text-[#171717]">{formatInr(activeContract?.totalBudgetCents ?? 0)}</strong>
                </span>
                <span>·</span>
                <span>
                  Developer: <strong className="font-medium text-[#171717]">{contractorDisplayName}</strong>
                </span>
                <span>·</span>
                <span>
                  Client: <strong className="font-medium text-[#171717]">{clientDisplayName}</strong>
                </span>
              </div>

              {activeContract && (() => {
                const warranty = getContractSupportWarrantyStatus(
                  activeContract.id,
                  activeContract.milestones
                );
                return (
                  <details className="text-xs text-[#737373] pt-1">
                    <summary className="cursor-pointer font-medium hover:text-[#171717]">
                      View technical details
                    </summary>
                    <div className="pt-2 font-mono space-y-1">
                      <div>Contract ID: {activeContract.id}</div>
                      {warranty.isSettled && warranty.unlockedRepoUrl && (
                        <div>
                          Unlocked source:{' '}
                          <a
                            href={warranty.unlockedRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#16a34a] underline font-medium"
                          >
                            {warranty.unlockedRepoUrl} ↗
                          </a>
                        </div>
                      )}
                    </div>
                  </details>
                );
              })()}
            </div>

            {/* Primary Action Area */}
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto shrink-0">
              {isClient && isUnassigned && activeContract ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAssignDeveloper
                        ? onOpenAssignDeveloper(activeContract.id)
                        : navigate('/marketplace')
                    }
                    className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-medium text-center transition-colors cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                  {onDeleteContract && (
                    <button
                      type="button"
                      onClick={() => void onDeleteContract(activeContract.id)}
                      className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-[10px] bg-white hover:bg-rose-50 border border-[#171717]/12 text-[#dc2626] text-xs font-medium text-center transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => navigate('/reviews')}
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(0,0,0,0.06)',
                  }}
                  className="w-full sm:w-auto px-5 py-3 min-h-[44px] rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-sm font-medium text-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer"
                >
                  {isDev ? 'Submit Delivery →' : 'Open Review & Pay →'}
                </button>
              )}
            </div>
          </div>

          {/* 3 Clean KPI Cards */}
          <IntelligenceControlRoomDashboard
            ledgerRows={ledgerRows}
            scheduleData={scheduleData}
            onSelectQuickFilter={handleFilterAndJump}
          />

          {/* Milestones Grid (Nested radius: 16px outer card -> 12px inner cards) */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#171717]/[0.08] space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#171717]/[0.08] pb-4">
              <h3 className="text-lg font-medium text-[#171717]">
                Contract milestones ({ledgerRows.length})
              </h3>
              <span className="text-xs text-[#737373]">
                Select a milestone to inspect deliverables or release payout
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
                    className="p-5 rounded-[12px] bg-[#fafafa] border border-[#171717]/[0.08] hover:border-[#171717]/25 transition-colors cursor-pointer space-y-3.5 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-[6px] bg-white text-[#525252] border border-[#171717]/[0.08]">
                        {layerBadge.label}
                      </span>
                      <span
                        className={`text-xs font-mono px-2.5 py-0.5 rounded-[6px] border ${
                          isApproved
                            ? 'bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/20'
                            : isPendingReview
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-white text-[#737373] border-[#171717]/[0.08]'
                        }`}
                      >
                        {row.stateMachineStatus}
                      </span>
                    </div>

                    <h4 className="text-base font-medium text-[#171717] group-hover:text-[#16a34a] transition-colors leading-snug">
                      {row.milestoneTitle}
                    </h4>

                    <div className="flex items-center justify-between pt-3 border-t border-[#171717]/[0.08]">
                      <span className="text-xs text-[#737373]">Milestone budget</span>
                      <span className="text-lg font-medium text-[#171717] tabular-nums">
                        {formatInr(row.agreedAmountCents)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supporting Project Views (Line icons, no emojis) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              onClick={() => navigate('/intelligence')}
              className="p-5 rounded-2xl bg-white border border-[#171717]/[0.08] hover:border-[#171717]/25 transition-colors cursor-pointer flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div>
                <div className="text-sm font-medium text-[#171717]">Financial ledger</div>
                <div className="text-xs text-[#737373]">Full payout &amp; audit table</div>
              </div>
              <span className="text-xs font-mono text-[#525252]">Open &rarr;</span>
            </div>

            <div
              onClick={() => navigate('/timeline')}
              className="p-5 rounded-2xl bg-white border border-[#171717]/[0.08] hover:border-[#171717]/25 transition-colors cursor-pointer flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div>
                <div className="text-sm font-medium text-[#171717]">Delivery timeline</div>
                <div className="text-xs text-[#737373]">Milestone schedule &amp; dates</div>
              </div>
              <span className="text-xs font-mono text-[#525252]">Open &rarr;</span>
            </div>

            <div
              onClick={() => navigate('/trust')}
              className="p-5 rounded-2xl bg-white border border-[#171717]/[0.08] hover:border-[#171717]/25 transition-colors cursor-pointer flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div>
                <div className="text-sm font-medium text-[#171717]">Evidence passport</div>
                <div className="text-xs text-[#737373]">SHA-256 verification receipt</div>
              </div>
              <span className="text-xs font-mono text-[#525252]">Open &rarr;</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

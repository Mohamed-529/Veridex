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
    <div className="space-y-7 font-sans">
      {/* Crisp Page Header (Max 2 lines, generous spacing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#0b1f17]/10 pb-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-[#0b1f17] tracking-tight">
            {isClient
              ? `Contracts — ${currentUser?.name ?? 'Client'}`
              : `Workspace — ${currentUser?.name ?? 'Developer'}`}
          </h1>
          <p className="text-base text-[#3d5248]">
            {isClient
              ? 'Track milestone verification and release escrow payments.'
              : 'Submit GitHub deliverables and track your milestone payouts.'}
          </p>
        </div>

        {isClient && (
          <button
            type="button"
            onClick={onOpenCreateProject}
            className="px-5 py-3 rounded-full bg-[#0b1f17] hover:bg-[#183528] text-white text-sm font-bold transition shadow-sm cursor-pointer shrink-0"
          >
            + New Project
          </button>
        )}
      </div>

      {isClient && hasUnassignedProject && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-medium">
          <strong>Pending Developer Assignment:</strong> Assign a developer to your current project or delete it before creating a new one.
        </div>
      )}

      {!activeContract && !isDemoUser ? (
        <div className="p-10 rounded-3xl bg-white border border-dashed border-[#0b1f17]/15 text-center space-y-4">
          <div className="text-4xl">📋</div>
          <h2 className="text-2xl font-bold text-[#0b1f17]">No Active Contracts Yet</h2>
          <p className="text-base text-[#3d5248] max-w-md mx-auto">
            {isClient
              ? 'Define your project scope and select a developer in Developer Directory.'
              : 'Assigned client contracts will appear here automatically.'}
          </p>
          {isClient && (
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="px-6 py-3 rounded-full bg-[#0b1f17] hover:bg-[#183528] text-white text-sm font-bold transition cursor-pointer"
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
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    activeContract?.id === c.id
                      ? 'bg-[#0b1f17] text-white shadow-sm'
                      : 'bg-white text-[#3d5248] hover:bg-[#e9efe6] border border-[#0b1f17]/10'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {/* Primary Contract Summary Card (3-Second Scan: Crisp "Contract Active" badge, 3 key data points, 1 primary button) */}
          <div className="p-7 sm:p-8 rounded-3xl bg-[#e9efe6] border border-[#0b1f17]/10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
            <div className="space-y-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white text-[#116329] border border-[#2f7a50]/30">
                  <span className="w-2 h-2 rounded-full bg-[#059669]" />
                  <span>{isUnassigned ? 'Awaiting Developer' : 'Contract Active'}</span>
                </span>

                {activeContract && (() => {
                  const warranty = getContractSupportWarrantyStatus(
                    activeContract.id,
                    activeContract.milestones
                  );
                  return warranty.isSettled ? (
                    <span className="px-3 py-1 rounded-full bg-[#116329] text-white text-xs font-bold">
                      🛡️ 45-Day Support Active ({warranty.daysRemaining}d left)
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-xs font-semibold">
                      🔒 Source Code Locked Until Settled
                    </span>
                  );
                })()}
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0b1f17] tracking-tight">
                {activeContract?.title}
              </h2>
              <p className="text-base text-[#3d5248] line-clamp-2">
                {activeContract?.description}
              </p>

              {/* 3 Primary Data Points + Collapsible Technical ID */}
              <div className="flex flex-wrap items-center gap-5 pt-1 text-base text-[#0b1f17]">
                <span>
                  Budget: <strong className="font-extrabold text-[#116329]">{formatInr(activeContract?.totalBudgetCents ?? 0)}</strong>
                </span>
                <span>•</span>
                <span>
                  Developer: <strong>{contractorDisplayName}</strong>
                </span>
                <span>•</span>
                <span>
                  Client: <strong>{clientDisplayName}</strong>
                </span>
              </div>

              {activeContract && (() => {
                const warranty = getContractSupportWarrantyStatus(
                  activeContract.id,
                  activeContract.milestones
                );
                return (
                  <details className="text-xs text-[#3d5248] pt-1">
                    <summary className="cursor-pointer font-semibold hover:text-[#0b1f17]">
                      View technical details
                    </summary>
                    <div className="pt-2 font-mono space-y-1">
                      <div>Contract ID: {activeContract.id}</div>
                      {warranty.isSettled && warranty.unlockedRepoUrl && (
                        <div>
                          Unlocked Source:{' '}
                          <a
                            href={warranty.unlockedRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#059669] underline font-bold"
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
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {isClient && isUnassigned && activeContract ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAssignDeveloper
                        ? onOpenAssignDeveloper(activeContract.id)
                        : navigate('/marketplace')
                    }
                    className="px-6 py-3.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                  {onDeleteContract && (
                    <button
                      type="button"
                      onClick={() => void onDeleteContract(activeContract.id)}
                      className="px-5 py-3.5 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold transition cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => navigate('/reviews')}
                  className="px-7 py-4 rounded-full bg-[#0b1f17] hover:bg-[#183528] text-white text-base font-bold shadow-md transition whitespace-nowrap cursor-pointer"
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

          {/* Milestones Grid (3-Second Scan: Layer badge, Status, Title, Budget in ₹) */}
          <div className="p-7 rounded-3xl bg-white border border-[#0b1f17]/10 space-y-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#0b1f17]/10 pb-4">
              <h3 className="text-xl font-bold text-[#0b1f17]">
                Contract Milestones ({ledgerRows.length})
              </h3>
              <span className="text-sm text-[#3d5248]">
                Click any milestone to review or release payout
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                    className="p-6 rounded-2xl bg-[#f6f5f0] border border-[#0b1f17]/10 hover:border-[#2f7a50] transition cursor-pointer space-y-4 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full font-bold border ${layerBadge.colorClass}`}
                      >
                        {layerBadge.label}
                      </span>
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full font-bold border ${
                          isApproved
                            ? 'bg-[#e9efe6] text-[#116329] border-[#2f7a50]/30'
                            : isPendingReview
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-white text-[#3d5248] border-[#0b1f17]/10'
                        }`}
                      >
                        {row.stateMachineStatus}
                      </span>
                    </div>

                    <h4 className="text-lg font-bold text-[#0b1f17] group-hover:text-[#059669] transition leading-snug">
                      {row.milestoneTitle}
                    </h4>

                    <div className="flex items-center justify-between pt-3 border-t border-[#0b1f17]/10">
                      <span className="text-sm text-[#3d5248]">Milestone Budget</span>
                      <span className="text-xl font-extrabold text-[#0b1f17] tabular-nums">
                        {formatInr(row.agreedAmountCents)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supporting Project Views */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              onClick={() => navigate('/intelligence')}
              className="p-5 rounded-2xl bg-white border border-[#0b1f17]/10 hover:border-[#2f7a50] transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <div className="text-base font-bold text-[#0b1f17]">⚡ Financial Ledger</div>
                <div className="text-sm text-[#3d5248]">Full payout &amp; audit table</div>
              </div>
              <span className="text-sm font-bold text-[#2f7a50]">Open &rarr;</span>
            </div>

            <div
              onClick={() => navigate('/timeline')}
              className="p-5 rounded-2xl bg-white border border-[#0b1f17]/10 hover:border-[#2f7a50] transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <div className="text-base font-bold text-[#0b1f17]">◷ Delivery Timeline</div>
                <div className="text-sm text-[#3d5248]">Milestone schedule &amp; dates</div>
              </div>
              <span className="text-sm font-bold text-[#2f7a50]">Open &rarr;</span>
            </div>

            <div
              onClick={() => navigate('/trust')}
              className="p-5 rounded-2xl bg-white border border-[#0b1f17]/10 hover:border-[#2f7a50] transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <div className="text-base font-bold text-[#0b1f17]">🛡 Evidence Passport</div>
                <div className="text-sm text-[#3d5248]">SHA-256 verification receipt</div>
              </div>
              <span className="text-sm font-bold text-[#2f7a50]">Open &rarr;</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

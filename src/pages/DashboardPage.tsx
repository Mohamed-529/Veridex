import React from 'react';
import { useNavigate } from '../router/Router.tsx';
import { IntelligenceControlRoomDashboard } from '../components/dashboard/IntelligenceControlRoomDashboard.tsx';
import type { FinancialLedgerRow, ContractScheduleResponse, User, Contract } from '../types/domain.ts';
import {
  DEFAULT_DEVELOPER_AVATARS,
  isDemoSandboxUser,
} from '../utils/developerProfiles.ts';
import { getContractPartyNames, getContractSupportWarrantyStatus } from '../utils/localWorkflowStore.ts';
import { getMilestoneLayerBadge } from '../utils/inputValidation.ts';
import { VERIDEX_ESCROW_VAULT_UPI } from '../utils/escrowVault.ts';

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

function formatInrDecimal(cents: number): string {
  return `₹${((cents || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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

  const firstMilestoneCents =
    activeContract?.milestones?.[0]?.agreedAmountCents ??
    activeContract?.totalBudgetCents ??
    250000;
  const permittedPayoutCents =
    ledgerRows[0]?.permittedAmountCents && ledgerRows[0].permittedAmountCents > 0
      ? ledgerRows[0].permittedAmountCents
      : Math.round(firstMilestoneCents * 0.91);

  const handleFilterAndJump = (filterType: string) => {
    onSelectQuickFilter(filterType);
    navigate('/intelligence');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E2D6] pb-4">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#132019] tracking-tight">
            {isClient ? 'Client Contracts & Escrow' : 'Engineering Workspace'}
          </h1>
          <p className="text-sm text-[#3D4D44]">
            {isClient
              ? 'Verify software deliverables against contract milestones before releasing escrow holds'
              : 'Submit GitHub pull requests and track milestone escrow payouts'}
          </p>
        </div>

        {isClient && (
          <button
            type="button"
            onClick={onOpenCreateProject}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold text-center shadow-xs transition-colors cursor-pointer shrink-0"
          >
            + New Project
          </button>
        )}
      </div>

      {isClient && hasUnassignedProject && (
        <div className="p-4 rounded-xl bg-white border border-[#E6E2D6] text-[#132019] text-xs font-medium flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span>
            <strong>Pending developer assignment:</strong> Assign an engineer to your current project or delete it before creating a new one
          </span>
        </div>
      )}

      {!activeContract && !isDemoUser ? (
        <div className="p-10 rounded-2xl veridex-editorial-card text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] text-[#146C4E] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
            </svg>
          </div>
          <h2 className="font-editorial text-xl font-medium text-[#132019]">No active contracts yet</h2>
          <p className="text-sm text-[#3D4D44] max-w-md mx-auto">
            {isClient
              ? 'Define your project scope and select a developer in the Developer Directory'
              : 'Assigned client contracts appear here automatically'}
          </p>
          {isClient && (
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="px-5 py-2.5 rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold transition-colors cursor-pointer"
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
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    activeContract?.id === c.id
                      ? 'bg-[#146C4E] text-white'
                      : 'bg-white text-[#3D4D44] hover:bg-[#F7F5EE] border border-[#E6E2D6]'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SIGNATURE 2-COLUMN PRIVATE-WEALTH CONTRACT & ESCROW SPLIT
              (Direct match to image_06a832f0.png on Laptop & Mobile)
          ═══════════════════════════════════════════════════════════════ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* LEFT CARD: Core Contract Card with Active Badge, Audit Log / Contract PDF links, Amount & Dual Avatars */}
            <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-5">
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019] leading-snug">
                    {activeContract?.title || 'Core Payment Gateway & OAuth2 Microservice Contract'}
                  </h2>
                  <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#146C4E] text-xs font-semibold shrink-0">
                    {isUnassigned ? 'Awaiting Dev' : 'Active'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#3D4D44] line-clamp-2">
                  {activeContract?.description}
                </p>

                {/* Bullet Action Links (• Audit Log, • Contract PDF) */}
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#132019] pt-1">
                  <li className="flex items-center gap-2">
                    <span className="text-[#146C4E] font-bold">&bull;</span>
                    <button
                      type="button"
                      onClick={() => navigate('/intelligence')}
                      className="hover:text-[#146C4E] underline-offset-4 hover:underline cursor-pointer font-medium"
                    >
                      Audit Log
                    </button>
                    <span className="text-xs text-[#64746B]">&middot; Developer: {contractorDisplayName}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#146C4E] font-bold">&bull;</span>
                    <button
                      type="button"
                      onClick={() => navigate('/trust')}
                      className="hover:text-[#146C4E] underline-offset-4 hover:underline cursor-pointer font-medium"
                    >
                      Contract PDF &amp; Evidence Passport
                    </button>
                    <span className="text-xs text-[#64746B]">&middot; Client: {clientDisplayName}</span>
                  </li>
                </ul>

                {activeContract && (() => {
                  const warranty = getContractSupportWarrantyStatus(
                    activeContract.id,
                    activeContract.milestones
                  );
                  return (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {warranty.isSettled ? (
                        <span className="px-2.5 py-1 rounded-md bg-[#DCFCE7] text-[#146C4E] text-xs font-medium">
                          45-day support active ({warranty.daysRemaining}d left)
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-md bg-[#F7F5EE] text-[#3D4D44] border border-[#E6E2D6] text-xs font-mono">
                          Source code locked until settled
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Bottom Bar: Permitted Amount on Left + Overlapping Dual Avatars & Action on Right */}
              <div className="pt-4 border-t border-[#E6E2D6] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xl sm:text-2xl font-semibold text-[#132019] tabular-nums">
                  {formatInrDecimal(permittedPayoutCents)}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2 overflow-hidden">
                    <img
                      src={DEFAULT_DEVELOPER_AVATARS['dev_03']}
                      alt={contractorDisplayName || 'Developer'}
                      referrerPolicy="no-referrer"
                      className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    />
                    <img
                      src={DEFAULT_DEVELOPER_AVATARS['client_01']}
                      alt={clientDisplayName || 'Client'}
                      referrerPolicy="no-referrer"
                      className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    />
                  </div>

                  {isClient && isUnassigned && activeContract && onDeleteContract && (
                    <button
                      type="button"
                      onClick={() => void onDeleteContract(activeContract.id)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-[#E6E2D6] text-[#dc2626] text-xs font-medium transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT CARD: Escrow & Payouts Summary + Deep Forest Emerald Primary CTA */}
            <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019]">
                  Escrow &amp; Payouts
                </h2>

                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2 text-[#3D4D44]">
                    <span>Escrow Details</span>
                    <span className="font-semibold text-[#132019] tabular-nums">
                      {formatInrDecimal(firstMilestoneCents)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E2D6]">
                    <span className="text-base sm:text-lg font-semibold text-[#132019] tabular-nums">
                      {formatInrDecimal(permittedPayoutCents)}
                    </span>
                    <span className="font-mono text-xs text-[#3D4D44] truncate max-w-[190px]">
                      {VERIDEX_ESCROW_VAULT_UPI}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 text-[#3D4D44]">
                    <span>Freeze Request</span>
                    <span className="font-semibold text-[#132019]">Veridex Vault</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {isClient && isUnassigned && activeContract ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAssignDeveloper
                        ? onOpenAssignDeveloper(activeContract.id)
                        : navigate('/marketplace')
                    }
                    className="w-full py-3 px-5 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/reviews')}
                    className="w-full py-3 px-5 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    {isDev
                      ? 'Submit Delivery →'
                      : `Freeze ${formatInrDecimal(firstMilestoneCents)} into Veridex Vault`}
                  </button>
                )}
              </div>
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

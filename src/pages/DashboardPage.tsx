import React, { useState } from 'react';
import { useNavigate } from '../router/Router.tsx';
import { IntelligenceControlRoomDashboard } from '../components/dashboard/IntelligenceControlRoomDashboard.tsx';
import type { FinancialLedgerRow, ContractScheduleResponse, User, Contract, PayPalTransactionRecord } from '../types/domain.ts';
import {
  acceptLocalContract,
  getContractPartyNames,
  getContractSupportWarrantyStatus,
  getLocalMilestoneState,
} from '../utils/localWorkflowStore.ts';
import { getMilestoneLayerBadge } from '../utils/inputValidation.ts';
import { UpiEscrowVaultModal } from '../components/payments/UpiEscrowVaultModal.tsx';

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
  onAcceptContract?: (contractId: string) => Promise<boolean>;
  onFreezeEscrowHold?: (
    contractId: string,
    milestoneId: string,
    amountCents: number,
    options?: { holdUtr?: string; simulated?: boolean }
  ) => Promise<PayPalTransactionRecord | null>;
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
  onAcceptContract,
  onFreezeEscrowHold,
}: DashboardPageProps) {
  const navigate = useNavigate();
  const isClient = currentUser?.role === 'CLIENT';
  const isDev = currentUser?.role === 'DEVELOPER';
  const [cashfreeModalOpen, setCashfreeModalOpen] = useState(false);
  const [fundingSubmitting, setFundingSubmitting] = useState(false);
  const [acceptingContract, setAcceptingContract] = useState(false);

  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null;
  const firstMs = activeContract?.milestones?.[0] ?? null;
  const firstMsId = firstMs?.id ?? 'ms_seed_01';
  const firstMsAmountCents = firstMs?.agreedAmountCents ?? activeContract?.totalBudgetCents ?? 250000;
  const localMsState = activeContract
    ? getLocalMilestoneState(activeContract.id, firstMsId)
    : null;
  const isFundedInSandbox =
    localMsState?.paypalTx?.status === 'AUTHORIZED' ||
    localMsState?.paypalTx?.status === 'CAPTURED' ||
    firstMs?.paymentStatus === 'AUTHORIZED' ||
    firstMs?.paymentStatus === 'CAPTURED';

  const partyNames = activeContract ? getContractPartyNames(activeContract.id) : null;
  const isUnassigned = activeContract?.developerId === 'unassigned_open_bidding';
  const hasUnassignedProject = contracts.some(
    (c) => c.developerId === 'unassigned_open_bidding'
  );
  const contractorDisplayName = isUnassigned
    ? 'Unassigned'
    : partyNames?.developerName ?? (isDev ? currentUser?.name : 'Mohamed-529');
  const clientDisplayName =
    partyNames?.clientName ?? (isClient ? currentUser?.name : 'Client');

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
            data-testid="open-create-contract-modal-btn"
            onClick={onOpenCreateProject}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold text-center shadow-xs transition-colors cursor-pointer shrink-0"
          >
            + Create New Contract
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

      {!activeContract ? (
        <div className="p-10 rounded-2xl veridex-editorial-card text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6] text-[#146C4E] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
            </svg>
          </div>
          <h2 className="font-editorial text-xl font-medium text-[#132019]">No active projects yet</h2>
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
                    activeContract.id === c.id
                      ? 'bg-[#146C4E] text-white'
                      : 'bg-white text-[#3D4D44] hover:bg-[#F7F5EE] border border-[#E6E2D6]'
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {/* Active Contract Summary Card (Bound strictly to real activeContract data) */}
          <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-3 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#146C4E] text-xs font-semibold shrink-0">
                  {isUnassigned ? 'Awaiting Dev' : activeContract.status}
                </span>
                <span className="text-xs font-mono text-[#64746B]">
                  Developer: <strong className="text-[#132019]">{contractorDisplayName}</strong> &middot; Client:{' '}
                  <strong className="text-[#132019]">{clientDisplayName}</strong>
                </span>
              </div>

              <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019] leading-snug">
                {activeContract.title}
              </h2>

              <p className="text-xs sm:text-sm text-[#3D4D44] leading-relaxed">
                {activeContract.description}
              </p>

              {(() => {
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

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#E6E2D6] shrink-0">
              <div className="text-left lg:text-right">
                <span className="text-xs font-mono text-[#64746B] block">Total Contract Budget</span>
                <span className="text-xl sm:text-2xl font-semibold text-[#132019] tabular-nums">
                  {formatInrDecimal(activeContract.totalBudgetCents)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isClient && isUnassigned && onDeleteContract && (
                  <button
                    type="button"
                    onClick={() => void onDeleteContract(activeContract.id)}
                    className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-rose-50 border border-[#E6E2D6] text-[#dc2626] text-xs font-medium transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                )}

                {isClient && !isUnassigned && !isFundedInSandbox && (
                  <button
                    type="button"
                    data-testid="contracts-pay-cashfree-sandbox-btn"
                    onClick={() => setCashfreeModalOpen(true)}
                    className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-bold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    Authorize via Razorpay Test Mode ({formatInr(firstMsAmountCents)})
                  </button>
                )}

                {isFundedInSandbox && (
                  <span
                    data-testid="contracts-funded-sandbox-badge"
                    className="px-3 py-2 rounded-xl bg-[#E8F3EE] border border-[#146C4E]/30 text-[#146C4E] text-xs font-mono font-bold"
                  >
                    ✓ FUNDED_IN_SANDBOX
                  </span>
                )}

                {isClient && isUnassigned ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAssignDeveloper
                        ? onOpenAssignDeveloper(activeContract.id)
                        : navigate('/marketplace')
                    }
                    className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                ) : isDev ? (
                  <button
                    type="button"
                    data-testid="accept-contract-open-delivery-btn"
                    disabled={acceptingContract}
                    onClick={async () => {
                      if (!activeContract) return;
                      if (!activeContract.developerAcceptedAt) {
                        setAcceptingContract(true);
                        const accepted = onAcceptContract
                          ? await onAcceptContract(activeContract.id)
                          : (acceptLocalContract(activeContract.id), true);
                        setAcceptingContract(false);
                        if (!accepted) return;
                      }
                      if (typeof window !== 'undefined') {
                        window.sessionStorage.setItem(
                          'veridex_prefill_delivery_repo',
                          'https://github.com/oslo-project/oauth2'
                        );
                      }
                      onSelectMilestone(firstMsId);
                      navigate('/reviews');
                    }}
                    className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-60 text-white text-xs font-bold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    {acceptingContract
                      ? 'Accepting Contract...'
                      : activeContract.developerAcceptedAt
                      ? 'Open Delivery Workbench →'
                      : 'Accept Contract & Open Delivery →'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMilestone(firstMsId);
                      navigate('/reviews');
                    }}
                    className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#123126] hover:bg-[#1B4636] text-white text-xs font-semibold text-center shadow-xs transition-colors cursor-pointer"
                  >
                    Open Escrow &amp; Payouts &rarr;
                  </button>
                )}
              </div>
            </div>
          </div>

          <UpiEscrowVaultModal
            isOpen={cashfreeModalOpen}
            mode="HOLD"
            amountCents={firstMsAmountCents}
            milestoneTitle={firstMs?.title ?? activeContract.title}
            clientName={clientDisplayName}
            developerName={contractorDisplayName}
            submitting={fundingSubmitting}
            onClose={() => setCashfreeModalOpen(false)}
            onConfirm={async ({ utr, simulated }) => {
              if (!onFreezeEscrowHold) {
                setCashfreeModalOpen(false);
                return;
              }
              setFundingSubmitting(true);
              await onFreezeEscrowHold(activeContract.id, firstMsId, firstMsAmountCents, {
                holdUtr: utr,
                simulated,
              });
              setFundingSubmitting(false);
              setCashfreeModalOpen(false);
            }}
          />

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

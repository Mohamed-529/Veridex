import React, { useState, useMemo } from 'react';
import { BryntumGanttViewer } from '../components/BryntumGanttViewer.tsx';
import type { Contract, ContractScheduleResponse, ScheduleRecoveryProposal, ContractScheduleTask } from '../types/domain.ts';
import { apiUrl } from '../utils/apiClient.ts';

interface TimelinePageProps {
  scheduleData: ContractScheduleResponse | null;
  contracts?: Contract[];
  selectedContractId?: string;
  isDemoUser?: boolean;
  loading: boolean;
  onLoadControlTowerDemo: () => Promise<void>;
  onAnalyzeScheduleRisk: () => Promise<void>;
  onReviewProposal: (proposal: ScheduleRecoveryProposal, decision: 'APPROVE' | 'REJECT') => Promise<void>;
  scheduleDecisionReason: string;
  setScheduleDecisionReason: (reason: string) => void;
  token?: string;
  onNavigateToReviews?: () => void;
  onNavigateToDisputes?: () => void;
  onNavigateToIntelligence?: () => void;
  onBackToContracts?: () => void;
}

function formatInrCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '—';
  return `₹${(cents / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TimelinePage({
  scheduleData,
  contracts,
  selectedContractId,
  loading,
  onReviewProposal,
  scheduleDecisionReason,
  setScheduleDecisionReason,
  token,
  onNavigateToReviews,
  onBackToContracts,
}: TimelinePageProps) {
  const [filterMode, setFilterMode] = useState<'ALL' | 'CRITICAL' | 'AT_RISK' | 'BLOCKED'>('ALL');

  // Build real contract schedule automatically for registered users when backend scheduleData is unavailable
  const effectiveScheduleData = useMemo<ContractScheduleResponse | null>(() => {
    if (scheduleData) return scheduleData;
    const active = contracts?.find((c) => c.id === selectedContractId) ?? contracts?.[0];
    if (!active || !active.milestones?.length) return null;
    const nowIso = new Date().toISOString();
    const tasks: ContractScheduleTask[] = active.milestones.map((m, idx) => {
      const startMs = new Date(active.createdAt || nowIso).getTime() + idx * 7 * 86400000;
      const startIso = new Date(startMs).toISOString();
      const endIso = m.deadlineIso || new Date(startMs + 10 * 86400000).toISOString();
      return {
        id: m.id,
        milestoneId: m.id,
        sequenceOrder: m.sequenceOrder,
        name: m.title,
        startDate: startIso,
        endDate: endIso,
        duration: Math.max(1, Math.round((new Date(endIso).getTime() - startMs) / 86400000)),
        durationUnit: 'day',
        percentDone: m.status === 'SETTLED' || m.status === 'APPROVED' ? 100 : m.status === 'PENDING_REVIEW' ? 75 : 25,
        baselineStartDate: startIso,
        baselineEndDate: endIso,
        baselines: [{ startDate: startIso, endDate: endIso, label: 'Agreed Contract Baseline' }],
        actualSubmittedAt: null,
        status: m.status,
        paymentStatus: m.paymentStatus,
        scheduleHealth: m.status === 'SETTLED' || m.status === 'APPROVED' ? 'COMPLETED' : 'ON_TRACK',
        critical: idx === 0,
        isOverdue: false,
        isAtRisk: false,
        isBlockedByDependency: false,
        blockingMilestoneIds: [],
        lateDays: 0,
        baselineVarianceDays: 0,
        agreedAmountCents: m.agreedAmountCents,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: active.developerId,
        assignedDeveloperName: active.developerId === 'unassigned_open_bidding' ? 'Unassigned' : 'Assigned Developer',
        evidenceStatus: m.status === 'PENDING_REVIEW' ? 'SUBMITTED' : m.status === 'APPROVED' || m.status === 'SETTLED' ? 'VERIFIED' : 'NONE',
        ciStatus: 'NONE',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: [],
        riskExplanation: 'On track',
        parentId: null,
      };
    });
    return {
      contractId: active.id,
      contractTitle: active.title,
      referenceTimeIso: nowIso,
      tasks,
      dependencies: [],
      resources: [],
      assignments: [],
      criticalPathTaskIds: tasks[0] ? [tasks[0].id] : [],
      proposals: [],
      summary: {
        totalMilestones: tasks.length,
        completedCount: tasks.filter((t) => t.status === 'SETTLED' || t.status === 'APPROVED').length,
        overdueCount: 0,
        atRiskCount: 0,
        blockedByDependencyCount: 0,
        criticalPathCount: tasks.length > 0 ? 1 : 0,
        pendingProposalsCount: 0,
      },
    };
  }, [scheduleData, contracts, selectedContractId]);

  // Downstream delay simulation state
  const [simMilestoneId, setSimMilestoneId] = useState<string>('');
  const [simDelayDays, setSimDelayDays] = useState<number>(7);
  const [simResult, setSimResult] = useState<{
    impactedMilestones: { milestoneId: string; title: string; originalDeadline: string; newProjectedDeadline: string; daysShifted: number }[];
    criticalPathAffected: boolean;
    contractDeadlineExceeded: boolean;
  } | null>(null);

  // Filter tasks based on selected mode
  const displayedTasks = useMemo<ContractScheduleTask[] | undefined>(() => {
    if (!effectiveScheduleData?.tasks) return undefined;
    switch (filterMode) {
      case 'CRITICAL':
        return effectiveScheduleData.tasks.filter((t) => t.critical);
      case 'AT_RISK':
        return effectiveScheduleData.tasks.filter((t) => t.isAtRisk || t.isOverdue);
      case 'BLOCKED':
        return effectiveScheduleData.tasks.filter((t) => t.isBlockedByDependency);
      case 'ALL':
      default:
        return effectiveScheduleData.tasks;
    }
  }, [effectiveScheduleData, filterMode]);

  const handleSimulateDelay = async () => {
    if (!effectiveScheduleData?.contractId || !simMilestoneId) return;
    try {
      const res = await fetch(
        apiUrl(`/api/v1/contracts/${effectiveScheduleData.contractId}/schedule/impact?milestoneId=${encodeURIComponent(simMilestoneId)}&delayDays=${simDelayDays}`),
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (res.ok) {
        const data = await res.json();
        setSimResult(data);
      }
    } catch {
      // Graceful fallback
    }
  };

  return (
    <div className="space-y-6 font-sans text-[#0F172A]">
      {/* Crisp Header with Project Navigation (Bold Dark Slate #0F172A on Light Surface) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-[6px] text-xs font-medium bg-[#F1F5F9] text-[#059669] border border-[#E2E8F0] font-mono">
              PROJECT SCHEDULE
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
              {effectiveScheduleData?.contractTitle ?? 'Contract Delivery Timeline'}
            </h1>
          </div>
          <p className="text-xs text-[#475569] mt-1">
            Milestone deadlines, dependencies, and delivery progress for your active contract.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onBackToContracts && (
            <button
              type="button"
              onClick={onBackToContracts}
              className="px-3.5 py-2 rounded-[10px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] transition cursor-pointer"
            >
              &larr; Back to Contracts
            </button>
          )}
          {onNavigateToReviews && (
            <button
              type="button"
              onClick={onNavigateToReviews}
              className="px-4 py-2 rounded-[10px] bg-[#059669] hover:bg-[#047857] text-xs font-medium text-white transition cursor-pointer"
            >
              Open Escrow &amp; Payouts &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs & Timeline KPIs (Light Toolbar #F8FAFC background, #0F172A text, #059669 active tab) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 rounded-xl">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[#475569] font-mono text-xs mr-1">Filter View:</span>
          {(['ALL', 'CRITICAL', 'AT_RISK', 'BLOCKED'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setFilterMode(mode)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition cursor-pointer ${
                filterMode === mode
                  ? 'bg-[#059669] text-white font-semibold'
                  : 'bg-white text-[#334155] hover:text-[#0F172A] border border-[#E2E8F0]'
              }`}
            >
              {mode === 'ALL'
                ? 'All Tasks'
                : mode === 'CRITICAL'
                  ? 'Critical Path Only'
                  : mode === 'AT_RISK'
                    ? 'At Risk / Overdue'
                    : 'Blocked by Dependencies'}
            </button>
          ))}
        </div>

        {effectiveScheduleData?.summary && (
          <div className="flex items-center gap-4 text-xs font-mono text-[#475569]">
            <span>
              Total: <strong className="text-[#0F172A]">{effectiveScheduleData.summary.totalMilestones}</strong>
            </span>
            <span>
              Critical: <strong className="text-amber-700">{effectiveScheduleData.summary.criticalPathCount}</strong>
            </span>
            <span>
              Overdue: <strong className="text-rose-700">{effectiveScheduleData.summary.overdueCount}</strong>
            </span>
            <span>
              Blocked: <strong className="text-purple-700">{effectiveScheduleData.summary.blockedByDependencyCount}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Bryntum Gantt Chart Section */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <BryntumGanttViewer
          schedule={effectiveScheduleData}
          tasks={displayedTasks}
          isLoading={loading}
        />
      </div>

      {/* Interactive Downstream Delay Impact Simulator */}
      {effectiveScheduleData && effectiveScheduleData.tasks.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 font-sans text-xs shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-[#0F172A] text-sm">
                Downstream Dependency Delay Impact Analyzer
              </h3>
            </div>
            <span className="text-xs font-mono text-[#64748B]">
              Predictive Finish-to-Start Simulation
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={simMilestoneId}
              onChange={(e) => {
                setSimMilestoneId(e.target.value);
                setSimResult(null);
              }}
              className="px-3 py-1.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A]"
            >
              <option value="">Select a milestone to test delay impact...</option>
              {effectiveScheduleData.tasks.map((t) => (
                <option key={t.milestoneId} value={t.milestoneId}>
                  {t.name} ({t.milestoneId})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <span className="text-[#475569] font-mono text-xs">Hypothetical Delay:</span>
              <input
                type="number"
                min="1"
                max="60"
                value={simDelayDays}
                onChange={(e) => setSimDelayDays(parseInt(e.target.value, 10) || 1)}
                className="w-16 px-2 py-1.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-mono text-center"
              />
              <span className="text-[#475569] font-mono text-xs">days</span>
            </div>

            <button
              onClick={handleSimulateDelay}
              disabled={!simMilestoneId}
              className="px-3.5 py-1.5 rounded-[8px] bg-[#059669] hover:bg-[#047857] disabled:opacity-40 text-xs font-semibold text-white transition cursor-pointer"
            >
              Simulate Cascade
            </button>
          </div>

          {simResult && (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 mt-2 font-mono text-xs text-[#0F172A]">
              <div className="flex flex-wrap items-center gap-4">
                <span className={simResult.criticalPathAffected ? 'text-rose-700 font-bold' : 'text-[#059669]'}>
                  {simResult.criticalPathAffected
                    ? '⚠️ Critical Path Impacted'
                    : '✓ Critical Path Unaffected'}
                </span>
                <span className={simResult.contractDeadlineExceeded ? 'text-rose-700 font-bold' : 'text-[#334155]'}>
                  {simResult.contractDeadlineExceeded
                    ? '⚠️ Final Contract Completion Date Delayed'
                    : '✓ Final Contract Completion Date Safe'}
                </span>
              </div>
              {simResult.impactedMilestones.length > 0 ? (
                <div className="space-y-1 pt-1">
                  <div className="text-[#475569]">Affected Downstream Dependent Milestones:</div>
                  {simResult.impactedMilestones.map((im) => (
                    <div key={im.milestoneId} className="flex items-center justify-between text-[#0F172A] pl-2">
                      <span>• {im.title} ({im.milestoneId})</span>
                      <span className="text-amber-700">
                        {im.originalDeadline.slice(0, 10)} → {im.newProjectedDeadline.slice(0, 10)} (+{im.daysShifted}d)
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[#64748B]">No downstream milestones depend on this task.</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI Schedule Recovery Proposals Section */}
      {effectiveScheduleData && effectiveScheduleData.proposals.length > 0 && (
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>🤖</span> AI Schedule-Risk Recovery Proposals (Human Fiduciary Approval Required)
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                AI schedule proposals recalculate downstream Finish-to-Start dependencies while preserving contractual budgets.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {effectiveScheduleData.proposals.map((prop: ScheduleRecoveryProposal) => (
                <div
                  key={prop.id}
                  className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3 font-mono text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-white text-sm">
                      Proposal <span className="text-amber-400">{prop.id}</span> — Milestone: {prop.milestoneId}
                    </div>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                      {prop.status}
                    </span>
                  </div>

                  <p className="text-zinc-300 font-sans text-xs">{prop.aiRationale}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-zinc-400 bg-zinc-900 p-2.5 rounded-lg border border-zinc-800/80">
                    <div>
                      Proposed Window:{' '}
                      <span className="text-white">
                        {prop.proposedStartDate.slice(0, 10)} → {prop.proposedEndDate.slice(0, 10)}
                      </span>
                    </div>
                    <div>
                      Shift Amount: <span className="text-amber-400 font-bold">+{prop.delayDays} days</span>
                    </div>
                    <div>
                      Contractual Budget:{' '}
                      <span className="text-emerald-400 font-bold">
                        {formatInrCents(prop.preservesContractualAmountCents)} (UNCHANGED)
                      </span>
                    </div>
                  </div>

                  {prop.status === 'PENDING' && (
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
                      <input
                        type="text"
                        value={scheduleDecisionReason}
                        onChange={(e) => setScheduleDecisionReason(e.target.value)}
                        className="w-full sm:flex-1 sm:min-w-[240px] min-w-0 px-3 py-2 sm:py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                        placeholder="Fiduciary reason for approving/rejecting recovery..."
                      />
                      <button
                        disabled={loading}
                        onClick={() => void onReviewProposal(prop, 'APPROVE')}
                        className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-zinc-950 text-center transition disabled:opacity-50"
                      >
                        Approve Shift
                      </button>
                      <button
                        disabled={loading}
                        onClick={() => void onReviewProposal(prop, 'REJECT')}
                        className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg bg-zinc-800 hover:bg-zinc-700 font-semibold text-xs text-rose-400 border border-rose-800/40 text-center transition disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useMemo, useRef, useCallback } from 'react';
import { BryntumGantt } from '@bryntum/gantt-react';
import type { GridColumnConfig } from '@bryntum/gantt';
import type {
  ContractScheduleDependency,
  ContractScheduleResponse,
  ContractScheduleTask,
} from '../types/domain.ts';
import '@bryntum/gantt/gantt.css';
import '@bryntum/gantt/stockholm-light.css';

export interface BryntumGanttViewerProps {
  schedule?: ContractScheduleResponse | null;
  tasks?: ContractScheduleTask[];
  dependencies?: ContractScheduleDependency[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  readOnly?: boolean;
  height?: number | string;
  onSelectMilestone?: (milestoneId: string) => void;
}

/**
 * Fallback representative schedule dataset used when no props are provided
 * (e.g. standalone test mode or empty state demo).
 */
export const DEFAULT_BRYNTUM_TASKS: ContractScheduleTask[] = [
  {
    id: 'ms_demo_01',
    milestoneId: 'ms_demo_01',
    sequenceOrder: 1,
    name: 'M1: Architecture Blueprint & OpenAPI 3.0.3 Contract',
    startDate: '2026-11-01',
    endDate: '2026-11-08',
    duration: 7,
    durationUnit: 'day',
    percentDone: 100,
    baselineStartDate: '2026-11-01',
    baselineEndDate: '2026-11-08',
    baselines: [
      {
        startDate: '2026-11-01',
        endDate: '2026-11-08',
        label: 'Contract Baseline',
      },
    ],
    actualSubmittedAt: '2026-11-07T12:00:00Z',
    status: 'APPROVED',
    paymentStatus: 'AUTHORIZED',
    scheduleHealth: 'COMPLETED',
    critical: true,
    isOverdue: false,
    isAtRisk: false,
    isBlockedByDependency: false,
    blockingMilestoneIds: [],
    lateDays: 0,
    baselineVarianceDays: 0,
    agreedAmountCents: 500000,
    permittedAmountCents: 500000,
    approvedAmountCents: 500000,
    assignedDeveloperId: 'usr_dev_01',
    assignedDeveloperName: 'Lead Engineer',
    evidenceStatus: 'VERIFIED',
    ciStatus: 'SUCCESS',
    evaluationStatus: 'COMPLETED',
    riskSeverity: 'LOW',
    evidenceReferences: ['ev_commit_01', 'ev_pr_01'],
    riskExplanation: 'Verified against canonical repository commits and clean CI artifacts.',
    children: [
      {
        id: 'ms_demo_01_task_crit_1',
        milestoneId: 'ms_demo_01',
        parentId: 'ms_demo_01',
        sequenceOrder: 1,
        name: 'Task 1.1: OpenAPI 3.0.3 Spec & Schemas [CODE_COMMIT]',
        startDate: '2026-11-01',
        endDate: '2026-11-04',
        duration: 3,
        durationUnit: 'day',
        percentDone: 100,
        baselineStartDate: '2026-11-01',
        baselineEndDate: '2026-11-04',
        baselines: [{ startDate: '2026-11-01', endDate: '2026-11-04', label: 'Spec Baseline' }],
        actualSubmittedAt: '2026-11-03T18:00:00Z',
        status: 'APPROVED',
        paymentStatus: 'AUTHORIZED',
        scheduleHealth: 'COMPLETED',
        critical: true,
        isOverdue: false,
        isAtRisk: false,
        isBlockedByDependency: false,
        blockingMilestoneIds: [],
        lateDays: 0,
        baselineVarianceDays: 0,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'VERIFIED',
        ciStatus: 'NONE',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: ['ev_commit_01'],
        riskExplanation: 'API spec committed and verified.',
        leaf: true,
      },
      {
        id: 'ms_demo_01_task_crit_2',
        milestoneId: 'ms_demo_01',
        parentId: 'ms_demo_01',
        sequenceOrder: 2,
        name: 'Task 1.2: Architecture Documentation & Tests [CI_TESTS]',
        startDate: '2026-11-04',
        endDate: '2026-11-08',
        duration: 4,
        durationUnit: 'day',
        percentDone: 100,
        baselineStartDate: '2026-11-04',
        baselineEndDate: '2026-11-08',
        baselines: [{ startDate: '2026-11-04', endDate: '2026-11-08', label: 'CI Baseline' }],
        actualSubmittedAt: '2026-11-07T12:00:00Z',
        status: 'APPROVED',
        paymentStatus: 'AUTHORIZED',
        scheduleHealth: 'COMPLETED',
        critical: true,
        isOverdue: false,
        isAtRisk: false,
        isBlockedByDependency: false,
        blockingMilestoneIds: [],
        lateDays: 0,
        baselineVarianceDays: 0,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'VERIFIED',
        ciStatus: 'SUCCESS',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: ['ev_pr_01'],
        riskExplanation: 'CI passed with 100% test assertions.',
        leaf: true,
      },
    ],
  },
  {
    id: 'ms_demo_02',
    milestoneId: 'ms_demo_02',
    sequenceOrder: 2,
    name: 'M2: Core Settlement & Hash-Chained Audit Trail',
    startDate: '2026-11-08',
    endDate: '2026-11-18',
    duration: 10,
    durationUnit: 'day',
    percentDone: 40,
    baselineStartDate: '2026-11-08',
    baselineEndDate: '2026-11-15',
    baselines: [
      {
        startDate: '2026-11-08',
        endDate: '2026-11-15',
        label: 'Contract Baseline',
      },
    ],
    actualSubmittedAt: '2026-11-18T10:00:00Z',
    status: 'SUBMITTED',
    paymentStatus: 'AUTHORIZED',
    scheduleHealth: 'OVERDUE',
    critical: true,
    isOverdue: true,
    isAtRisk: true,
    isBlockedByDependency: false,
    blockingMilestoneIds: [],
    lateDays: 3,
    baselineVarianceDays: 3,
    agreedAmountCents: 750000,
    permittedAmountCents: null,
    approvedAmountCents: null,
    assignedDeveloperId: 'usr_dev_01',
    assignedDeveloperName: 'Lead Engineer',
    evidenceStatus: 'SUBMITTED',
    ciStatus: 'FAILURE',
    evaluationStatus: 'COMPLETED',
    riskSeverity: 'HIGH',
    evidenceReferences: ['ev_commit_02', 'ev_ci_fail_02'],
    riskExplanation: 'Unit tests failed; late penalty applies; AI Recovery Proposal generated.',
    children: [
      {
        id: 'ms_demo_02_task_crit_1',
        milestoneId: 'ms_demo_02',
        parentId: 'ms_demo_02',
        sequenceOrder: 1,
        name: 'Task 2.1: SQLite Hash Chain Service [CODE_COMMIT]',
        startDate: '2026-11-08',
        endDate: '2026-11-13',
        duration: 5,
        durationUnit: 'day',
        percentDone: 80,
        baselineStartDate: '2026-11-08',
        baselineEndDate: '2026-11-13',
        baselines: [{ startDate: '2026-11-08', endDate: '2026-11-13', label: 'DB Baseline' }],
        actualSubmittedAt: '2026-11-13T10:00:00Z',
        status: 'SUBMITTED',
        paymentStatus: 'AUTHORIZED',
        scheduleHealth: 'ON_TRACK',
        critical: true,
        isOverdue: false,
        isAtRisk: false,
        isBlockedByDependency: false,
        blockingMilestoneIds: [],
        lateDays: 0,
        baselineVarianceDays: 0,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'SUBMITTED',
        ciStatus: 'NONE',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: ['ev_commit_02'],
        riskExplanation: 'Hash chain implemented.',
        leaf: true,
      },
      {
        id: 'ms_demo_02_task_crit_2',
        milestoneId: 'ms_demo_02',
        parentId: 'ms_demo_02',
        sequenceOrder: 2,
        name: 'Task 2.2: Settlement Policy & CI Integration [CI_TESTS]',
        startDate: '2026-11-13',
        endDate: '2026-11-18',
        duration: 5,
        durationUnit: 'day',
        percentDone: 0,
        baselineStartDate: '2026-11-13',
        baselineEndDate: '2026-11-15',
        baselines: [{ startDate: '2026-11-13', endDate: '2026-11-15', label: 'CI Baseline' }],
        actualSubmittedAt: null,
        status: 'SUBMITTED',
        paymentStatus: 'AUTHORIZED',
        scheduleHealth: 'OVERDUE',
        critical: true,
        isOverdue: true,
        isAtRisk: true,
        isBlockedByDependency: false,
        blockingMilestoneIds: [],
        lateDays: 3,
        baselineVarianceDays: 3,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'CONTRADICTED_OR_INCOMPLETE',
        ciStatus: 'FAILURE',
        evaluationStatus: 'COMPLETED',
        riskSeverity: 'HIGH',
        evidenceReferences: ['ev_ci_fail_02'],
        riskExplanation: 'CI pipeline failed.',
        leaf: true,
      },
    ],
  },
  {
    id: 'ms_demo_03',
    milestoneId: 'ms_demo_03',
    sequenceOrder: 3,
    name: 'M3: Sponsor Integration (Bryntum, APIMatic, PayPal)',
    startDate: '2026-11-18',
    endDate: '2026-11-28',
    duration: 10,
    durationUnit: 'day',
    percentDone: 0,
    baselineStartDate: '2026-11-15',
    baselineEndDate: '2026-11-25',
    baselines: [
      {
        startDate: '2026-11-15',
        endDate: '2026-11-25',
        label: 'Contract Baseline',
      },
    ],
    actualSubmittedAt: null,
    status: 'ACTIVE',
    paymentStatus: 'NOT_READY',
    scheduleHealth: 'BLOCKED_BY_DEPENDENCY',
    critical: true,
    isOverdue: false,
    isAtRisk: true,
    isBlockedByDependency: true,
    blockingMilestoneIds: ['ms_demo_02'],
    lateDays: 0,
    baselineVarianceDays: 3,
    agreedAmountCents: 750000,
    permittedAmountCents: null,
    approvedAmountCents: null,
    assignedDeveloperId: 'usr_dev_01',
    assignedDeveloperName: 'Lead Engineer',
    evidenceStatus: 'NONE',
    ciStatus: 'NONE',
    evaluationStatus: 'NONE',
    riskSeverity: 'NONE',
    evidenceReferences: [],
    riskExplanation: 'Blocked by Finish-to-Start dependency on Milestone 2 completion.',
    children: [
      {
        id: 'ms_demo_03_task_crit_1',
        milestoneId: 'ms_demo_03',
        parentId: 'ms_demo_03',
        sequenceOrder: 1,
        name: 'Task 3.1: Bryntum Timeline & Gantt Tree [CI_TESTS]',
        startDate: '2026-11-18',
        endDate: '2026-11-23',
        duration: 5,
        durationUnit: 'day',
        percentDone: 0,
        baselineStartDate: '2026-11-15',
        baselineEndDate: '2026-11-20',
        baselines: [{ startDate: '2026-11-15', endDate: '2026-11-20', label: 'Gantt Baseline' }],
        actualSubmittedAt: null,
        status: 'ACTIVE',
        paymentStatus: 'NOT_READY',
        scheduleHealth: 'BLOCKED_BY_DEPENDENCY',
        critical: true,
        isOverdue: false,
        isAtRisk: true,
        isBlockedByDependency: true,
        blockingMilestoneIds: ['ms_demo_02'],
        lateDays: 0,
        baselineVarianceDays: 3,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'NONE',
        ciStatus: 'NONE',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: [],
        riskExplanation: 'Awaiting upstream completion.',
        leaf: true,
      },
      {
        id: 'ms_demo_03_task_crit_2',
        milestoneId: 'ms_demo_03',
        parentId: 'ms_demo_03',
        sequenceOrder: 2,
        name: 'Task 3.2: Razorpay Orders & Webhook Settlement Engine [SECURITY_SCAN]',
        startDate: '2026-11-23',
        endDate: '2026-11-28',
        duration: 5,
        durationUnit: 'day',
        percentDone: 0,
        baselineStartDate: '2026-11-20',
        baselineEndDate: '2026-11-25',
        baselines: [{ startDate: '2026-11-20', endDate: '2026-11-25', label: 'Razorpay Baseline' }],
        actualSubmittedAt: null,
        status: 'ACTIVE',
        paymentStatus: 'NOT_READY',
        scheduleHealth: 'BLOCKED_BY_DEPENDENCY',
        critical: true,
        isOverdue: false,
        isAtRisk: true,
        isBlockedByDependency: true,
        blockingMilestoneIds: ['ms_demo_02'],
        lateDays: 0,
        baselineVarianceDays: 3,
        agreedAmountCents: 0,
        permittedAmountCents: null,
        approvedAmountCents: null,
        assignedDeveloperId: 'usr_dev_01',
        assignedDeveloperName: 'Lead Engineer',
        evidenceStatus: 'NONE',
        ciStatus: 'NONE',
        evaluationStatus: 'NONE',
        riskSeverity: 'NONE',
        evidenceReferences: [],
        riskExplanation: 'Awaiting upstream completion.',
        leaf: true,
      },
    ],
  },
];

export const DEFAULT_BRYNTUM_DEPENDENCIES: ContractScheduleDependency[] = [
  {
    id: 'dep_ms_demo_01_ms_demo_02',
    fromTask: 'ms_demo_01',
    toTask: 'ms_demo_02',
    fromEvent: 'ms_demo_01',
    toEvent: 'ms_demo_02',
    type: 2, // 2 = Finish-to-Start (FS) in Bryntum Gantt
    lag: 0,
    lagUnit: 'day',
    isBlocking: false,
  },
  {
    id: 'dep_ms_demo_02_ms_demo_03',
    fromTask: 'ms_demo_02',
    toTask: 'ms_demo_03',
    fromEvent: 'ms_demo_02',
    toEvent: 'ms_demo_03',
    type: 2, // 2 = Finish-to-Start (FS) in Bryntum Gantt
    lag: 0,
    lagUnit: 'day',
    isBlocking: true,
  },
];

function formatInrCents(cents: number | null | undefined): string {
  if (typeof cents !== 'number' || Number.isNaN(cents)) {
    return '₹0.00';
  }
  return '₹' + (cents / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 });
}

function normalizeDateStr(isoStr: string | null | undefined): string {
  if (!isoStr) return new Date().toISOString().slice(0, 10);
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toISOString().slice(0, 10);
  } catch {
    return String(isoStr);
  }
}

const GANTT_COLUMNS: GridColumnConfig[] = [
  { type: 'name', field: 'name', text: 'Milestone / Execution Task', width: 280 },
  { type: 'startdate', field: 'startDate', text: 'Start Date', width: 105 },
  { type: 'enddate', field: 'endDate', text: 'Deadline', width: 105 },
  { type: 'duration', field: 'duration', text: 'Duration', width: 80 },
  { type: 'percentdone', field: 'percentDone', text: '% Done', width: 80, showValue: true },
  {
    text: 'Health',
    field: 'scheduleHealth',
    width: 130,
    htmlEncode: false,
    renderer: (renderData: any) => {
      const record = renderData?.record;
      const h =
        record?.scheduleHealth ??
        (record?.get ? record.get('scheduleHealth') : 'ON_TRACK') ??
        'ON_TRACK';
      const label =
        h === 'COMPLETED'
          ? 'Completed'
          : h === 'OVERDUE'
          ? 'Overdue'
          : h === 'AT_RISK'
          ? 'At Risk'
          : h === 'BLOCKED_BY_DEPENDENCY'
          ? 'Blocked'
          : 'On Track';
      const color =
        h === 'COMPLETED' || h === 'ON_TRACK'
          ? '#059669'
          : h === 'OVERDUE'
          ? '#dc2626'
          : h === 'AT_RISK'
          ? '#d97706'
          : '#7c3aed';
      const bg =
        h === 'COMPLETED' || h === 'ON_TRACK'
          ? '#ecfdf5'
          : h === 'OVERDUE'
          ? '#fef2f2'
          : h === 'AT_RISK'
          ? '#fffbeb'
          : '#f5f3ff';
      return `<span style="font-weight:600;color:${color};background:${bg};border:1px solid ${color}40;padding:2px 8px;border-radius:9999px;font-size:11px;">${label}</span>`;
    },
  },
  {
    text: 'Payment Status',
    field: 'paymentStatus',
    width: 130,
    htmlEncode: false,
    renderer: (renderData: any) => {
      const record = renderData?.record;
      const ps =
        record?.paymentStatus ??
        (record?.get ? record.get('paymentStatus') : 'NOT_READY') ??
        'NOT_READY';
      let color = '#334155';
      let bg = '#F1F5F9';
      if (ps === 'CAPTURED' || ps === 'SIMULATED_CAPTURED') {
        color = '#059669';
        bg = '#ecfdf5';
      } else if (ps === 'AUTHORIZED' || ps === 'SIMULATED_AUTHORIZED') {
        color = '#b45309';
        bg = '#fffbeb';
      } else if (ps === 'ORDER_CREATED') {
        color = '#0369a1';
        bg = '#f0f9ff';
      } else if (ps === 'REQUIRES_RECONCILIATION') {
        color = '#dc2626';
        bg = '#fef2f2';
      }
      return `<span style="font-family:monospace;font-size:11px;font-weight:600;padding:2px 8px;border-radius:6px;color:${color};background:${bg};border:1px solid ${color}35;">${ps}</span>`;
    },
  },
  {
    text: 'Budget',
    field: 'agreedAmountCents',
    width: 110,
    htmlEncode: false,
    renderer: (renderData: any) => {
      const record = renderData?.record;
      const cents =
        record?.agreedAmountCents ??
        (record?.get ? record.get('agreedAmountCents') : 0) ??
        0;
      if (cents === 0) return `<span style="color:#64748b;font-family:monospace;">—</span>`;
      return `<span style="font-family:monospace;font-weight:700;color:#0F172A;">${formatInrCents(cents)}</span>`;
    },
  },
  {
    text: 'Variance',
    field: 'baselineVarianceDays',
    width: 80,
    htmlEncode: false,
    renderer: (renderData: any) => {
      const record = renderData?.record;
      const v =
        record?.baselineVarianceDays ??
        (record?.get ? record.get('baselineVarianceDays') : 0) ??
        0;
      if (v > 0) {
        return `<span style="color:#dc2626;font-weight:700;font-family:monospace;">+${v}d</span>`;
      }
      return `<span style="color:#334155;font-family:monospace;">0d</span>`;
    },
  },
];

/**
 * Genuine Bryntum Gantt React component wrapper.
 * Connects the real backend schedule response to Bryntum Gantt with dual baselines,
 * Finish-to-Start dependency arrows, critical path detection, and health indicators.
 */
export const BryntumGanttViewer: React.FC<BryntumGanttViewerProps> = ({
  schedule,
  tasks,
  dependencies,
  isLoading = false,
  error = null,
  onRetry,
  readOnly = true,
  height = '500px',
  onSelectMilestone,
}) => {
  const ganttRef = useRef<any>(null);

  const activeTasks = useMemo(() => {
    const rawList =
      tasks && tasks.length > 0
        ? tasks
        : schedule?.tasks && schedule.tasks.length > 0
          ? schedule.tasks
          : DEFAULT_BRYNTUM_TASKS;

    const mapTask = (t: ContractScheduleTask): any => {
      const startDate = normalizeDateStr(t.startDate);
      const endDate = normalizeDateStr(t.endDate);
      const baselineStart = normalizeDateStr(t.baselineStartDate ?? t.startDate);
      const baselineEnd = normalizeDateStr(t.baselineEndDate ?? t.endDate);

      const baselines =
        t.baselines && t.baselines.length > 0
          ? t.baselines.map((b) => ({
              startDate: normalizeDateStr(b.startDate),
              endDate: normalizeDateStr(b.endDate),
              name: b.label ?? 'Contract Baseline',
            }))
          : [
              {
                startDate: baselineStart,
                endDate: baselineEnd,
                name: 'Contract Baseline',
              },
            ];

      return {
        id: t.id ?? t.milestoneId,
        milestoneId: t.milestoneId ?? t.id,
        name: t.name,
        startDate,
        endDate,
        duration: Math.max(1, t.duration ?? 1),
        durationUnit: 'day',
        percentDone: Math.min(100, Math.max(0, t.percentDone ?? 0)),
        baselines,
        status: t.status,
        paymentStatus: t.paymentStatus ?? 'NOT_READY',
        scheduleHealth: t.scheduleHealth ?? 'ON_TRACK',
        agreedAmountCents: t.agreedAmountCents ?? 0,
        baselineVarianceDays: t.baselineVarianceDays ?? 0,
        critical: Boolean(t.critical),
        cls: `health-${(t.scheduleHealth ?? 'on_track').toLowerCase()}`,
        leaf: Boolean(t.leaf ?? (!t.children || t.children.length === 0)),
        expanded: Boolean(t.expanded ?? (t.children && t.children.length > 0)),
        children: t.children && t.children.length > 0 ? t.children.map(mapTask) : undefined,
      };
    };

    return rawList.map(mapTask);
  }, [schedule, tasks]);

  const activeDependencies = useMemo(() => {
    const rawDeps =
      dependencies && dependencies.length > 0
        ? dependencies
        : schedule?.dependencies && schedule.dependencies.length > 0
          ? schedule.dependencies
          : DEFAULT_BRYNTUM_DEPENDENCIES;

    return rawDeps.map((d) => ({
      id: d.id,
      fromEvent: d.fromEvent ?? d.fromTask,
      toEvent: d.toEvent ?? d.toTask,
      type: d.type ?? 2, // 2 = Finish-to-Start (FS)
      lag: d.lag ?? 0,
      lagUnit: 'day',
    }));
  }, [schedule, dependencies]);

  // Zoom controls using Bryntum Gantt API
  const handleZoomIn = useCallback(() => {
    ganttRef.current?.instance?.zoomIn?.();
  }, []);

  const handleZoomOut = useCallback(() => {
    ganttRef.current?.instance?.zoomOut?.();
  }, []);

  const handleZoomToFit = useCallback(() => {
    ganttRef.current?.instance?.zoomToFit?.();
  }, []);

  const handleExpandAll = useCallback(() => {
    ganttRef.current?.instance?.expandAll?.();
  }, []);

  const handleCollapseAll = useCallback(() => {
    ganttRef.current?.instance?.collapseAll?.();
  }, []);

  if (isLoading) {
    return (
      <div
        className="rounded-lg border border-slate-800 bg-slate-950 p-8 flex flex-col items-center justify-center text-center space-y-3"
        style={{ height }}
      >
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-semibold text-slate-200">
          Loading Contract Delivery Schedule...
        </div>
        <div className="text-xs text-slate-500 font-mono">
          Synchronizing Bryntum ProjectModel with SQLite milestone baselines and dependencies.
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-lg border border-rose-900/60 bg-rose-950/30 p-6 flex flex-col items-center justify-center text-center space-y-3"
        style={{ height }}
      >
        <div className="text-rose-400 font-bold text-sm">Failed to Load Schedule Data</div>
        <div className="text-xs text-rose-300 font-mono max-w-lg">{error}</div>
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors"
          >
            Retry Schedule Synchronization
          </button>
        )}
      </div>
    );
  }

  if (activeTasks.length === 0) {
    return (
      <div
        className="rounded-lg border border-slate-800 bg-slate-950 p-8 flex flex-col items-center justify-center text-center space-y-2"
        style={{ height }}
      >
        <div className="text-sm font-semibold text-slate-300">No Milestones or Schedule Found</div>
        <div className="text-xs text-slate-500">
          This contract has no active milestones. Create milestones to visualize the Gantt delivery timeline.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Gantt Viewport Toolbar (Light surface #F8FAFC, dark #0F172A text) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs text-[#475569]">
          <span className="font-mono text-xs text-[#0F172A] font-medium">Timeline Controls:</span>
          <button
            type="button"
            onClick={handleZoomIn}
            className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono transition cursor-pointer"
            title="Zoom In Timeline"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono transition cursor-pointer"
            title="Zoom Out Timeline"
          >
            Zoom -
          </button>
          <button
            type="button"
            onClick={handleZoomToFit}
            className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono transition cursor-pointer"
            title="Fit Entire Timeline to Width"
          >
            Fit Timeline
          </button>
          <span className="text-[#CBD5E1]">|</span>
          <button
            type="button"
            onClick={handleExpandAll}
            className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono transition cursor-pointer"
            title="Expand All Milestone Execution Tasks"
          >
            Expand Tasks
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono transition cursor-pointer"
            title="Collapse Execution Tasks to Milestone Level"
          >
            Collapse
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-[#334155]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669] inline-block" /> Completed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> At Risk
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Overdue
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" /> Blocked
          </span>
        </div>
      </div>

      {/* Main Bryntum Gantt Root */}
      <div
        className="bryntum-gantt-root rounded-xl border border-[#E2E8F0] overflow-hidden bg-white"
        style={{ height, width: '100%' }}
      >
        <BryntumGantt
          ref={ganttRef}
          tasks={activeTasks}
          dependencies={activeDependencies}
          columns={GANTT_COLUMNS}
          viewPreset="weekAndDayLetter"
          barMargin={6}
          rowHeight={42}
          readOnly={readOnly}
          baselinesFeature={{ disabled: false }}
          dependenciesFeature={{ disabled: false }}
          criticalPathsFeature={{ disabled: false }}
          taskTooltipFeature={{ disabled: false }}
        />
      </div>
    </div>
  );
};

export default BryntumGanttViewer;

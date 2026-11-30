import React from 'react';
import type { ICellRendererParams } from 'ag-grid-community';

export function StatusBadgeRenderer(params: ICellRendererParams) {
  const value = String(params.value ?? '');
  if (!value) return <span className="text-[#64748B]">—</span>;

  let badgeColor = 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]';
  if (value === 'APPROVED' || value === 'COMPLETED' || value === 'SETTLED') {
    badgeColor = 'bg-emerald-50 text-[#059669] border-emerald-200';
  } else if (value === 'REJECTED' || value === 'FAILED') {
    badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (value === 'REVISION_REQUESTED' || value === 'NEEDS_CHANGES' || value === 'IN_REVIEW') {
    badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (value === 'ACTIVE') {
    badgeColor = 'bg-emerald-50 text-[#059669] border-emerald-200';
  }

  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-[11px] font-mono border font-semibold ${badgeColor}`}
      title={`Milestone Status: ${value}`}
    >
      {value}
    </span>
  );
}

export function PaymentStatusRenderer(params: ICellRendererParams) {
  const value = String(params.value ?? '');
  const mode = params.data?.paymentExecutionMode;
  if (!value || value === 'NOT_READY') {
    return <span className="text-[#64748B] text-xs font-mono">NOT_READY</span>;
  }

  let badgeColor = 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]';
  if (value === 'CAPTURED' || value === 'SIMULATED_CAPTURED') {
    badgeColor = 'bg-emerald-50 text-[#059669] border-emerald-200';
  } else if (value === 'AUTHORIZED' || value === 'SIMULATED_AUTHORIZED') {
    badgeColor = 'bg-sky-50 text-sky-800 border-sky-200';
  } else if (value === 'ORDER_CREATED' || value === 'SIMULATED_ORDER_CREATED') {
    badgeColor = 'bg-sky-50 text-sky-800 border-sky-200';
  } else if (value.includes('TIMEOUT') || value.includes('RECONCILIATION')) {
    badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (value.includes('FAILED')) {
    badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <div className="flex items-center gap-1.5 py-1">
      <span
        className={`px-2 py-0.5 rounded text-[10px] font-mono border font-semibold ${badgeColor}`}
        title={`Payment Status: ${value}`}
      >
        {value}
      </span>
      {mode && mode !== 'NONE' && (
        <span
          className="text-[9px] font-mono text-[#475569] bg-[#F1F5F9] px-1 py-0.5 rounded border border-[#E2E8F0]"
          title={`Execution Mode: ${mode}`}
        >
          {mode === 'PAYPAL_SANDBOX' || mode === 'RAZORPAY_TEST_MODE' ? 'RZP-TEST' : 'SIM'}
        </span>
      )}
    </div>
  );
}

export function RiskBadgeRenderer(params: ICellRendererParams) {
  const severity = String(params.value ?? 'UNAVAILABLE');

  let badgeClass = 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]';

  switch (severity) {
    case 'CRITICAL':
      badgeClass = 'bg-rose-50 text-rose-700 border-rose-200 font-bold';
      break;
    case 'HIGH':
      badgeClass = 'bg-orange-50 text-orange-800 border-orange-200 font-bold';
      break;
    case 'MEDIUM':
      badgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
      break;
    case 'LOW':
      badgeClass = 'bg-emerald-50 text-[#059669] border-emerald-200';
      break;
    case 'NONE':
      badgeClass = 'bg-emerald-50 text-[#059669] border-emerald-200';
      break;
    default:
      badgeClass = 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono border ${badgeClass}`}
      title={`Risk Severity: ${severity}`}
    >
      <span>{severity}</span>
    </span>
  );
}

export function MonetaryCellRenderer(params: ICellRendererParams) {
  const cents = params.value;
  if (cents === null || cents === undefined) {
    return <span className="text-[#64748B] font-mono">—</span>;
  }
  const formatted = `₹${(Number(cents) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  return <span className="font-mono text-xs font-semibold text-[#0F172A]">{formatted}</span>;
}

export function EvidenceCompletenessRenderer(params: ICellRendererParams) {
  const pct = Number(params.value ?? 0);
  const subId = params.data?.submissionId;

  if (!subId) {
    return <span className="text-[#64748B] text-xs">No submission</span>;
  }

  let barColor = 'bg-[#059669]';
  let textColor = 'text-[#059669]';
  if (pct < 50) {
    barColor = 'bg-rose-500';
    textColor = 'text-rose-700';
  } else if (pct < 100) {
    barColor = 'bg-amber-500';
    textColor = 'text-amber-800';
  }

  return (
    <div className="flex flex-col justify-center h-full w-full py-1">
      <div className="flex justify-between items-center text-[10px] font-mono mb-1">
        <span className={textColor}>{pct.toFixed(0)}%</span>
        <span className="text-[#64748B]">Att #{params.data?.attemptNumber ?? 1}</span>
      </div>
      <div className="w-full bg-[#E2E8F0] rounded-full h-1.5 overflow-hidden">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
      </div>
    </div>
  );
}

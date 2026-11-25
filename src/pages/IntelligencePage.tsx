import React from 'react';
import { MilestoneIntelligenceGrid } from '../components/ag-grid/MilestoneIntelligenceGrid.tsx';
import { AiDecisionInspectorModal } from '../components/dashboard/AiDecisionInspectorModal.tsx';
import type { FinancialLedgerRow, MilestoneReviewDetails } from '../types/domain.ts';

interface IntelligencePageProps {
  ledgerRows: FinancialLedgerRow[];
  token: string;
  selectedMilestoneId: string;
  onSelectMilestone: (id: string) => void;
  onOpenPassport: (id: string) => void;
  onOpenDisputePack: (id: string) => void;
  showAiInspector: boolean;
  setShowAiInspector: (show: boolean) => void;
  reviewDetails: MilestoneReviewDetails | null;
  quickFilterType: string;
  onBackToContracts?: () => void;
  onOpenReviews?: () => void;
}

export function IntelligencePage({
  ledgerRows,
  token,
  selectedMilestoneId,
  onSelectMilestone,
  onOpenPassport,
  onOpenDisputePack,
  showAiInspector,
  setShowAiInspector,
  reviewDetails,
  quickFilterType,
  onBackToContracts,
  onOpenReviews,
}: IntelligencePageProps) {
  return (
    <div className="space-y-6 font-sans">
      {/* Crisp Project-Focused Header (Bold Dark Slate #0F172A on Light Surface) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-[6px] text-xs font-medium bg-[#F1F5F9] text-[#059669] border border-[#E2E8F0] font-mono">
              PROJECT LEDGER
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
              Financial Decision Ledger
            </h1>
          </div>
          <p className="text-xs text-[#475569] mt-1">
            Milestone budgets, AI permitted caps, approvals, and settlement status for your project.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onBackToContracts && (
            <button
              type="button"
              onClick={onBackToContracts}
              className="px-3.5 py-2 rounded-[10px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] transition-colors cursor-pointer"
            >
              &larr; Back to Contracts
            </button>
          )}
          {onOpenReviews && (
            <button
              type="button"
              onClick={onOpenReviews}
              className="px-4 py-2 rounded-[10px] bg-[#059669] hover:bg-[#047857] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Open Escrow &amp; Payouts &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Primary AG Grid Table Component */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <MilestoneIntelligenceGrid
          ledgerRows={ledgerRows}
          token={token}
          selectedMilestoneId={selectedMilestoneId}
          onSelectMilestone={onSelectMilestone}
          onOpenPassport={onOpenPassport}
          onOpenDisputePack={onOpenDisputePack}
          onOpenAiInspector={() => setShowAiInspector(true)}
          quickFilterType={quickFilterType}
        />
      </div>

      {/* AI Decision Inspector Modal */}
      <AiDecisionInspectorModal
        isOpen={showAiInspector}
        onClose={() => setShowAiInspector(false)}
        reviewDetails={reviewDetails}
        onOpenPassport={() => onOpenPassport(selectedMilestoneId)}
        onOpenDisputePack={() => onOpenDisputePack(selectedMilestoneId)}
      />
    </div>
  );
}

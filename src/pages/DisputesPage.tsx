import React from 'react';
import { DisputeEvidencePackViewer } from '../components/DisputeEvidencePackViewer.tsx';
import type { DisputeEvidencePack } from '../types/domain.ts';

interface DisputesPageProps {
  disputePack: DisputeEvidencePack | null;
  token: string;
  selectedContractId: string;
  selectedMilestoneId: string;
  onGenerateDisputePack: (reason?: string) => Promise<void>;
  onVerifyDisputePack: () => Promise<void>;
  onExportDisputePack: () => Promise<void>;
  loading: boolean;
}

export function DisputesPage({
  disputePack,
  token,
  selectedContractId,
  selectedMilestoneId,
  onGenerateDisputePack,
  onVerifyDisputePack,
  onExportDisputePack,
  loading,
}: DisputesPageProps) {
  return (
    <div className="space-y-6 font-sans text-[#0F172A]">
      {/* 1-Line Clean Header (Bold Dark Slate #0F172A on Light Surface) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-[6px] text-xs font-medium bg-[#F1F5F9] text-[#059669] border border-[#E2E8F0] font-mono">
              ARBITRATION SUITE
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
              Dispute Evidence Pack &amp; Arbitration Suite
            </h1>
          </div>
          <p className="text-xs text-[#475569] mt-1">
            Tamper-evident arbitration bundle: GitHub telemetry, Evidence Passport, immutable audit replay, and portable JSON export.
          </p>
        </div>
      </div>

      {/* Primary Dispute Evidence Pack Viewer */}
      <div id="dispute-evidence-pack-section" className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <DisputeEvidencePackViewer
          disputePack={disputePack}
          loading={loading}
          onGeneratePack={onGenerateDisputePack}
          onVerifyPack={async () => {
            await onVerifyDisputePack();
            return null;
          }}
          onExportPack={() => void onExportDisputePack()}
        />
      </div>
    </div>
  );
}

import React from 'react';
import { EvidencePassportViewer } from '../components/EvidencePassportViewer.tsx';
import type {
  EvidencePassport,
  EvidenceProvenanceVerificationRecord,
} from '../types/domain.ts';

interface TrustPageProps {
  passport: EvidencePassport | null;
  provenanceData: {
    latestProvenance: EvidenceProvenanceVerificationRecord | null;
    provenanceHistory: EvidenceProvenanceVerificationRecord[];
  } | null;
  token: string;
  selectedContractId: string;
  selectedMilestoneId: string;
  onRefreshData: () => Promise<void>;
  onVerifyGithubProvenance: () => Promise<void>;
  onValidateRuntime: (url: string, health?: string) => Promise<void>;
  onGeneratePassport: () => Promise<void>;
  onBackToReviews?: () => void;
  loading: boolean;
}

export function TrustPage({
  passport,
  provenanceData,
  onRefreshData,
  onVerifyGithubProvenance,
  onValidateRuntime,
  onBackToReviews,
  loading,
}: TrustPageProps) {
  return (
    <div className="space-y-6 font-sans">
      {/* Crisp Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(11,31,23,0.08)] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-5 h-[1.5px] bg-[#2f7a50] inline-block" />
            <span className="text-[11px] font-mono tracking-wider uppercase text-[#2f7a50] font-semibold">
              SHA-256 Delivery Receipt
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl text-[#0b1f17] tracking-tight font-normal">
            Evidence Passport
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onBackToReviews && (
            <button
              type="button"
              onClick={onBackToReviews}
              className="px-4 py-2 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              &larr; Back to Pipeline
            </button>
          )}
        </div>
      </div>

      {/* Empty State vs Live Populated Evidence Passport */}
      {!passport ? (
        <div className="p-8 rounded-3xl bg-white border border-[rgba(11,31,23,0.08)] text-center space-y-4 shadow-sm">
          <div className="text-3xl">🛡️</div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-base font-bold text-[#0b1f17]">
              Awaiting Milestone Delivery Submission
            </h2>
            <p className="text-xs text-[#3d5248] leading-relaxed">
              No delivery evidence submitted yet for this milestone. Once code is submitted in Stage 1 and verified in Stage 2, your SHA-256 Evidence Passport appears here automatically.
            </p>
          </div>
          {onBackToReviews && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onBackToReviews}
                className="px-6 py-2.5 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-semibold transition shadow-sm cursor-pointer"
              >
                Go to Escrow &amp; Payouts &rarr;
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Live Evidence Passport Viewer */}
          <div id="evidence-passport-section" className="rounded-3xl border border-[rgba(11,31,23,0.08)] bg-white overflow-hidden shadow-[0_4px_20px_-2px_rgba(11,31,23,0.05)]">
            <EvidencePassportViewer
              passport={passport}
              loading={loading}
              onRefresh={() => void onRefreshData()}
              onValidateRuntime={onValidateRuntime}
            />
          </div>

          {/* Crisp GitHub Source Provenance Summary */}
          <div className="p-6 rounded-3xl bg-[#e9efe6] border border-[rgba(47,122,80,0.15)] space-y-4 text-xs shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(47,122,80,0.15)] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#2f7a50] border border-[rgba(47,122,80,0.2)] font-mono">
                  GITHUB SOURCE PROVENANCE
                </span>
                <span className="text-[#0b1f17] font-semibold">Anchored Delivery Evidence</span>
              </div>
              <button
                disabled={loading}
                onClick={() => void onVerifyGithubProvenance()}
                className="px-4 py-2 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] font-medium text-white text-xs transition disabled:opacity-50 shadow-sm cursor-pointer"
              >
                Re-Verify GitHub Repo
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-[11px] font-mono">
              <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] shadow-sm">
                <div className="text-[#6b7f75]">Repository</div>
                <div className="text-[#0b1f17] font-semibold truncate pt-1">
                  {provenanceData?.latestProvenance?.repository.canonicalFullName ??
                    `${passport.sourceIdentity.repoOwner}/${passport.sourceIdentity.repoName}`}
                </div>
                <div className="text-[10px] text-[#2f7a50] pt-0.5 font-sans font-medium">
                  {provenanceData?.latestProvenance?.repository.status ?? passport.sourceIdentity.status}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] shadow-sm">
                <div className="text-[#6b7f75]">Commit SHA</div>
                <div className="text-[#0b1f17] font-semibold truncate pt-1">
                  {passport.sourceIdentity.commitSha.slice(0, 12)}
                </div>
                <div className="text-[10px] text-[#2f7a50] pt-0.5 font-sans font-medium">
                  {passport.sourceIdentity.branch} · VERIFIED
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] shadow-sm">
                <div className="text-[#6b7f75]">Auto-Verified CI</div>
                <div className="text-[#0b1f17] font-semibold truncate pt-1">
                  {passport.ciCd.passedTests}/{passport.ciCd.totalTests} Passed ({passport.ciCd.coveragePct}%)
                </div>
                <div className="text-[10px] text-[#2f7a50] pt-0.5 font-sans font-medium">
                  {passport.ciCd.verificationStatus}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] shadow-sm">
                <div className="text-[#6b7f75]">SHA-256 Digest</div>
                <div className="text-[#0b1f17] font-semibold truncate pt-1">
                  {passport.passportDigestSha256.slice(0, 14)}...
                </div>
                <div className="text-[10px] text-[#2f7a50] pt-0.5 font-sans font-medium">
                  {passport.identity.overallStatus}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

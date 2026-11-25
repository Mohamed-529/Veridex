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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#171717]/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
            <span className="text-xs font-mono text-[#525252]">
              SHA-256 delivery receipt
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl text-[#171717] tracking-tight font-medium">
            Evidence passport
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onBackToReviews && (
            <button
              type="button"
              onClick={onBackToReviews}
              className="px-4 py-2 rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              &larr; Back to Pipeline
            </button>
          )}
        </div>
      </div>

      {/* Empty State vs Live Populated Evidence Passport */}
      {!passport ? (
        <div className="p-8 rounded-2xl bg-white border border-[#171717]/[0.08] text-center space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <div className="w-11 h-11 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-base font-medium text-[#171717]">
              Awaiting milestone delivery submission
            </h2>
            <p className="text-xs text-[#525252] leading-relaxed">
              Once code is submitted in Stage 1 and verified in Stage 2, your SHA-256 Evidence Passport appears here automatically
            </p>
          </div>
          {onBackToReviews && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onBackToReviews}
                className="px-5 py-2.5 rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Go to Escrow &amp; Payouts &rarr;
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Live Evidence Passport Viewer */}
          <div id="evidence-passport-section" className="rounded-2xl border border-[#171717]/[0.08] bg-white overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <EvidencePassportViewer
              passport={passport}
              loading={loading}
              onRefresh={() => void onRefreshData()}
              onValidateRuntime={onValidateRuntime}
            />
          </div>

          {/* Crisp GitHub Source Provenance Summary */}
          <div className="p-6 rounded-2xl bg-white border border-[#171717]/[0.08] space-y-4 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#171717]/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-[6px] bg-[#f4f4f5] text-[#171717] border border-[#171717]/[0.08]">
                  GitHub source provenance
                </span>
                <span className="text-[#525252]">Anchored delivery evidence</span>
              </div>
              <button
                disabled={loading}
                onClick={() => void onVerifyGithubProvenance()}
                className="px-4 py-2 rounded-[10px] bg-[#171717] hover:bg-[#262626] font-medium text-white text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                Re-verify GitHub repo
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

import React from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, User } from '../../types/domain.ts';
import { GlowRingButton } from '../ui/GlowRingButton.tsx';
import { ClientStepPath } from './ClientStepPath.tsx';
import {
  DEFAULT_DEVELOPER_AVATARS,
  getInitials,
} from '../../utils/developerProfiles.ts';
import { getContractPartyNames, getContractSupportWarrantyStatus } from '../../utils/localWorkflowStore.ts';
import { VERIDEX_ESCROW_VAULT_UPI } from '../../utils/escrowVault.ts';

interface ClientWelcomeHomeProps {
  currentUser: User | null;
  contracts: Contract[];
  selectedContractId?: string;
  onOpenCreateProject: () => void;
}

function formatMoney(cents: number): string {
  return `₹${Math.round((cents || 0) / 100).toLocaleString('en-IN')}`;
}

function formatMoneyDecimal(cents: number): string {
  return `₹${((cents || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ClientWelcomeHome({
  currentUser,
  contracts,
  selectedContractId,
  onOpenCreateProject,
}: ClientWelcomeHomeProps) {
  const navigate = useNavigate();
  const _firstName = (currentUser?.name ?? 'Elena Vance').split(' ')[0];

  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null;

  const partyNames = activeContract ? getContractPartyNames(activeContract.id) : null;
  const assignedDevName = partyNames?.developerName || 'Assigned Developer';
  const assignedDevInitials = getInitials(assignedDevName);

  const projectTitle =
    activeContract?.title || 'Core Payment Gateway & OAuth2 Microservice Contract';
  const totalBudget = activeContract?.totalBudgetCents ?? 250000;
  const firstMsAmount =
    activeContract?.milestones?.[0]?.agreedAmountCents ?? totalBudget ?? 250000;
  const permittedAmount = activeContract ? firstMsAmount : 227500;
  const isUnassigned = activeContract?.developerId === 'unassigned_open_bidding';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-4 space-y-6 font-sans">
      {/* 1. SIGNATURE 2-COLUMN PRIVATE-WEALTH CONTRACT & ESCROW SPLIT (Matches image_06a832f0.png) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* LEFT CARD: Core Payment Gateway & OAuth2 Microservice Contract */}
        <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <h1 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019] leading-snug">
                {projectTitle}
              </h1>
              <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#146C4E] text-xs font-semibold shrink-0">
                {activeContract ? (isUnassigned ? 'Awaiting Dev' : 'Active') : 'Active'}
              </span>
            </div>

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
              </li>
              <li className="flex items-center gap-2">
                <span className="text-[#146C4E] font-bold">&bull;</span>
                <button
                  type="button"
                  onClick={() => navigate('/trust')}
                  className="hover:text-[#146C4E] underline-offset-4 hover:underline cursor-pointer font-medium"
                >
                  Contract PDF
                </button>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-[#E6E2D6] flex items-center justify-between gap-3">
            <div className="text-xl sm:text-2xl font-semibold text-[#132019] tabular-nums">
              {formatMoneyDecimal(permittedAmount)}
            </div>

            <div className="flex -space-x-2 overflow-hidden">
              <img
                src={DEFAULT_DEVELOPER_AVATARS['dev_03']}
                alt="Developer"
                referrerPolicy="no-referrer"
                className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
              />
              <img
                src={DEFAULT_DEVELOPER_AVATARS['client_01']}
                alt="Client"
                referrerPolicy="no-referrer"
                className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
              />
            </div>
          </div>
        </div>

        {/* RIGHT CARD: Escrow & Payouts */}
        <div className="p-5 sm:p-6 rounded-2xl veridex-editorial-card flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="font-editorial text-xl sm:text-2xl font-medium text-[#132019]">
              Escrow &amp; Payouts
            </h2>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2 text-[#3D4D44]">
                <span>Escrow Details</span>
                <span className="font-semibold text-[#132019] tabular-nums">
                  {formatMoneyDecimal(firstMsAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E2D6]">
                <span className="text-base sm:text-lg font-semibold text-[#132019] tabular-nums">
                  {formatMoneyDecimal(permittedAmount)}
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

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(activeContract ? '/reviews' : '/marketplace')}
              className="flex-1 py-3 px-4 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-semibold text-center shadow-xs transition-colors cursor-pointer"
            >
              {activeContract
                ? `Freeze ${formatMoneyDecimal(firstMsAmount)} into Veridex Vault`
                : 'Freeze ₹2,500.00 into Veridex Vault'}
            </button>
            <GlowRingButton
              type="button"
              variant="emerald"
              onClick={onOpenCreateProject}
            >
              <span>+ Start a New Project</span>
            </GlowRingButton>
          </div>
        </div>
      </section>

      {/* 2. ACTIVE PROJECT TRACKER OR CLEAN EMPTY STATE (ZERO FAKE SAMPLE DATA FOR NEW CLIENTS) */}
      {!activeContract ? (
        <section className="rounded-2xl bg-white border border-[#171717]/[0.08] p-8 sm:p-10 text-center space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <div className="w-12 h-12 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-xl font-medium text-[#171717]">No active projects yet</h2>
            <p className="text-sm text-[#525252] leading-relaxed">
              Explore developer portfolios in full screen to review past engineering work, or scope your first milestone-governed contract.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-[10px] bg-[#171717] hover:bg-[#262626] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Browse Developers &amp; Portfolios &rarr;
            </button>
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-[10px] bg-[#f4f4f5] hover:bg-[#e4e4e7] border border-[#171717]/[0.08] text-[#171717] text-sm font-medium transition-colors cursor-pointer"
            >
              + Create First Project
            </button>
          </div>
        </section>
      ) : (
      <section className="rounded-3xl bg-white border border-[#0b1f17]/10 shadow-[0_14px_40px_-14px_rgba(11,31,23,0.10)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT VISUAL STAGE: Zero-Text Pure Visual Trust Flow Graphic */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#061811] via-[#0d2b1f] to-[#174632] text-white p-6 sm:p-8 flex items-center justify-center relative overflow-hidden min-h-[290px]">
            {/* Ambient radial glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-60"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(200, 245, 66, 0.16) 0%, rgba(16, 185, 129, 0.08) 45%, transparent 72%)',
              }}
            />

            <svg
              viewBox="0 0 380 260"
              className="w-full max-w-[340px] h-auto relative z-10 drop-shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
              role="img"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="veridexBeamGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#c8f542" stopOpacity="1" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.95" />
                </linearGradient>
                <radialGradient id="shieldCoreGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#c8f542" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.9" />
                </radialGradient>
              </defs>

              {/* Outer orbiting dashed ring */}
              <circle
                cx="190"
                cy="130"
                r="82"
                fill="none"
                stroke="#34d399"
                strokeOpacity="0.22"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              >
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 190 130"
                  to="360 190 130"
                  dur="24s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Counter-rotating inner orbital ring */}
              <circle
                cx="190"
                cy="130"
                r="60"
                fill="none"
                stroke="#c8f542"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="10 8"
              >
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="360 190 130"
                  to="0 190 130"
                  dur="16s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Flowing pulse beams connecting Code -> AI Shield -> Escrow Vault */}
              <line
                x1="74"
                y1="130"
                x2="152"
                y2="130"
                stroke="url(#veridexBeamGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="8 8"
              >
                <animate attributeName="stroke-dashoffset" from="32" to="0" dur="1.4s" repeatCount="indefinite" />
              </line>

              <line
                x1="228"
                y1="130"
                x2="306"
                y2="130"
                stroke="url(#veridexBeamGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="8 8"
              >
                <animate attributeName="stroke-dashoffset" from="32" to="0" dur="1.4s" repeatCount="indefinite" />
              </line>

              {/* Node 1: Code / Git Node (Left) */}
              <g className="transition-transform duration-300 hover:scale-105" style={{ transformOrigin: '54px 130px' }}>
                <circle cx="54" cy="130" r="28" fill="#0f291e" stroke="#60a5fa" strokeWidth="2" />
                <circle cx="54" cy="130" r="34" fill="none" stroke="#60a5fa" strokeOpacity="0.25" strokeWidth="1.5">
                  <animate attributeName="r" values="28;38;28" dur="2.8s" repeatCount="indefinite" />
                  <animate attributeName="stroke-opacity" values="0.35;0;0.35" dur="2.8s" repeatCount="indefinite" />
                </circle>
                {/* Code brackets icon */}
                <path
                  d="M47 122 L39 130 L47 138 M61 122 L69 130 L61 138 M57 120 L51 140"
                  fill="none"
                  stroke="#93c5fd"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Node 2: Central Tri-Agent AI Shield (Center) */}
              <g className="transition-transform duration-300 hover:scale-105" style={{ transformOrigin: '190px 130px' }}>
                <circle cx="190" cy="130" r="40" fill="#0d3223" stroke="#c8f542" strokeWidth="2.5" />
                {/* 3 orbital agent indicator dots around shield */}
                <circle cx="190" cy="88" r="4.5" fill="#60a5fa" />
                <circle cx="152" cy="150" r="4.5" fill="#f59e0b" />
                <circle cx="228" cy="150" r="4.5" fill="#34d399" />
                {/* Shield outline */}
                <path
                  d="M190 107 L209 115 V130 C209 142 200 151 190 155 C180 151 171 142 171 130 V115 Z"
                  fill="url(#shieldCoreGrad)"
                  fillOpacity="0.18"
                  stroke="#c8f542"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Checkmark inside shield */}
                <path
                  d="M181 130 L187.5 136.5 L200 123"
                  fill="none"
                  stroke="#c8f542"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Node 3: Vault / Settlement Lock & Coin Node (Right) */}
              <g className="transition-transform duration-300 hover:scale-105" style={{ transformOrigin: '326px 130px' }}>
                <circle cx="326" cy="130" r="28" fill="#0f291e" stroke="#10b981" strokeWidth="2" />
                <circle cx="326" cy="130" r="34" fill="none" stroke="#10b981" strokeOpacity="0.28" strokeWidth="1.5">
                  <animate attributeName="r" values="28;38;28" dur="2.8s" begin="1.4s" repeatCount="indefinite" />
                  <animate attributeName="stroke-opacity" values="0.35;0;0.35" dur="2.8s" begin="1.4s" repeatCount="indefinite" />
                </circle>
                {/* Vault Padlock Icon */}
                <rect
                  x="315"
                  y="128"
                  width="22"
                  height="16"
                  rx="4"
                  fill="#10b981"
                  fillOpacity="0.22"
                  stroke="#34d399"
                  strokeWidth="2.2"
                />
                <path
                  d="M320 128 V122 C320 118.5 332 118.5 332 122 V128"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="326" cy="136" r="2.2" fill="#c8f542" />
              </g>
            </svg>
          </div>

          {/* RIGHT STATUS TRACKER: Everyday Order-Style Progress */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#2f7a50]">Your Active Project</div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0b1f17] mt-0.5">
                    {projectTitle}
                  </h2>
                </div>
                <div className="px-3.5 py-2 rounded-2xl bg-[#e9efe6] border border-[#2f7a50]/20 text-right">
                  <div className="text-[10px] font-semibold text-[#3d5248] uppercase">
                    Safely Held
                  </div>
                  <div className="text-lg font-bold text-[#0b1f17]">
                    {formatMoney(totalBudget)}
                  </div>
                </div>
              </div>

              {/* Developer Assigned Pill */}
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2]">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {isUnassigned ? '?' : assignedDevInitials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[#0b1f17]">
                    {isUnassigned ? 'Unassigned · Pending Developer Selection' : assignedDevName}
                  </div>
                  <div className="text-xs text-[#59636e]">
                    {isUnassigned
                      ? 'Assign a developer from Developer Directory to begin'
                      : 'Your assigned developer • Working on Step 1'}
                  </div>
                </div>
                {isUnassigned ? (
                  <button
                    type="button"
                    onClick={() => navigate('/marketplace')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition shrink-0 cursor-pointer"
                  >
                    Assign Developer &rarr;
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#d0d7de] text-[11px] font-semibold text-[#1f883d] shrink-0">
                    Active
                  </span>
                )}
              </div>

              {/* 4 Plain-English Animated Step Path */}
              <ClientStepPath />

              {/* Source Code Lock & 45-Day Post-Payout Support Countdown */}
              {activeContract && (() => {
                const warranty = getContractSupportWarrantyStatus(
                  activeContract.id,
                  activeContract.milestones
                );
                return (
                  <div className="p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2.5 bg-[#f6f8fa] border-[#d0d7de]">
                    {warranty.isSettled ? (
                      <>
                        <span className="font-bold text-[#116329] flex items-center gap-1.5">
                          <span>🛡️</span>
                          <span>
                            45-Day Support &amp; Warranty Active ({warranty.daysRemaining} days remaining)
                          </span>
                        </span>
                        {warranty.unlockedRepoUrl && (
                          <a
                            href={warranty.unlockedRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1 rounded-full bg-[#059669] text-white font-mono text-[11px] font-bold hover:bg-[#047857] transition"
                          >
                            🔓 Open Unlocked GitHub Repo ↗
                          </a>
                        )}
                      </>
                    ) : (
                      <span className="font-semibold text-[#59636e] flex items-center gap-1.5">
                        <span>🔒</span>
                        <span>
                          GitHub Source Code Locked until payment reaches SETTLED (+ 45-Day Post-Payout Support)
                        </span>
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Bottom Action Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#eaeef2]">
              <button
                type="button"
                onClick={() => navigate('/reviews')}
                className="flex-1 px-5 py-3.5 min-h-[48px] rounded-xl bg-[#0b1f17] hover:bg-[#1a382c] text-white text-sm font-semibold transition cursor-pointer"
              >
                See Progress &amp; Approve Payment &rarr;
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-5 py-3.5 min-h-[48px] rounded-xl bg-white hover:bg-[#f6f8fa] border border-[#d0d7de] text-[#0b1f17] text-sm font-semibold transition cursor-pointer"
              >
                All My Projects
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 3. UNSLOP 3-STEP FIDUCIARY PROTOCOL (Crisp line icons, neutral surfaces, zero emoji blobs) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium text-[#171717]">
            How milestone escrow protects your budget
          </h2>
          <span className="text-xs font-mono text-[#737373] hidden sm:inline">3-stage verification protocol</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {/* Step Card 1 */}
          <div className="rounded-2xl bg-white border border-[#171717]/[0.08] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-[8px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] flex items-center justify-center">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <span className="text-xs font-mono text-[#737373]">01</span>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#171717]">Funds held in non-custodial escrow</h3>
              <p className="text-xs text-[#525252] leading-relaxed">
                Your milestone budget is locked in a 29-day authorization hold before engineering starts.
              </p>
            </div>
          </div>

          {/* Step Card 2 */}
          <div className="rounded-2xl bg-white border border-[#171717]/[0.08] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-[8px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] flex items-center justify-center">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
                </svg>
              </div>
              <span className="text-xs font-mono text-[#737373]">02</span>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#171717]">Automated code &amp; diff verification</h3>
              <p className="text-xs text-[#525252] leading-relaxed">
                Submitted GitHub commits, pull requests, and CI tests are audited against your acceptance criteria.
              </p>
            </div>
          </div>

          {/* Step Card 3 */}
          <div className="rounded-2xl bg-white border border-[#171717]/[0.08] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-[8px] bg-[#16a34a]/10 border border-[#16a34a]/20 text-[#16a34a] flex items-center justify-center">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="text-xs font-mono text-[#16a34a]">03</span>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#171717]">Sign off to unlock source &amp; pay</h3>
              <p className="text-xs text-[#525252] leading-relaxed">
                Approve the verified deliverable to capture payment, unlock the repository, and start 45-day support.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

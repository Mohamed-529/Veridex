import React, { useState } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, User } from '../../types/domain.ts';

interface DeveloperWelcomeHomeProps {
  currentUser: User | null;
  contracts: Contract[];
  selectedContractId?: string;
  onSelectContract?: (contractId: string) => void;
}

const ACCEPTED_KEY = 'veridex_dev_accepted_contracts_v1';

function readAcceptedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(ACCEPTED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function saveAcceptedId(contractId: string): void {
  try {
    const current = readAcceptedIds();
    if (!current.includes(contractId)) {
      window.localStorage.setItem(ACCEPTED_KEY, JSON.stringify([...current, contractId]));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function formatMoney(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);
}

export function DeveloperWelcomeHome({
  currentUser,
  contracts,
  selectedContractId,
  onSelectContract,
}: DeveloperWelcomeHomeProps) {
  const navigate = useNavigate();
  const firstName = (currentUser?.name ?? 'Marcus Chen').split(' ')[0];

  const assignedContracts = contracts.length > 0 ? contracts : [];
  const activeContract =
    assignedContracts.find((c) => c.id === selectedContractId) ?? assignedContracts[0] ?? null;

  const contractId = activeContract?.id ?? 'contract_seed_01';
  const contractTitle = activeContract?.title ?? 'Tea Shop Web Application & Payments';
  const contractBudget = activeContract?.totalBudgetCents ?? 550000;
  const contractMilestones = activeContract?.milestones ?? [];
  const nextMilestone = contractMilestones[0];

  const [acceptedIds, setAcceptedIds] = useState<string[]>(() => readAcceptedIds());
  const [showMilestones, setShowMilestones] = useState(false);
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const isAccepted = acceptedIds.includes(contractId);

  const handleAcceptProject = () => {
    saveAcceptedId(contractId);
    setAcceptedIds((prev) => (prev.includes(contractId) ? prev : [...prev, contractId]));
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSentMessage(messageText.trim());
    setMessageText('');
    setShowMessageBox(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8 font-sans">
      {/* 1. DEVELOPER GREETING HERO */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0d1117] text-white p-6 sm:p-8 shadow-xl border border-[#30363d]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full blur-3xl opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(63,185,80,0.7) 0%, rgba(137,87,229,0.35) 60%, transparent 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#238636]/20 border border-[#3fb950]/40 text-[#3fb950] text-xs font-mono font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#3fb950] animate-pulse" />
              <span>
                {isAccepted
                  ? 'Active Project In Progress'
                  : `${Math.max(1, assignedContracts.length)} New Project Request`}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Welcome back, {firstName} 👋
            </h1>
            <p className="text-sm text-[#9ea7b3] max-w-xl leading-relaxed">
              {isAccepted
                ? 'You accepted this client request. Build the milestone, push to GitHub, and get paid automatically once approved.'
                : 'A client has selected you for a funded software project. Review the offer below and accept to start building.'}
            </p>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 shrink-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#8b949e]">
              Protected Budget
            </span>
            <span className="text-2xl sm:text-3xl font-bold text-[#3fb950] font-mono">
              {formatMoney(contractBudget)}
            </span>
          </div>
        </div>
      </section>

      {/* Optional Project Switcher if multiple client requests exist */}
      {assignedContracts.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs font-semibold text-[#3d5248] shrink-0">Requests:</span>
          {assignedContracts.map((c) => {
            const active = c.id === contractId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectContract?.(c.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#0d1117] text-white shadow-sm'
                    : 'bg-white text-[#3d5248] border border-[#d0d7de] hover:bg-[#e9efe6]'
                }`}
              >
                {c.title}
              </button>
            );
          })}
        </div>
      )}

      {/* 2. INTERACTIVE CLIENT PROJECT REQUEST CARD */}
      <section className="rounded-3xl bg-white border border-[#d0d7de] shadow-[0_12px_36px_-12px_rgba(11,31,23,0.10)] overflow-hidden">
        {/* Top Client Banner */}
        <div className="px-5 sm:px-7 py-4 bg-[#f6f8fa] border-b border-[#eaeef2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shadow-sm shrink-0">
              EV
            </div>
            <div>
              <div className="text-xs font-medium text-[#2f7a50]">
                Incoming Project Request from Client
              </div>
              <div className="text-sm sm:text-base font-semibold text-[#0b1f17]">
                Elena Vance &middot; <span className="text-[#59636e] font-normal">Verified Client</span>
              </div>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              isAccepted
                ? 'bg-[#dafbe1] text-[#116329] border border-[#4ac26b]/40'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {isAccepted ? '✓ Accepted by You' : '⏳ Waiting for Your Reply'}
          </span>
        </div>

        {/* Project Details Body */}
        <div className="p-5 sm:p-7 space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0b1f17] tracking-tight">
              {contractTitle}
            </h2>
            <p className="text-sm text-[#3d5248] leading-relaxed">
              {activeContract?.description ||
                'Build and deliver the requested application features, submit your GitHub repository for automated verification, and receive guaranteed PayPal release.'}
            </p>
          </div>

          {/* 3 Clean Summary Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2]">
              <div className="text-[11px] font-mono uppercase text-[#59636e]">Total Payout</div>
              <div className="text-xl font-bold text-[#0b1f17] mt-1">
                {formatMoney(contractBudget)}
              </div>
              <div className="text-[11px] text-[#2f7a50] mt-0.5">Backed by PayPal Hold</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2]">
              <div className="text-[11px] font-mono uppercase text-[#59636e]">Milestones</div>
              <div className="text-xl font-bold text-[#0b1f17] mt-1">
                {Math.max(1, contractMilestones.length)} Milestones
              </div>
              <div className="text-[11px] text-[#59636e] mt-0.5">
                Next: {nextMilestone ? formatMoney(nextMilestone.agreedAmountCents) : '$2,500'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2]">
              <div className="text-[11px] font-mono uppercase text-[#59636e]">Delivery Method</div>
              <div className="text-xl font-bold text-[#0b1f17] mt-1">GitHub Repo</div>
              <div className="text-[11px] text-[#59636e] mt-0.5">Push code &amp; submit link</div>
            </div>
          </div>

          {/* Interactive Confirmation / Action Row */}
          {!isAccepted ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleAcceptProject}
                className="flex-1 sm:flex-none px-6 py-3.5 min-h-[48px] rounded-xl bg-[#1f883d] hover:bg-[#1a7f37] text-white text-sm font-semibold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>✓</span>
                <span>Accept Project &amp; Start Building</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMilestones((prev) => !prev)}
                className="px-5 py-3.5 min-h-[48px] rounded-xl bg-[#f6f8fa] hover:bg-[#eaeef2] border border-[#d0d7de] text-[#0b1f17] text-sm font-semibold transition cursor-pointer"
              >
                {showMilestones ? 'Hide Milestones' : 'Preview Milestones'}
              </button>

              <button
                type="button"
                onClick={() => setShowMessageBox((prev) => !prev)}
                className="px-5 py-3.5 min-h-[48px] rounded-xl bg-white hover:bg-[#f6f8fa] border border-[#d0d7de] text-[#3d5248] text-sm font-medium transition cursor-pointer"
              >
                💬 Ask Client
              </button>
            </div>
          ) : (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#dafbe1]/60 border border-[#4ac26b]/50 space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-full bg-[#1f883d] text-white flex items-center justify-center text-sm font-bold shrink-0">
                  ✓
                </span>
                <div>
                  <div className="text-sm font-bold text-[#116329]">
                    Project accepted! You&apos;re ready to build and submit.
                  </div>
                  <p className="text-xs text-[#1c4b31] mt-0.5">
                    Open your Developer Workspace to review requirements or jump straight to Submit Delivery with your GitHub link.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/marketplace')}
                  className="flex-1 px-5 py-3 min-h-[44px] rounded-xl bg-[#0d1117] hover:bg-[#1f2937] text-white text-sm font-semibold transition cursor-pointer"
                >
                  Open Developer Workspace &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/reviews')}
                  className="flex-1 px-5 py-3 min-h-[44px] rounded-xl bg-[#1f883d] hover:bg-[#1a7f37] text-white text-sm font-semibold transition cursor-pointer"
                >
                  🚀 Submit Delivery &amp; Get Paid
                </button>
              </div>
            </div>
          )}

          {/* Sent Message Confirmation */}
          {sentMessage && (
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center justify-between gap-2">
              <span>
                <strong>Message sent to Elena Vance:</strong> &ldquo;{sentMessage}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => setSentMessage(null)}
                className="text-blue-700 font-semibold hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Inline Quick-Message Drawer */}
          {showMessageBox && (
            <form
              onSubmit={handleSendMessage}
              className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#d0d7de] space-y-3"
            >
              <label className="block text-xs font-semibold text-[#0b1f17]">
                Send a quick question to Elena Vance before accepting:
              </label>
              <textarea
                rows={2}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Hi Elena, I reviewed the requirements and can start today. Quick question about Milestone 1..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] bg-white text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMessageBox(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[#59636e] hover:bg-[#eaeef2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#0d1117] text-white text-xs font-semibold hover:bg-[#1f2937] cursor-pointer"
                >
                  Send Message
                </button>
              </div>
            </form>
          )}

          {/* Expandable Milestone Breakdown */}
          {showMilestones && (
            <div className="space-y-2.5 pt-2 border-t border-[#eaeef2]">
              <div className="text-xs font-mono uppercase tracking-wider text-[#59636e]">
                Milestone Payout Breakdown
              </div>
              {contractMilestones.length > 0 ? (
                contractMilestones.map((m, idx) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-[#f6f8fa] border border-[#eaeef2] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0b1f17] truncate">
                        {idx + 1}. {m.title}
                      </div>
                      <div className="text-[11px] text-[#59636e] truncate">{m.description}</div>
                    </div>
                    <span className="text-sm font-bold font-mono text-[#1f883d] shrink-0">
                      {formatMoney(m.agreedAmountCents)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-3.5 rounded-xl bg-[#f6f8fa] border border-[#eaeef2] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#0b1f17]">
                    Milestone 1 · Core Application Delivery
                  </span>
                  <span className="text-sm font-bold font-mono text-[#1f883d]">$2,500</span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. SIMPLE 3-STEP DEVELOPER EARNING FLOW */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            step: '01',
            icon: '🤝',
            title: 'Accept the Request',
            desc: 'Confirm the client scope and budget locked in PayPal.',
          },
          {
            step: '02',
            icon: '💻',
            title: 'Push Real GitHub Code',
            desc: 'Submit your repository link for automated AI verification.',
          },
          {
            step: '03',
            icon: '💸',
            title: 'Receive PayPal Payout',
            desc: 'Once the client approves, funds release straight to you.',
          },
        ].map((item) => (
          <div
            key={item.step}
            className="p-5 rounded-2xl bg-white border border-[#eaeef2] shadow-xs space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">{item.icon}</span>
              <span className="text-[11px] font-mono font-bold text-[#8b949e]">STEP {item.step}</span>
            </div>
            <h3 className="text-sm font-bold text-[#0b1f17]">{item.title}</h3>
            <p className="text-xs text-[#59636e] leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

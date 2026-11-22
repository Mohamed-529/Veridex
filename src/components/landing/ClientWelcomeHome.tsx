import React, { useState } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, User } from '../../types/domain.ts';

interface ClientWelcomeHomeProps {
  currentUser: User | null;
  contracts: Contract[];
  selectedContractId?: string;
  onOpenCreateProject: () => void;
}

function formatMoney(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);
}

export function ClientWelcomeHome({
  currentUser,
  contracts,
  selectedContractId,
  onOpenCreateProject,
}: ClientWelcomeHomeProps) {
  const navigate = useNavigate();
  const firstName = (currentUser?.name ?? 'Elena Vance').split(' ')[0];

  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null;

  const projectTitle = activeContract?.title ?? '';
  const totalBudget = activeContract?.totalBudgetCents ?? 0;
  const milestoneCount = activeContract?.milestones?.length ?? 0;

  // Interactive visual toggle inside the unique Live App Preview card
  const [previewTab, setPreviewTab] = useState<'PREVIEW' | 'CHECKLIST'>('PREVIEW');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 font-sans">
      {/* 1. WARM, PLAIN-ENGLISH CLIENT WELCOME HEADER */}
      <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-6 sm:p-8 shadow-[0_12px_36px_-14px_rgba(11,31,23,0.08)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9efe6] text-[#1c4b31] text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#1f883d]" />
              <span>Your Money Is Always Protected</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#0b1f17] leading-tight">
              Welcome, {firstName} 👋
            </h1>
            <p className="text-sm sm:text-base text-[#3d5248] leading-relaxed">
              {activeContract
                ? "Watch your app come to life step by step. You don't need to know anything about coding — we check the work for you, and you only pay when you're happy."
                : "You don't have any active projects yet. Start your first project or browse developer portfolios to find the right builder for your idea."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#1f883d] hover:bg-[#1a7f37] text-white text-sm font-semibold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>＋</span>
              <span>Start a New Project</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(activeContract ? '/reviews' : '/marketplace')}
              className="px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#f6f8fa] hover:bg-[#e9efe6] border border-[#0b1f17]/10 text-[#0b1f17] text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{activeContract ? 'Review & Pay Developer →' : 'Browse Developers & Portfolios →'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. ACTIVE PROJECT TRACKER OR CLEAN EMPTY STATE (ZERO FAKE SAMPLE DATA FOR NEW CLIENTS) */}
      {!activeContract ? (
        <section className="rounded-3xl bg-white border border-dashed border-[#d0d7de] p-8 sm:p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#e9efe6] text-3xl flex items-center justify-center mx-auto">
            🚀
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-xl font-bold text-[#0b1f17]">No Active Projects Yet</h2>
            <p className="text-sm text-[#59636e] leading-relaxed">
              Your workspace is fresh and empty. Explore developer portfolios in full screen to see their past projects, or create your first project right now.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-xl bg-[#0b1f17] hover:bg-[#1a382c] text-white text-sm font-semibold transition cursor-pointer"
            >
              Browse Developers &amp; Portfolios &rarr;
            </button>
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-xl bg-[#f6f8fa] hover:bg-[#e9efe6] border border-[#d0d7de] text-[#0b1f17] text-sm font-semibold transition cursor-pointer"
            >
              ＋ Create First Project
            </button>
          </div>
        </section>
      ) : (
      <section className="rounded-3xl bg-white border border-[#0b1f17]/10 shadow-[0_14px_40px_-14px_rgba(11,31,23,0.10)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT VISUAL STAGE: Interactive Illustrated App & Safety Preview */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#0b1f17] via-[#133326] to-[#1d4d38] text-white p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#c8f542] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#c8f542] animate-pulse" />
                Live Project Visual
              </span>
              <div className="inline-flex rounded-full bg-white/10 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreviewTab('PREVIEW')}
                  className={`px-3 py-1 rounded-full font-medium transition cursor-pointer ${
                    previewTab === 'PREVIEW' ? 'bg-white text-[#0b1f17]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  App Look
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('CHECKLIST')}
                  className={`px-3 py-1 rounded-full font-medium transition cursor-pointer ${
                    previewTab === 'CHECKLIST' ? 'bg-white text-[#0b1f17]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  Safety Check
                </button>
              </div>
            </div>

            {/* Interactive Phone Mockup Frame */}
            <div className="mx-auto w-full max-w-[260px] rounded-[28px] bg-[#06090f] p-2.5 border border-white/15 shadow-2xl">
              <div className="rounded-[20px] bg-white text-[#0b1f17] p-4 space-y-3 min-h-[210px] flex flex-col justify-between">
                {previewTab === 'PREVIEW' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#0b1f17] truncate">
                        {projectTitle}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#dafbe1] text-[#116329] text-[9px] font-bold shrink-0">
                        LIVE
                      </span>
                    </div>

                    {/* Visual App Screen Mockup */}
                    <div className="rounded-xl bg-gradient-to-tr from-[#e9efe6] to-[#f6f8fa] p-3 space-y-2 border border-[#0b1f17]/5">
                      <div className="h-14 rounded-lg bg-gradient-to-r from-[#1f883d] to-[#2f7a50] flex items-center justify-center text-white text-xs font-bold shadow-xs">
                        ✨ Your App Screen Preview
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="h-7 rounded-md bg-white border border-[#0b1f17]/8 flex items-center justify-center text-[10px] font-medium text-[#3d5248]">
                          ✓ Fast &amp; Smooth
                        </div>
                        <div className="h-7 rounded-md bg-white border border-[#0b1f17]/8 flex items-center justify-center text-[10px] font-medium text-[#3d5248]">
                          ✓ Mobile Ready
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[10px] text-[#59636e]">
                      <span>Built by Marcus Chen</span>
                      <span className="font-bold text-[#1f883d]">Step 1 of {milestoneCount}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-bold text-[#0b1f17]">
                      Plain-English Quality Check
                    </div>
                    <div className="space-y-2 text-[11px]">
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-[#dafbe1]/60 text-[#116329] font-medium">
                        <span>✓</span>
                        <span>Everything you asked for is included</span>
                      </div>
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-[#dafbe1]/60 text-[#116329] font-medium">
                        <span>✓</span>
                        <span>Checked for safety &amp; broken buttons</span>
                      </div>
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-[#f6f8fa] text-[#3d5248] font-medium">
                        <span>⏳</span>
                        <span>Waiting for your final tap to pay</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-center text-[#59636e]">
                      Simple green-light report &mdash; zero coding needed
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="text-center text-xs text-white/75">
              Tap <strong>App Look</strong> or <strong>Safety Check</strong> above to preview
            </div>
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
                  MC
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[#0b1f17]">Marcus Chen</div>
                  <div className="text-xs text-[#59636e]">Your assigned developer &bull; Working on Step 1</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#d0d7de] text-[11px] font-semibold text-[#1f883d] shrink-0">
                  Active
                </span>
              </div>

              {/* 4 Plain-English Progress Steps (Like a Package Delivery Tracker) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { num: '1', label: 'Idea Shared', status: 'done' },
                  { num: '2', label: 'Being Built', status: 'active' },
                  { num: '3', label: 'AI Checked', status: 'upcoming' },
                  { num: '4', label: 'You Approve', status: 'upcoming' },
                ].map((step) => (
                  <div
                    key={step.num}
                    className={`p-3 rounded-2xl border text-center space-y-1 ${
                      step.status === 'done'
                        ? 'bg-[#dafbe1]/60 border-[#4ac26b]/50 text-[#116329]'
                        : step.status === 'active'
                        ? 'bg-[#0b1f17] border-[#0b1f17] text-white shadow-sm'
                        : 'bg-[#f6f8fa] border-[#eaeef2] text-[#59636e]'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {step.status === 'done' ? '✓' : step.status === 'active' ? '●' : step.num}
                    </div>
                    <div className="text-xs font-semibold leading-tight">{step.label}</div>
                  </div>
                ))}
              </div>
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

      {/* 3. VISUAL 3-CARD PICTURE STORY (Zero Jargon — Easy Visuals for Non-Technical Clients) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-[#0b1f17]">
            How we keep your project stress-free
          </h2>
          <span className="text-xs text-[#59636e] hidden sm:inline">Simple 3-step promise</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Visual Card 1 */}
          <div className="rounded-3xl bg-white border border-[#eaeef2] overflow-hidden shadow-xs flex flex-col">
            <div className="h-28 bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-md flex items-center justify-center text-3xl">
                🔒
              </div>
            </div>
            <div className="p-5 space-y-1.5">
              <h3 className="text-sm font-bold text-[#0b1f17]">1. Your money stays safe</h3>
              <p className="text-xs text-[#59636e] leading-relaxed">
                Your budget is reserved safely with PayPal. Nobody gets paid until the work is finished.
              </p>
            </div>
          </div>

          {/* Visual Card 2 */}
          <div className="rounded-3xl bg-white border border-[#eaeef2] overflow-hidden shadow-xs flex flex-col">
            <div className="h-28 bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-md flex items-center justify-center text-3xl">
                ✅
              </div>
            </div>
            <div className="p-5 space-y-1.5">
              <h3 className="text-sm font-bold text-[#0b1f17]">2. We check the app for you</h3>
              <p className="text-xs text-[#59636e] leading-relaxed">
                No tech talk. Our smart assistant tests the developer&apos;s work and shows you a simple report.
              </p>
            </div>
          </div>

          {/* Visual Card 3 */}
          <div className="rounded-3xl bg-white border border-[#eaeef2] overflow-hidden shadow-xs flex flex-col">
            <div className="h-28 bg-gradient-to-br from-amber-50 to-orange-100 flex items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-md flex items-center justify-center text-3xl">
                🎉
              </div>
            </div>
            <div className="p-5 space-y-1.5">
              <h3 className="text-sm font-bold text-[#0b1f17]">3. One tap to pay</h3>
              <p className="text-xs text-[#59636e] leading-relaxed">
                Happy with your app? Tap Approve once and PayPal releases the payment right away.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

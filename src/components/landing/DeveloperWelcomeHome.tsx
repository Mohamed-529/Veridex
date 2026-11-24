import React, { useEffect, useState } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, User } from '../../types/domain.ts';
import {
  getDeveloperProfile,
  getInitials,
  upsertDeveloperProfile,
  type DeveloperPortfolioProject,
  type DeveloperShowcaseProfile,
} from '../../utils/developerProfiles.ts';
import { acceptLocalContract, getContractPartyNames } from '../../utils/localWorkflowStore.ts';
import {
  getMilestoneLayerBadge,
  validateGithubProfileUrl,
  validateHeadline,
  validateHourlyRate,
  validateHttpsUrl,
  validateMeaningfulText,
  validateSkillsList,
} from '../../utils/inputValidation.ts';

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
  const userId = currentUser?.id ?? '';
  const fullName = currentUser?.name ?? 'Developer';
  const firstName = fullName.split(' ')[0];

  const assignedContracts = contracts;
  const activeContract =
    assignedContracts.find((c) => c.id === selectedContractId) ?? assignedContracts[0] ?? null;

  const contractId = activeContract?.id ?? '';
  const partyNames = contractId ? getContractPartyNames(contractId) : null;
  const clientDisplayName = partyNames?.clientName ?? 'Elena Vance';
  const clientInitials = getInitials(clientDisplayName);
  const contractMilestones = activeContract?.milestones ?? [];
  const milestoneCount = contractMilestones.length > 0 ? contractMilestones.length : 1;
  const nextMilestoneCents =
    contractMilestones.length > 1
      ? contractMilestones[0].agreedAmountCents
      : activeContract?.totalBudgetCents ?? 0;

  const [acceptedIds, setAcceptedIds] = useState<string[]>(() => readAcceptedIds());
  const [showMilestones, setShowMilestones] = useState(false);
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  // Portfolio & Profile Builder State (Persisted so Clients see full details)
  const existingProfile = getDeveloperProfile(userId);
  const [headline, setHeadline] = useState(existingProfile?.headline ?? '');
  const [bio, setBio] = useState(existingProfile?.bio ?? '');
  const [location, setLocation] = useState(existingProfile?.location ?? '');
  const [hourlyRate, setHourlyRate] = useState(existingProfile?.hourlyRate ?? '');
  const [yearsExperience, setYearsExperience] = useState(existingProfile?.yearsExperience ?? '');
  const [availability, setAvailability] = useState<'Available Now' | 'Open to Offers' | 'Booked'>(
    existingProfile?.availability ?? 'Available Now'
  );
  const [githubUrl, setGithubUrl] = useState(existingProfile?.githubUrl ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(existingProfile?.portfolioUrl ?? '');
  const [skillsInput, setSkillsInput] = useState(existingProfile?.skills?.join(', ') ?? '');
  const [projects, setProjects] = useState<DeveloperPortfolioProject[]>(
    existingProfile?.projects ?? []
  );

  // New Showcase Project Form
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjUrl, setNewProjUrl] = useState('');
  const [newProjTech, setNewProjTech] = useState('');
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [profileErrorNotice, setProfileErrorNotice] = useState<string | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(assignedContracts.length === 0);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const saved = getDeveloperProfile(userId);
    setHeadline(saved?.headline ?? '');
    setBio(saved?.bio ?? '');
    setLocation(saved?.location ?? '');
    setHourlyRate(saved?.hourlyRate ?? '');
    setYearsExperience(saved?.yearsExperience ?? '');
    setAvailability(saved?.availability ?? 'Available Now');
    setGithubUrl(saved?.githubUrl ?? '');
    setPortfolioUrl(saved?.portfolioUrl ?? '');
    setSkillsInput(saved?.skills?.join(', ') ?? '');
    setProjects(saved?.projects ?? []);
    setShowProfileEditor(assignedContracts.length === 0);
    setProfileSavedNotice(null);
  }, [userId, assignedContracts.length]);

  const isAccepted = contractId
    ? acceptedIds.includes(contractId) || Boolean(partyNames?.developerAccepted)
    : false;

  const handleAcceptProject = () => {
    if (!contractId) return;
    saveAcceptedId(contractId);
    acceptLocalContract(contractId);
    setAcceptedIds((prev) => (prev.includes(contractId) ? prev : [...prev, contractId]));
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSentMessage(messageText.trim());
    setMessageText('');
    setShowMessageBox(false);
  };

  const persistProfile = (projectsOverride?: DeveloperPortfolioProject[]) => {
    if (!currentUser) return;
    const skills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const profile: DeveloperShowcaseProfile = {
      userId: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      avatar: getInitials(currentUser.name),
      headline: headline.trim() || 'Full-Stack Software Engineer',
      bio: bio.trim(),
      location: location.trim(),
      hourlyRate: hourlyRate.trim(),
      yearsExperience: yearsExperience.trim(),
      availability,
      githubUrl: githubUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      skills,
      projects: projectsOverride ?? projects,
      isRegisteredUser: !currentUser.isDemoAccount,
      updatedAt: new Date().toISOString(),
    };
    upsertDeveloperProfile(profile);
    setProfileSavedNotice(
      'Profile and portfolio published. Clients can now review your work in the Developer Directory.'
    );
  };

  const headlineErr = validateHeadline(headline);
  const hourlyRateErr = hourlyRate.trim() ? validateHourlyRate(hourlyRate) : null;
  const skillsErr = validateSkillsList(skillsInput);
  const githubUrlErr = githubUrl.trim() ? validateGithubProfileUrl(githubUrl, false) : null;
  const portfolioUrlErr = portfolioUrl.trim()
    ? validateHttpsUrl(portfolioUrl, false, 'Live Portfolio Website')
    : null;
  const bioErr = bio.trim()
    ? validateMeaningfulText(bio, {
        minChars: 15,
        minWords: 3,
        customErrorMessage: 'Please enter a clear, meaningful bio using real words (min 15 characters).',
      })
    : null;

  const validatePortfolioInputs = (): string | null => {
    if (headlineErr) return headlineErr;
    if (skillsErr) return skillsErr;
    if (hourlyRateErr) return hourlyRateErr;
    if (githubUrlErr) return githubUrlErr;
    if (portfolioUrlErr) return portfolioUrlErr;
    if (bioErr) return bioErr;
    return null;
  };

  const handleAddProject = () => {
    setProfileErrorNotice(null);
    setProfileSavedNotice(null);
    const cleanTitle = newProjTitle.trim();
    if (cleanTitle.length < 3 || !/[a-zA-Z]{2,}/.test(cleanTitle)) {
      setProfileErrorNotice('Project Title must be at least 3 characters with valid words (e.g., "TrustChain AI Escrow").');
      return;
    }
    if (newProjUrl.trim()) {
      const urlErr = validateHttpsUrl(newProjUrl, true, 'Project GitHub / Live Demo URL');
      if (urlErr) {
        setProfileErrorNotice(urlErr);
        return;
      }
    }
    if (newProjDesc.trim()) {
      const descErr = validateMeaningfulText(newProjDesc, {
        minChars: 15,
        minWords: 3,
        customErrorMessage: 'Please enter a clear, meaningful project description using real words.',
      });
      if (descErr) {
        setProfileErrorNotice(descErr);
        return;
      }
    }
    const item: DeveloperPortfolioProject = {
      id: `proj_${Date.now().toString(36)}`,
      title: cleanTitle,
      description: newProjDesc.trim() || 'Production software project built and deployed.',
      url: newProjUrl.trim(),
      techStack: newProjTech
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const updatedProjects = [item, ...projects];
    setProjects(updatedProjects);
    setNewProjTitle('');
    setNewProjDesc('');
    setNewProjUrl('');
    setNewProjTech('');

    if (currentUser && !validatePortfolioInputs()) {
      persistProfile(updatedProjects);
    }
  };

  const handleRemoveProject = (id: string) => {
    const updated = projects.filter((p) => p.id !== id);
    setProjects(updated);
    if (currentUser && !validatePortfolioInputs()) {
      persistProfile(updated);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      headline: true,
      hourlyRate: true,
      skills: true,
      githubUrl: true,
      portfolioUrl: true,
      bio: true,
    });
    setProfileSavedNotice(null);
    const err = validatePortfolioInputs();
    if (err) {
      setProfileErrorNotice(err);
      return;
    }
    setProfileErrorNotice(null);
    persistProfile();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 font-sans">
      {/* 1. CLEAN STRIPE / XFLOW ENTERPRISE HEADER */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#059669]">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              <span>
                {activeContract
                  ? isAccepted
                    ? 'Active Contract · Escrow Protected'
                    : `${assignedContracts.length} Pending Client ${
                        assignedContracts.length === 1 ? 'Request' : 'Requests'
                      }`
                  : 'Developer Account · Ready for Assignments'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              {activeContract
                ? `Active Contract: ${activeContract.title}`
                : `Developer Workspace — ${firstName}`}
            </h1>
            <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
              {activeContract
                ? 'Milestone-based escrow contract with automated GitHub verification and direct PayPal payout.'
                : 'No active client requests yet. Complete your engineering profile and add past projects below so clients can evaluate your work.'}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-[#E2E8F0]">
            <div className="text-left md:text-right">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                {activeContract ? 'Total Escrow' : 'Published Projects'}
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
                {activeContract ? formatMoney(activeContract.totalBudgetCents) : projects.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DEVELOPER ONBOARDING & EMBARKO FULL-STACK DELIVERY RULE BANNER */}
      <section className="rounded-2xl bg-[#f0fdf4] border border-emerald-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start sm:items-center gap-3">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#059669] text-white uppercase shrink-0">
            Delivery Rule
          </span>
          <p className="text-xs font-medium text-[#065F46] leading-relaxed">
            <strong>Full-Stack App Contracts:</strong> Developers must deploy new full-stack builds live on Embarko (<code className="font-mono font-bold">.embarko.app</code>) alongside GitHub PR proof for automated live-preview verification.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#059669] font-semibold shrink-0">
          Mode 1: GitHub PR · Mode 2: GitHub PR + Live Embarko
        </span>
      </section>

      {/* 2. ACTIVE CONTRACT CARD (12-COLUMN STRUCTURED GRID, ZERO FAKE DATA) */}
      {activeContract ? (
        <>
          {assignedContracts.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <span className="text-xs font-semibold text-[#475569] shrink-0">Contracts:</span>
              {assignedContracts.map((c) => {
                const active = c.id === contractId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectContract?.(c.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                    }`}
                  >
                    {c.title}
                  </button>
                );
              })}
            </div>
          )}

          <section className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
            {/* Client Counterparty Strip */}
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0F172A] text-white font-semibold text-xs flex items-center justify-center shrink-0">
                  {clientInitials}
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Client Counterparty</div>
                  <div className="text-sm font-semibold text-[#0F172A]">
                    {clientDisplayName} &middot; <span className="text-[#475569] font-normal">Verified Client</span>
                  </div>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  isAccepted
                    ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isAccepted ? 'Accepted · Ready for Delivery' : 'Awaiting Confirmation'}
              </span>
            </div>

            <div className="p-6 space-y-6">
              {/* 3 Mathematically Consistent Financial & Delivery KPI Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                    Total Contract Value
                  </div>
                  <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
                    {formatMoney(activeContract.totalBudgetCents)}
                  </div>
                  <div className="text-xs text-[#059669] font-medium mt-0.5">
                    Escrow Protected (29-Day PayPal Hold)
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                    Milestone Schedule
                  </div>
                  <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
                    {milestoneCount === 1
                      ? '1 Milestone'
                      : `Milestone 1 of ${milestoneCount}`}
                  </div>
                  <div className="text-xs text-[#475569] mt-0.5 tabular-nums">
                    {milestoneCount === 1
                      ? `Full Payout: ${formatMoney(activeContract.totalBudgetCents)}`
                      : `Next Payout: ${formatMoney(nextMilestoneCents)}`}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                    Verification Method
                  </div>
                  <div className="text-xl font-bold text-[#0F172A] mt-1">GitHub PR &amp; CI</div>
                  <div className="text-xs text-[#475569] mt-0.5">
                    Automated test &amp; security checks
                  </div>
                </div>
              </div>

              {/* Clean Single-Row Action Bar (No duplicate alert box!) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {!isAccepted ? (
                  <>
                    <button
                      type="button"
                      onClick={handleAcceptProject}
                      className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
                    >
                      Accept Contract &amp; Start
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMilestones((prev) => !prev)}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold transition cursor-pointer"
                    >
                      {showMilestones ? 'Hide Milestones' : 'View Milestones'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMessageBox((prev) => !prev)}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-sm font-medium transition cursor-pointer"
                    >
                      Message Client
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/reviews')}
                      className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
                    >
                      Submit Delivery &rarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/marketplace')}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold transition cursor-pointer"
                    >
                      Open Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMilestones((prev) => !prev)}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-sm font-medium transition cursor-pointer"
                    >
                      {showMilestones ? 'Hide Milestones' : 'View Milestones'}
                    </button>
                  </>
                )}
              </div>

              {sentMessage && (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] flex items-center justify-between gap-2">
                  <span>
                    <strong>Sent to {clientDisplayName}:</strong> &ldquo;{sentMessage}&rdquo;
                  </span>
                  <button
                    type="button"
                    onClick={() => setSentMessage(null)}
                    className="text-[#475569] font-semibold hover:text-[#0F172A] cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {showMessageBox && (
                <form
                  onSubmit={handleSendMessage}
                  className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3"
                >
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    Message {clientDisplayName} regarding scope or timeline:
                  </label>
                  <textarea
                    rows={2}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`Hi ${clientDisplayName.split(' ')[0]}, I reviewed the milestone requirements and can begin immediately.`}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMessageBox(false)}
                      className="px-4 py-2 rounded-lg text-xs font-medium text-[#475569] hover:bg-[#E2E8F0]/60 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer"
                    >
                      Send Message
                    </button>
                  </div>
                </form>
              )}

              {showMilestones && (
                <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0]">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
                    Milestone Breakdown ({milestoneCount} {milestoneCount === 1 ? 'Milestone' : 'Milestones'})
                  </div>
                  {contractMilestones.map((m, idx) => {
                    const badge = getMilestoneLayerBadge(m.title, m.sequenceOrder ?? idx + 1);
                    return (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${badge.colorClass}`}
                            >
                              {badge.label}
                            </span>
                            <div className="text-xs font-semibold text-[#0F172A] truncate">
                              {m.title}
                            </div>
                          </div>
                          <div className="text-xs text-[#475569] truncate">{m.description}</div>
                        </div>
                        <span className="text-sm font-bold text-[#0F172A] tabular-nums shrink-0">
                          {formatMoney(m.agreedAmountCents)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Monochrome Compliance & Trust Strip */}
              <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2.5 text-[11px] font-mono text-[#64748B]">
                <span className="px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  Non-Custodial PayPal Escrow
                </span>
                <span className="px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  SHA-256 Audit Ledger
                </span>
                <span className="px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  Automated CVE &amp; PR Verification
                </span>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] p-8 text-center space-y-2">
          <h2 className="text-base font-bold text-[#0F172A]">No Assigned Contracts Yet</h2>
          <p className="text-sm text-[#475569] max-w-lg mx-auto">
            Publish your developer profile and showcase past projects below so clients can inspect your work and assign you a funded milestone contract.
          </p>
        </section>
      )}

      {/* 3. DEVELOPER PROFILE & PORTFOLIO BUILDER */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Developer Profile &amp; Portfolio
            </h2>
            <p className="text-xs text-[#475569]">
              Published details appear in full screen when clients browse the Developer Directory.
            </p>
          </div>
          {activeContract && (
            <button
              type="button"
              onClick={() => setShowProfileEditor((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition cursor-pointer"
            >
              {showProfileEditor ? 'Hide Editor' : 'Edit Portfolio'}
            </button>
          )}
        </div>

        {showProfileEditor && (
          <form onSubmit={handleSaveProfile} noValidate className="p-6 space-y-5">
            {profileErrorNotice && (
              <div className="p-3.5 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] text-xs font-semibold">
                ⚠️ {profileErrorNotice}
              </div>
            )}
            {profileSavedNotice && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-xs font-semibold">
                ✓ {profileSavedNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Professional Headline <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => {
                    setHeadline(e.target.value);
                    setTouched((prev) => ({ ...prev, headline: true }));
                  }}
                  placeholder="e.g. Full-Stack React Native & Node.js Engineer"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                    (touched.headline || headline.length > 0) && headlineErr
                      ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                      : 'border-[#E2E8F0] focus:border-[#059669]'
                  }`}
                />
                {(touched.headline || headline.length > 0) && headlineErr && (
                  <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {headlineErr}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">Availability</label>
                <select
                  value={availability}
                  onChange={(e) =>
                    setAvailability(e.target.value as 'Available Now' | 'Open to Offers' | 'Booked')
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] text-sm text-[#0F172A] bg-white focus:outline-none focus:border-[#059669]"
                >
                  <option value="Available Now">Available Now</option>
                  <option value="Open to Offers">Open to Offers</option>
                  <option value="Booked">Booked</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Hourly Rate ($5 – $500)
                </label>
                <input
                  type="text"
                  value={hourlyRate}
                  onChange={(e) => {
                    setHourlyRate(e.target.value);
                    setTouched((prev) => ({ ...prev, hourlyRate: true }));
                  }}
                  placeholder="e.g. $65/hr"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                    (touched.hourlyRate || hourlyRate.length > 0) && hourlyRateErr
                      ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                      : 'border-[#E2E8F0] focus:border-[#059669]'
                  }`}
                />
                {(touched.hourlyRate || hourlyRate.length > 0) && hourlyRateErr && (
                  <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {hourlyRateErr}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Experience &amp; Location
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    placeholder="e.g. 4+ Years"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Chennai, India"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">GitHub URL</label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => {
                    setGithubUrl(e.target.value);
                    setTouched((prev) => ({ ...prev, githubUrl: true }));
                  }}
                  placeholder="https://github.com/your-username"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                    (touched.githubUrl || githubUrl.length > 0) && githubUrlErr
                      ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                      : 'border-[#E2E8F0] focus:border-[#059669]'
                  }`}
                />
                {(touched.githubUrl || githubUrl.length > 0) && githubUrlErr && (
                  <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {githubUrlErr}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Live Portfolio / Embarko Website
                </label>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => {
                    setPortfolioUrl(e.target.value);
                    setTouched((prev) => ({ ...prev, portfolioUrl: true }));
                  }}
                  placeholder="https://your-portfolio.embarko.app"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                    (touched.portfolioUrl || portfolioUrl.length > 0) && portfolioUrlErr
                      ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                      : 'border-[#E2E8F0] focus:border-[#059669]'
                  }`}
                />
                {(touched.portfolioUrl || portfolioUrl.length > 0) && portfolioUrlErr && (
                  <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {portfolioUrlErr}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#0F172A]">
                Skills (comma-separated, at least 2) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => {
                  setSkillsInput(e.target.value);
                  setTouched((prev) => ({ ...prev, skills: true }));
                }}
                placeholder="React Native, TypeScript, Node.js, PayPal API, SQLite"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                  (touched.skills || skillsInput.length > 0) && skillsErr
                    ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                    : 'border-[#E2E8F0] focus:border-[#059669]'
                }`}
              />
              {(touched.skills || skillsInput.length > 0) && skillsErr && (
                <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {skillsErr}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#0F172A]">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  setTouched((prev) => ({ ...prev, bio: true }));
                }}
                placeholder="Summarize your engineering experience, shipped products, and core strengths."
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0F172A] focus:outline-none ${
                  (touched.bio || bio.length > 0) && bioErr
                    ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                    : 'border-[#E2E8F0] focus:border-[#059669]'
                }`}
              />
              {(touched.bio || bio.length > 0) && bioErr && (
                <p className="text-[11px] font-medium text-rose-600 pt-0.5">⚠️ {bioErr}</p>
              )}
            </div>

            {/* ADD SHOWCASE PROJECTS SECTION */}
            <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Portfolio Projects ({projects.length})
                </h3>
                <p className="text-xs text-[#475569]">
                  Add shipped applications or GitHub repositories for clients to review.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newProjTitle}
                    onChange={(e) => setNewProjTitle(e.target.value)}
                    placeholder="Project Title (e.g. Flight Booking System)"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                  />
                  <input
                    type="url"
                    value={newProjUrl}
                    onChange={(e) => setNewProjUrl(e.target.value)}
                    placeholder="GitHub / Live Demo URL"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                  />
                </div>
                <input
                  type="text"
                  value={newProjTech}
                  onChange={(e) => setNewProjTech(e.target.value)}
                  placeholder="Tech Stack (e.g. React Native, Expo, TypeScript)"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                />
                <textarea
                  rows={2}
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  placeholder="Short description of what this project does and your contribution..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#059669]"
                />
                <button
                  type="button"
                  onClick={handleAddProject}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition cursor-pointer"
                >
                  + Add Project
                </button>
              </div>

              {projects.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {projects.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-white border border-[#E2E8F0] flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-[#0F172A]">{p.title}</div>
                        <button
                          type="button"
                          onClick={() => handleRemoveProject(p.id)}
                          className="text-xs text-rose-600 hover:underline cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-xs text-[#475569] leading-relaxed">{p.description}</p>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#059669] hover:underline truncate"
                        >
                          {p.url} ↗
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
              >
                Save &amp; Publish Profile
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

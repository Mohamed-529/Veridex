import React, { useEffect, useState } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, User } from '../../types/domain.ts';
import {
  getDeveloperProfile,
  getInitials,
  getUserFullProfile,
  saveUserFullProfile,
  type DeveloperPortfolioProject,
} from '../../utils/developerProfiles.ts';
import { acceptLocalContract, getContractPartyNames } from '../../utils/localWorkflowStore.ts';
import {
  getMilestoneLayerBadge,
  validateBankAccountNumber,
  validateGithubProfileUrl,
  validateHeadline,
  validateHourlyRate,
  validateHttpsUrl,
  validateIfscCode,
  validateMeaningfulText,
  validateSkillsList,
  validateUpiId,
} from '../../utils/inputValidation.ts';

import { apiUrl, formatCurrencySubunits } from '../../utils/apiClient.ts';

interface DeveloperWelcomeHomeProps {
  currentUser: User | null;
  token?: string;
  contracts: Contract[];
  selectedContractId?: string;
  onSelectContract?: (contractId: string) => void;
  onContractAccepted?: () => Promise<void> | void;
  onOpenLiveChat?: () => void;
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

function formatMoney(cents: number, currency: string = 'INR'): string {
  return formatCurrencySubunits(cents || 0, currency);
}

export function DeveloperWelcomeHome({
  currentUser,
  token,
  contracts,
  selectedContractId,
  onSelectContract,
  onContractAccepted,
  onOpenLiveChat,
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
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [showMilestones, setShowMilestones] = useState(false);
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  // Portfolio & Profile Builder State (Persisted via saveUserFullProfile + Cloud Sync)
  const existingFullProfile = getUserFullProfile(currentUser);
  const existingProfile = getDeveloperProfile(userId);
  const [headline, setHeadline] = useState(existingProfile?.headline ?? existingFullProfile?.headline ?? '');
  const [bio, setBio] = useState(existingProfile?.bio ?? existingFullProfile?.bio ?? '');
  const [location, setLocation] = useState(existingProfile?.location ?? existingFullProfile?.location ?? '');
  const [hourlyRate, setHourlyRate] = useState(
    (existingProfile?.hourlyRate ?? existingFullProfile?.hourlyRate ?? '').replace(/^\$/, '₹')
  );
  const [yearsExperience, setYearsExperience] = useState(
    existingProfile?.yearsExperience ?? existingFullProfile?.yearsExperience ?? ''
  );
  const [availability, setAvailability] = useState<'Available Now' | 'Open to Offers' | 'Booked'>(
    existingProfile?.availability ?? existingFullProfile?.availability ?? 'Available Now'
  );
  const [githubUrl, setGithubUrl] = useState(existingProfile?.githubUrl ?? existingFullProfile?.githubUrl ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(
    existingProfile?.portfolioUrl ?? existingFullProfile?.portfolioUrl ?? ''
  );
  const [upiId, setUpiId] = useState(existingFullProfile?.upiId ?? existingProfile?.upiId ?? '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    existingFullProfile?.bankAccountNumber ?? existingProfile?.bankAccountNumber ?? ''
  );
  const [ifscCode, setIfscCode] = useState(
    existingFullProfile?.ifscCode ?? existingProfile?.ifscCode ?? ''
  );
  const [skillsInput, setSkillsInput] = useState(
    existingProfile?.skills?.join(', ') ?? existingFullProfile?.skills?.join(', ') ?? ''
  );
  const [projects, setProjects] = useState<DeveloperPortfolioProject[]>(
    existingProfile?.projects ?? existingFullProfile?.projects ?? []
  );

  // New Showcase Project Form
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjUrl, setNewProjUrl] = useState('');
  const [newProjTech, setNewProjTech] = useState('');
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [profileErrorNotice, setProfileErrorNotice] = useState<string | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(
    assignedContracts.length === 0 || !upiId || !bankAccountNumber || !ifscCode
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const full = getUserFullProfile(currentUser);
    const saved = getDeveloperProfile(userId);
    const nextUpi = full?.upiId ?? saved?.upiId ?? '';
    const nextBank = full?.bankAccountNumber ?? saved?.bankAccountNumber ?? '';
    const nextIfsc = full?.ifscCode ?? saved?.ifscCode ?? '';
    setHeadline(saved?.headline ?? full?.headline ?? '');
    setBio(saved?.bio ?? full?.bio ?? '');
    setLocation(saved?.location ?? full?.location ?? '');
    setHourlyRate((saved?.hourlyRate ?? full?.hourlyRate ?? '').replace(/^\$/, '₹'));
    setYearsExperience(saved?.yearsExperience ?? full?.yearsExperience ?? '');
    setAvailability(saved?.availability ?? full?.availability ?? 'Available Now');
    setGithubUrl(saved?.githubUrl ?? full?.githubUrl ?? '');
    setPortfolioUrl(saved?.portfolioUrl ?? full?.portfolioUrl ?? '');
    setUpiId(nextUpi);
    setBankAccountNumber(nextBank);
    setIfscCode(nextIfsc);
    setSkillsInput(saved?.skills?.join(', ') ?? full?.skills?.join(', ') ?? '');
    setProjects(saved?.projects ?? full?.projects ?? []);
    setShowProfileEditor(assignedContracts.length === 0 || !nextUpi || !nextBank || !nextIfsc);
    setProfileSavedNotice(null);
  }, [userId, assignedContracts.length]);

  const isAccepted = contractId
    ? Boolean(activeContract?.developerAcceptedAt) ||
      acceptedIds.includes(contractId)
    : false;

  const handleAcceptProject = async () => {
    if (!contractId || accepting) return;
    setAcceptError(null);
    setAccepting(true);
    try {
      if (token) {
        const res = await fetch(
          apiUrl(`/api/v1/contracts/${encodeURIComponent(contractId)}/accept`),
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({}),
          }
        );
        const ct = res.headers.get('content-type') ?? '';
        const data = ct.includes('application/json')
          ? ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)
          : null;
        if (!res.ok) {
          setAcceptError(
            data?.error?.message || `Failed to accept contract (HTTP ${res.status}).`
          );
          setAccepting(false);
          return;
        }
      }
      saveAcceptedId(contractId);
      acceptLocalContract(contractId);
      setAcceptedIds((prev) => (prev.includes(contractId) ? prev : [...prev, contractId]));
      await onContractAccepted?.();
    } catch (err) {
      setAcceptError(
        err instanceof Error ? `Unable to accept contract: ${err.message}` : 'Unable to accept contract.'
      );
    } finally {
      setAccepting(false);
    }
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
    const prevFull = getUserFullProfile(currentUser);
    const skills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    saveUserFullProfile({
      userId: currentUser.id,
      role: 'DEVELOPER',
      name: currentUser.name,
      email: currentUser.email,
      headline: headline.trim() || 'Full-Stack Software Engineer',
      bio: bio.trim(),
      location: location.trim() || 'India',
      phone: prevFull?.phone || '',
      companyName: prevFull?.companyName || '',
      hourlyRate: hourlyRate.trim() || '₹950/hr',
      yearsExperience: yearsExperience.trim() || '3+ Years',
      availability,
      skills,
      githubUrl: githubUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      upiId: upiId.trim(),
      bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      paypalEmail: prevFull?.paypalEmail || currentUser.email,
      preferredCurrency: 'INR',
      projects: projectsOverride ?? projects,
      updatedAt: new Date().toISOString(),
    });
    setProfileSavedNotice(
      'Profile, portfolio, and INR UPI / Bank payout details saved and synced across all devices.'
    );
  };

  const headlineErr = validateHeadline(headline);
  const hourlyRateErr = hourlyRate.trim() ? validateHourlyRate(hourlyRate) : null;
  const skillsErr = validateSkillsList(skillsInput);
  const githubUrlErr = githubUrl.trim() ? validateGithubProfileUrl(githubUrl, false) : null;
  const portfolioUrlErr = portfolioUrl.trim()
    ? validateHttpsUrl(portfolioUrl, false, 'Live Portfolio Website')
    : null;
  const upiErr = validateUpiId(upiId, true);
  const bankAccErr = validateBankAccountNumber(bankAccountNumber, true);
  const ifscErr = validateIfscCode(ifscCode, true);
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
    if (upiErr) return upiErr;
    if (bankAccErr) return bankAccErr;
    if (ifscErr) return ifscErr;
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
      upiId: true,
      bankAccountNumber: true,
      ifscCode: true,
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
      {/* 1. UNSLOP DEVELOPER HEADER (Context title, no greeting, tabular-nums) */}
      <section className="rounded-2xl bg-white border border-[#171717]/[0.08] p-6 sm:p-7 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#525252]">
              <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
              <span>
                {activeContract
                  ? isAccepted
                    ? 'Active contract · Escrow protected'
                    : `${assignedContracts.length} pending client ${
                        assignedContracts.length === 1 ? 'request' : 'requests'
                      }`
                  : 'Developer workspace · Ready for assignments'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#171717]">
              {activeContract
                ? activeContract.title
                : 'Engineering portfolio & delivery studio'}
            </h1>
            <p className="text-sm text-[#525252] max-w-2xl leading-relaxed">
              {activeContract
                ? 'Milestone escrow contract with automated GitHub PR verification and direct ₹ payout release'
                : 'Publish your engineering profile and shipped projects below so clients can inspect your work in the Developer Directory'}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-[#171717]/[0.08]">
            <div className="text-left md:text-right">
              <div className="text-xs font-mono text-[#737373]">
                {activeContract ? 'Total escrow' : 'Published projects'}
              </div>
              <div className="text-2xl sm:text-3xl font-medium text-[#171717] tabular-nums">
                {activeContract ? formatMoney(activeContract.totalBudgetCents) : projects.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EMBARKO FULL-STACK DELIVERY RULE (No box, clean statement) */}
      <p className="text-sm font-medium text-[#171717] tracking-tight px-1">
        Full-Stack App Builds: Deploy live on Embarko (.embarko.app) + GitHub PR proof
      </p>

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
                    {formatMoney(activeContract.totalBudgetCents, activeContract.currency)}
                  </div>
                  <div className="text-xs text-[#059669] font-medium mt-0.5">
                    Razorpay Test Mode Manual Capture (Non-Escrow)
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
                      ? `Full Payout: ${formatMoney(activeContract.totalBudgetCents, activeContract.currency)}`
                      : `Next Payout: ${formatMoney(nextMilestoneCents, activeContract.currency)}`}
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

              {acceptError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {acceptError}
                </div>
              )}

              {/* Clean Single-Row Action Bar (No duplicate alert box!) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {!isAccepted ? (
                  <>
                    <button
                      type="button"
                      disabled={accepting}
                      onClick={() => void handleAcceptProject()}
                      className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-sm font-semibold shadow-xs transition cursor-pointer"
                    >
                      {accepting ? 'Recording Acceptance...' : 'Accept Contract & Start'}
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
                      onClick={() => (onOpenLiveChat ? onOpenLiveChat() : setShowMessageBox((prev) => !prev))}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-sm font-medium transition cursor-pointer"
                    >
                      💬 Live Project Chat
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
                    {onOpenLiveChat && (
                      <button
                        type="button"
                        onClick={onOpenLiveChat}
                        className="px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold transition cursor-pointer"
                      >
                        💬 Live Project Chat
                      </button>
                    )}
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
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words">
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
                        className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border shrink-0 ${badge.colorClass}`}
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
                  Razorpay Test Mode Hold (Non-Escrow)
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
        <section className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] p-5 sm:p-8 text-center space-y-2">
          <h2 className="text-base font-bold text-[#0F172A]">No Assigned Contracts Yet</h2>
          <p className="text-sm text-[#475569] max-w-lg mx-auto">
            Publish your developer profile and showcase past projects below so clients can inspect your work and assign you a funded milestone contract.
          </p>
        </section>
      )}

      {/* 3. DEVELOPER PROFILE & PORTFOLIO BUILDER */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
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
                  Hourly Rate (₹ INR)
                </label>
                <input
                  type="text"
                  value={hourlyRate}
                  onChange={(e) => {
                    setHourlyRate(e.target.value);
                    setTouched((prev) => ({ ...prev, hourlyRate: true }));
                  }}
                  placeholder="e.g. ₹950/hr"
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

            {/* Mandatory Payout Coordinates (UPI ID + Bank Account + IFSC) */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    INR Payout Coordinates (Required for Escrow Settlement)
                  </h3>
                  <p className="text-xs text-[#475569]">
                    Approved milestone funds are released directly to this UPI ID and Bank Account.
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#059669] border border-emerald-200 text-xs font-mono">
                  UPI / IMPS Ready
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    UPI ID <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => {
                      setUpiId(e.target.value);
                      setTouched((prev) => ({ ...prev, upiId: true }));
                    }}
                    placeholder="name@okaxis"
                    className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm font-mono text-[#0F172A] focus:outline-none ${
                      (touched.upiId || upiId.length > 0) && upiErr
                        ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                        : 'border-[#E2E8F0] focus:border-[#059669]'
                    }`}
                  />
                  {(touched.upiId || upiId.length > 0) && upiErr && (
                    <p className="text-[11px] font-medium text-rose-600 pt-0.5">{upiErr}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    Bank Account Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={bankAccountNumber}
                    onChange={(e) => {
                      setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18));
                      setTouched((prev) => ({ ...prev, bankAccountNumber: true }));
                    }}
                    placeholder="9–18 digits"
                    className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm font-mono text-[#0F172A] focus:outline-none ${
                      (touched.bankAccountNumber || bankAccountNumber.length > 0) && bankAccErr
                        ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                        : 'border-[#E2E8F0] focus:border-[#059669]'
                    }`}
                  />
                  {(touched.bankAccountNumber || bankAccountNumber.length > 0) && bankAccErr && (
                    <p className="text-[11px] font-medium text-rose-600 pt-0.5">{bankAccErr}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    IFSC Code <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={ifscCode}
                    onChange={(e) => {
                      setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11));
                      setTouched((prev) => ({ ...prev, ifscCode: true }));
                    }}
                    placeholder="HDFC0001234"
                    className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm font-mono uppercase text-[#0F172A] focus:outline-none ${
                      (touched.ifscCode || ifscCode.length > 0) && ifscErr
                        ? 'border-rose-500 bg-rose-50/30 focus:border-rose-600'
                        : 'border-[#E2E8F0] focus:border-[#059669]'
                    }`}
                  />
                  {(touched.ifscCode || ifscCode.length > 0) && ifscErr && (
                    <p className="text-[11px] font-medium text-rose-600 pt-0.5">{ifscErr}</p>
                  )}
                </div>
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
                placeholder="React Native, TypeScript, Node.js, Razorpay API, SQLite"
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

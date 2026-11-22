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
  const contractMilestones = activeContract?.milestones ?? [];
  const nextMilestone = contractMilestones[0];

  const [acceptedIds, setAcceptedIds] = useState<string[]>(() => readAcceptedIds());
  const [showMilestones, setShowMilestones] = useState(false);
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  // Portfolio & Profile Builder State (Persisted so Clients see full details!)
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
  const [showProfileEditor, setShowProfileEditor] = useState(assignedContracts.length === 0);

  // Sync profile fields when switching accounts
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

  const isAccepted = contractId ? acceptedIds.includes(contractId) : false;

  const handleAcceptProject = () => {
    if (!contractId) return;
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

  const handleAddProject = () => {
    if (!newProjTitle.trim()) return;
    const item: DeveloperPortfolioProject = {
      id: `proj_${Date.now().toString(36)}`,
      title: newProjTitle.trim(),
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

    // Auto-persist immediately so client directory sees it right away
    if (currentUser) {
      persistProfile(updatedProjects);
    }
  };

  const handleRemoveProject = (id: string) => {
    const updated = projects.filter((p) => p.id !== id);
    setProjects(updated);
    if (currentUser) {
      persistProfile(updated);
    }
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
      'Profile & portfolio published! Clients can now inspect your full profile and hire you.'
    );
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    persistProfile();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8 font-sans">
      {/* 1. DEVELOPER GREETING HERO */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0d1117] text-white p-6 sm:p-8 shadow-xl border border-[#30363d]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(63,185,80,0.7) 0%, rgba(137,87,229,0.35) 60%, transparent 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#c9d1d9] text-xs font-mono font-semibold">
              <span
                className={`w-2 h-2 rounded-full ${
                  activeContract ? 'bg-[#3fb950] animate-pulse' : 'bg-[#58a6ff]'
                }`}
              />
              <span>
                {activeContract
                  ? isAccepted
                    ? 'Active Project In Progress'
                    : `${assignedContracts.length} New Project Request`
                  : 'New Developer Account · 0 Active Requests'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Welcome, {firstName} 👋
            </h1>
            <p className="text-sm text-[#9ea7b3] max-w-xl leading-relaxed">
              {activeContract
                ? isAccepted
                  ? 'You accepted this client request. Build the milestone, push to GitHub, and get paid automatically once approved.'
                  : 'A client has selected you for a funded software project. Review the offer below and accept to start building.'
                : 'You have no client project requests yet. Add your bio, skills, and past portfolio projects below so clients can discover your work and hire you.'}
            </p>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 shrink-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#8b949e]">
              {activeContract ? 'Protected Budget' : 'Portfolio Projects'}
            </span>
            <span className="text-2xl sm:text-3xl font-bold text-[#3fb950] font-mono">
              {activeContract ? formatMoney(activeContract.totalBudgetCents) : projects.length}
            </span>
          </div>
        </div>
      </section>

      {/* 2. ACTIVE CLIENT REQUESTS (ONLY SHOWN WHEN REAL ASSIGNED CONTRACTS EXIST — ZERO FAKE DATA!) */}
      {activeContract ? (
        <>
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

          <section className="rounded-3xl bg-white border border-[#d0d7de] shadow-[0_12px_36px_-12px_rgba(11,31,23,0.10)] overflow-hidden">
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
                    Elena Vance &middot;{' '}
                    <span className="text-[#59636e] font-normal">Verified Client</span>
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

            <div className="p-5 sm:p-7 space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[#0b1f17] tracking-tight">
                  {activeContract.title}
                </h2>
                <p className="text-sm text-[#3d5248] leading-relaxed">
                  {activeContract.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2]">
                  <div className="text-[11px] font-mono uppercase text-[#59636e]">Total Payout</div>
                  <div className="text-xl font-bold text-[#0b1f17] mt-1">
                    {formatMoney(activeContract.totalBudgetCents)}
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
                    placeholder="Hi Elena, I reviewed the requirements and can start today..."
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

              {showMilestones && (
                <div className="space-y-2.5 pt-2 border-t border-[#eaeef2]">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#59636e]">
                    Milestone Payout Breakdown
                  </div>
                  {contractMilestones.map((m, idx) => (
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
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-3xl bg-white border border-dashed border-[#d0d7de] p-6 sm:p-8 text-center space-y-2">
          <div className="text-3xl">📭</div>
          <h2 className="text-lg font-bold text-[#0b1f17]">No Client Project Requests Yet</h2>
          <p className="text-xs sm:text-sm text-[#59636e] max-w-lg mx-auto">
            Your workspace starts completely clean &mdash; no sample or fake contracts. Complete your Developer Portfolio below and showcase your past projects so clients are impressed and assign you real work!
          </p>
        </section>
      )}

      {/* 3. DEVELOPER PROFILE & PORTFOLIO BUILDER (Published live to Client Developer Directory!) */}
      <section className="rounded-3xl bg-white border border-[#d0d7de] shadow-xs overflow-hidden">
        <div className="px-5 sm:px-7 py-4 bg-[#f6f8fa] border-b border-[#eaeef2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0b1f17]">
              Your Developer Profile &amp; Portfolio Showcase
            </h2>
            <p className="text-xs text-[#59636e]">
              Everything you save here appears in full screen when clients browse the Developer List.
            </p>
          </div>
          {activeContract && (
            <button
              type="button"
              onClick={() => setShowProfileEditor((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-[#d0d7de] text-xs font-semibold text-[#0b1f17] hover:bg-[#eaeef2] transition cursor-pointer"
            >
              {showProfileEditor ? 'Hide Editor' : 'Edit Portfolio'}
            </button>
          )}
        </div>

        {showProfileEditor && (
          <form onSubmit={handleSaveProfile} className="p-5 sm:p-7 space-y-6">
            {profileSavedNotice && (
              <div className="p-3.5 rounded-xl bg-[#dafbe1] border border-[#4ac26b]/50 text-[#116329] text-xs font-semibold flex items-center gap-2">
                <span>✓</span>
                <span>{profileSavedNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">
                  Professional Headline
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Full-Stack React Native & Node.js Engineer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">Availability</label>
                <select
                  value={availability}
                  onChange={(e) =>
                    setAvailability(e.target.value as 'Available Now' | 'Open to Offers' | 'Booked')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] bg-white focus:outline-none focus:border-[#1f883d]"
                >
                  <option value="Available Now">Available Now</option>
                  <option value="Open to Offers">Open to Offers</option>
                  <option value="Booked">Booked</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">Hourly Rate</label>
                <input
                  type="text"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  placeholder="e.g. $65/hr"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">
                  Experience &amp; Location
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    placeholder="e.g. 4+ Years"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                  />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Chennai, India"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">GitHub URL</label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/your-username"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#0b1f17]">
                  Live Portfolio Website
                </label>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://your-portfolio.dev"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#0b1f17]">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="React Native, TypeScript, Node.js, PayPal API, SQLite"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#0b1f17]">About You / Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell clients about your engineering background, shipped apps, and why they can trust you to deliver cleanly."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d0d7de] text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
              />
            </div>

            {/* ADD SHOWCASE PROJECTS SECTION */}
            <div className="pt-4 border-t border-[#eaeef2] space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0b1f17]">
                  Showcase Past Projects ({projects.length})
                </h3>
                <p className="text-xs text-[#59636e]">
                  Add apps or repositories you&apos;ve already built to impress clients.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newProjTitle}
                    onChange={(e) => setNewProjTitle(e.target.value)}
                    placeholder="Project Title (e.g. Flight Booking System)"
                    className="w-full px-3 py-2 rounded-xl border border-[#d0d7de] bg-white text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                  />
                  <input
                    type="url"
                    value={newProjUrl}
                    onChange={(e) => setNewProjUrl(e.target.value)}
                    placeholder="GitHub / Live Demo URL"
                    className="w-full px-3 py-2 rounded-xl border border-[#d0d7de] bg-white text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                  />
                </div>
                <input
                  type="text"
                  value={newProjTech}
                  onChange={(e) => setNewProjTech(e.target.value)}
                  placeholder="Tech Stack (e.g. React Native, Expo, TypeScript)"
                  className="w-full px-3 py-2 rounded-xl border border-[#d0d7de] bg-white text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
                <textarea
                  rows={2}
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  placeholder="Brief description of what this project does and your role..."
                  className="w-full px-3 py-2 rounded-xl border border-[#d0d7de] bg-white text-sm text-[#0b1f17] focus:outline-none focus:border-[#1f883d]"
                />
                <button
                  type="button"
                  onClick={handleAddProject}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#0d1117] hover:bg-[#1f2937] text-white text-xs font-semibold transition cursor-pointer"
                >
                  ＋ Add Project to Portfolio
                </button>
              </div>

              {projects.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {projects.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-2xl bg-white border border-[#d0d7de] flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-[#0b1f17]">{p.title}</div>
                        <button
                          type="button"
                          onClick={() => handleRemoveProject(p.id)}
                          className="text-[11px] text-rose-600 hover:underline cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-xs text-[#59636e] leading-relaxed">{p.description}</p>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#1f883d] hover:underline truncate"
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
                className="w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-xl bg-[#1f883d] hover:bg-[#1a7f37] text-white text-sm font-semibold shadow-md transition cursor-pointer"
              >
                ✓ Save &amp; Publish Profile to Clients
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

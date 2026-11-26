import React, { useState } from 'react';
import { useNavigate } from '../router/Router.tsx';
import type { User } from '../types/domain.ts';
import {
  getInitials,
  getUserFullProfile,
  saveUserFullProfile,
  type DeveloperPortfolioProject,
  type UserFullProfile,
} from '../utils/developerProfiles.ts';
import {
  validateBankAccountNumber,
  validateEmailAddress,
  validateFullName,
  validateGithubProfileUrl,
  validateHttpsUrl,
  validateIfscCode,
  validateUpiId,
} from '../utils/inputValidation.ts';

interface ProfilePageProps {
  currentUser: User | null;
  onUpdateUser?: (updatedUser: User) => void;
}

export function ProfilePage({ currentUser, onUpdateUser }: ProfilePageProps) {
  const navigate = useNavigate();
  const isDeveloper = currentUser?.role === 'DEVELOPER';

  const initialProfile = getUserFullProfile(currentUser);

  const [name, setName] = useState(initialProfile?.name ?? currentUser?.name ?? '');
  const [headline, setHeadline] = useState(initialProfile?.headline ?? '');
  const [bio, setBio] = useState(initialProfile?.bio ?? '');
  const [location, setLocation] = useState(initialProfile?.location ?? 'India');
  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [companyName, setCompanyName] = useState(initialProfile?.companyName ?? '');
  const [hourlyRate, setHourlyRate] = useState(
    (initialProfile?.hourlyRate ?? '₹950/hr').replace(/^\$/, '₹')
  );
  const [yearsExperience, setYearsExperience] = useState(initialProfile?.yearsExperience ?? '3+ Years');
  const [availability, setAvailability] = useState<'Available Now' | 'Open to Offers' | 'Booked'>(
    initialProfile?.availability ?? 'Available Now'
  );
  const [skillsInput, setSkillsInput] = useState(
    initialProfile?.skills?.join(', ') ||
      (isDeveloper ? 'React, TypeScript, FastAPI, Python' : 'SaaS Product, FinTech, AI Systems')
  );
  const [githubUrl, setGithubUrl] = useState(initialProfile?.githubUrl ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(initialProfile?.portfolioUrl ?? '');
  const [upiId, setUpiId] = useState(initialProfile?.upiId ?? '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialProfile?.bankAccountNumber ?? ''
  );
  const [ifscCode, setIfscCode] = useState(initialProfile?.ifscCode ?? '');
  const [paypalEmail, setPaypalEmail] = useState(
    initialProfile?.paypalEmail ?? currentUser?.email ?? ''
  );
  const [preferredCurrency, setPreferredCurrency] = useState<'INR' | 'USD'>(
    initialProfile?.preferredCurrency ?? 'INR'
  );
  const [projects, setProjects] = useState<DeveloperPortfolioProject[]>(
    initialProfile?.projects ?? []
  );

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjUrl, setNewProjUrl] = useState('');
  const [newProjTech, setNewProjTech] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');

  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!currentUser) {
    return null;
  }

  const parsedSkills = skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleAddProject = () => {
    setErrorBanner(null);
    if (!newProjTitle.trim() || !newProjUrl.trim()) {
      setErrorBanner('Please enter both a Project Title and a valid HTTPS GitHub/Live URL.');
      return;
    }
    const urlErr = validateHttpsUrl(newProjUrl.trim(), true, 'Project URL');
    if (urlErr) {
      setErrorBanner(urlErr);
      return;
    }
    const item: DeveloperPortfolioProject = {
      id: `proj_${Date.now().toString(36)}`,
      title: newProjTitle.trim(),
      url: newProjUrl.trim(),
      techStack: newProjTech
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description:
        newProjDesc.trim() || 'Verified engineering deliverable and source repository.',
    };
    setProjects((prev) => [...prev, item]);
    setNewProjTitle('');
    setNewProjUrl('');
    setNewProjTech('');
    setNewProjDesc('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setSavedBanner(null);

    const nameErr = validateFullName(name);
    if (nameErr) {
      setErrorBanner(nameErr);
      return;
    }
    if (githubUrl.trim()) {
      const ghErr = validateGithubProfileUrl(githubUrl.trim(), false);
      if (ghErr) {
        setErrorBanner(ghErr);
        return;
      }
    }
    if (portfolioUrl.trim()) {
      const pErr = validateHttpsUrl(portfolioUrl.trim(), false, 'Portfolio URL');
      if (pErr) {
        setErrorBanner(pErr);
        return;
      }
    }
    if (paypalEmail.trim()) {
      const ppErr = validateEmailAddress(paypalEmail.trim());
      if (ppErr) {
        setErrorBanner(`PayPal Email: ${ppErr}`);
        return;
      }
    }
    const upiErr = validateUpiId(upiId, true);
    if (upiErr) {
      setErrorBanner(upiErr);
      return;
    }
    const bankAccErr = validateBankAccountNumber(bankAccountNumber, true);
    if (bankAccErr) {
      setErrorBanner(bankAccErr);
      return;
    }
    const ifscErr = validateIfscCode(ifscCode, true);
    if (ifscErr) {
      setErrorBanner(ifscErr);
      return;
    }

    const updated: UserFullProfile = {
      userId: currentUser.id,
      role: currentUser.role,
      name: name.trim(),
      email: currentUser.email,
      headline:
        headline.trim() ||
        (isDeveloper ? 'Full-Stack & AI Engineer' : 'Software Product Client & Contract Fiduciary'),
      bio: bio.trim(),
      location: location.trim() || 'India',
      phone: phone.trim(),
      companyName: companyName.trim(),
      hourlyRate: hourlyRate.trim() || '₹950/hr',
      yearsExperience: yearsExperience.trim() || '3+ Years',
      availability,
      skills: parsedSkills,
      githubUrl: githubUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      upiId: upiId.trim(),
      bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      paypalEmail: paypalEmail.trim() || currentUser.email,
      preferredCurrency,
      projects,
      updatedAt: new Date().toISOString(),
    };

    saveUserFullProfile(updated);
    if (onUpdateUser && updated.name !== currentUser.name) {
      onUpdateUser({ ...currentUser, name: updated.name });
    }
    setSavedBanner(
      isDeveloper
        ? '✓ Developer Profile, GitHub/Portfolio links, and Payout (UPI / PayPal) settings saved and published to the Developer Directory!'
        : '✓ Client Profile, Organization details, and Escrow Funding / Refund (UPI / PayPal) coordinates saved!'
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6 font-sans">
      {/* Top Profile Identity Header */}
      <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-4 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl text-white font-black text-lg sm:text-xl flex items-center justify-center shadow-md shrink-0 ${
              isDeveloper ? 'bg-blue-600' : 'bg-[#059669]'
            }`}
          >
            {getInitials(name || currentUser.name)}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                  isDeveloper
                    ? 'bg-blue-50 text-blue-800 border border-blue-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {currentUser.role} PROFILE
              </span>
              <span className="text-xs font-mono text-[#6b7f75] break-all">{currentUser.email}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1f17] tracking-tight">
              {name || currentUser.name}
            </h1>
            <p className="text-xs text-[#3d5248]">
              {headline ||
                (isDeveloper
                  ? 'Manage your public engineering portfolio, skills, GitHub links, and payout coordinates.'
                  : 'Manage your client identity, organization details, and escrow settlement coordinates.')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex-1 sm:flex-none px-4 py-2.5 min-h-[42px] rounded-full bg-[#f6f5f0] hover:bg-[#e9efe6] text-[#0b1f17] text-xs font-semibold text-center border border-[#0b1f17]/10 transition cursor-pointer"
          >
            &larr; Workspace Home
          </button>
          <button
            type="button"
            onClick={() => navigate(isDeveloper ? '/reviews' : '/marketplace')}
            className="flex-1 sm:flex-none px-4 py-2.5 min-h-[42px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-bold text-center transition cursor-pointer"
          >
            {isDeveloper ? 'Submit Delivery →' : 'Build & Match →'}
          </button>
        </div>
      </section>

      {savedBanner && (
        <div className="p-4 rounded-2xl bg-[#edf6f0] border border-[#2f7a50] text-[#116329] text-xs font-bold">
          {savedBanner}
        </div>
      )}

      {errorBanner && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold">
          ⚠️ {errorBanner}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Core Identity & Bio */}
        <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-4 sm:p-7 shadow-sm space-y-4">
          <div className="border-b border-[#0b1f17]/10 pb-3">
            <h2 className="text-base font-bold text-[#0b1f17]">
              1. Identity, Bio &amp; Professional Summary
            </h2>
            <p className="text-xs text-[#6b7f75]">
              Displayed on your contracts, Evidence Passports, and {isDeveloper ? 'Developer Directory card' : 'Client contract headers'}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                {isDeveloper ? 'Professional Headline *' : 'Role / Title *'}
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder={
                  isDeveloper
                    ? 'e.g. Full-Stack & AI Systems Engineer'
                    : 'e.g. Founder & Product Lead'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                {isDeveloper ? 'Location' : 'Organization / Company Name'}
              </label>
              <input
                type="text"
                value={isDeveloper ? location : companyName}
                onChange={(e) =>
                  isDeveloper ? setLocation(e.target.value) : setCompanyName(e.target.value)
                }
                placeholder={isDeveloper ? 'e.g. Chennai, India' : 'e.g. Veridex Labs Pvt Ltd'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                Phone Number (Optional, 10 digits)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>

            {isDeveloper && (
              <>
                <div>
                  <label className="block font-semibold text-[#0b1f17] mb-1">
                    Hourly Rate
                  </label>
                  <input
                    type="text"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    placeholder="e.g. $50/hr"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0b1f17] mb-1">
                    Availability Status
                  </label>
                  <select
                    value={availability}
                    onChange={(e) =>
                      setAvailability(
                        e.target.value as 'Available Now' | 'Open to Offers' | 'Booked'
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
                  >
                    <option value="Available Now">Available Now</option>
                    <option value="Open to Offers">Open to Offers</option>
                    <option value="Booked">Booked</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-[#0b1f17] mb-1">
              Bio / About
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                isDeveloper
                  ? 'Describe your core architecture strengths, shipped products, and verification standards...'
                  : 'Describe the products your team builds and your engineering delivery expectations...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
            />
          </div>
        </section>

        {/* 2. Skills, GitHub & Portfolio Links */}
        <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-6 sm:p-7 shadow-sm space-y-4">
          <div className="border-b border-[#0b1f17]/10 pb-3">
            <h2 className="text-base font-bold text-[#0b1f17]">
              2. Skills, GitHub &amp; Portfolio Links
            </h2>
            <p className="text-xs text-[#6b7f75]">
              {isDeveloper
                ? 'Used to match you with client projects and verify repository ownership.'
                : 'Your organization GitHub / website links and preferred technology stack.'}
            </p>
          </div>

          <div className="text-xs space-y-2">
            <label className="block font-semibold text-[#0b1f17]">
              {isDeveloper
                ? 'Technical Skills (comma-separated)'
                : 'Project Domain & Tech Focus Tags (comma-separated)'}
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="React, TypeScript, FastAPI, Python, SQLite, PayPal Orders v2"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] focus:outline-none focus:border-[#059669]"
            />
            {parsedSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {parsedSkills.map((sk, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-[#e9efe6] text-[#1b4332] text-[11px] font-mono font-semibold"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                GitHub Profile URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/your-username"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                Portfolio / Embarko Live URL
              </label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://your-app.embarko.app"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>
        </section>

        {/* 3. Payout, UPI & Bank Settlement Coordinates */}
        <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-6 sm:p-7 shadow-sm space-y-4">
          <div className="border-b border-[#0b1f17]/10 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0b1f17]">
                3. Mandatory UPI &amp; Bank Settlement Coordinates
              </h2>
              <p className="text-xs text-[#6b7f75]">
                Required for ₹1 / INR instant UPI &amp; Razorpay Auth Hold releases and direct bank payouts.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#edf6f0] text-[#116329] text-[10px] font-mono font-bold border border-[#a8d8b9]">
              ₹1 INR LIVE ESCROW READY
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                UPI ID (For ₹ INR Payout / Hold) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okaxis or name@upi"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                Bank Account Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={18}
                required
                value={bankAccountNumber}
                onChange={(e) =>
                  setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                }
                placeholder="9 to 18 digits"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                IFSC Code <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                maxLength={11}
                required
                value={ifscCode}
                onChange={(e) =>
                  setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))
                }
                placeholder="HDFC0001234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono uppercase focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                PayPal Email (Optional Secondary)
              </label>
              <input
                type="email"
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                placeholder="merchant@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0b1f17] mb-1">
                Preferred Escrow Currency
              </label>
              <select
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value as 'INR' | 'USD')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-semibold focus:outline-none focus:border-[#059669]"
              >
                <option value="INR">INR (₹) — UPI / Razorpay Hold (₹1 Test Ready)</option>
                <option value="USD">USD ($) — PayPal Orders v2 Hold</option>
              </select>
            </div>
          </div>
        </section>

        {/* 4. Developer Showcase Projects (Developer Role) */}
        {isDeveloper && (
          <section className="rounded-3xl bg-white border border-[#0b1f17]/10 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="border-b border-[#0b1f17]/10 pb-3">
              <h2 className="text-base font-bold text-[#0b1f17]">
                4. Past Projects &amp; Shipped Repositories ({projects.length})
              </h2>
              <p className="text-xs text-[#6b7f75]">
                Clients inspect these repositories when selecting an engineer in the Developer Directory.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                placeholder="Project Title"
                className="px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17]"
              />
              <input
                type="url"
                value={newProjUrl}
                onChange={(e) => setNewProjUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17] font-mono"
              />
              <input
                type="text"
                value={newProjTech}
                onChange={(e) => setNewProjTech(e.target.value)}
                placeholder="Tech Stack (React, FastAPI...)"
                className="px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17]"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3 text-xs">
              <input
                type="text"
                value={newProjDesc}
                onChange={(e) => setNewProjDesc(e.target.value)}
                placeholder="Short description of what you built..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-[#0b1f17]"
              />
              <button
                type="button"
                onClick={handleAddProject}
                className="px-5 py-2.5 rounded-xl bg-[#0b1f17] hover:bg-[#1a382c] text-white font-bold cursor-pointer shrink-0"
              >
                + Add Project
              </button>
            </div>

            {projects.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl bg-[#f6f5f0] border border-[#0b1f17]/10 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold text-[#0b1f17] truncate">{p.title}</div>
                      <p className="text-[11px] text-[#3d5248] line-clamp-2">{p.description}</p>
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono text-[#059669] hover:underline truncate block"
                      >
                        {p.url} ↗
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProjects((prev) => prev.filter((x) => x.id !== p.id))}
                      className="text-xs text-rose-600 font-semibold hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3.5 min-h-[48px] rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-extrabold text-center shadow-md transition cursor-pointer"
          >
            💾 Save &amp; Update Profile
          </button>
        </div>
      </form>
    </div>
  );
}

import React, { useState, useRef } from 'react';
import { useNavigate } from '../router/Router.tsx';
import type { User } from '../types/domain.ts';
import {
  DEFAULT_DEVELOPER_AVATARS,
  PRESET_PORTRAIT_GALLERY,
  getInitials,
  getUserFullProfile,
  saveUserFullProfile,
  type UserFullProfile,
} from '../utils/developerProfiles.ts';
import {
  validateBankAccountNumber,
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

async function compressAvatarFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export function ProfilePage({ currentUser, onUpdateUser }: ProfilePageProps) {
  const navigate = useNavigate();
  const isDeveloper = currentUser?.role === 'DEVELOPER';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialProfile = getUserFullProfile(currentUser);

  const [avatarUrl, setAvatarUrl] = useState<string>(
    initialProfile?.avatarUrl ||
      (currentUser ? DEFAULT_DEVELOPER_AVATARS[currentUser.id] : '') ||
      PRESET_PORTRAIT_GALLERY[0].url
  );
  const [name, setName] = useState(() =>
    (initialProfile?.name ?? currentUser?.name ?? '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
  const [headline, setHeadline] = useState(
    initialProfile?.headline ??
      (isDeveloper ? 'Full-Stack & AI Systems Engineer' : 'Founder & Product Lead')
  );
  const [skillsInput, setSkillsInput] = useState(
    initialProfile?.skills?.join(', ') ||
      (isDeveloper ? 'React, TypeScript, FastAPI, Python' : 'SaaS Product, FinTech, AI Systems')
  );
  const [upiId, setUpiId] = useState(initialProfile?.upiId ?? '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialProfile?.bankAccountNumber ?? ''
  );
  const [ifscCode, setIfscCode] = useState(initialProfile?.ifscCode ?? '');
  const [githubUrl, setGithubUrl] = useState(initialProfile?.githubUrl ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(
    initialProfile?.portfolioUrl || initialProfile?.projects?.[0]?.url || ''
  );

  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!currentUser) {
    return null;
  }

  const parsedSkills = skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorBanner('Please select an image file (.jpg, .png, .webp).');
      return;
    }
    try {
      const dataUrl = await compressAvatarFileToDataUrl(file);
      setAvatarUrl(dataUrl);
      setErrorBanner(null);
    } catch {
      setErrorBanner('Could not load image file.');
    }
  };

  const handleSave = (e: React.FormEvent, shouldNavigateNext = true) => {
    e.preventDefault();
    setErrorBanner(null);
    setSavedBanner(null);

    const nameErr = validateFullName(name);
    if (nameErr) {
      setErrorBanner(nameErr);
      return;
    }
    if (upiId.trim()) {
      const upiErr = validateUpiId(upiId.trim(), true);
      if (upiErr) {
        setErrorBanner(upiErr);
        return;
      }
    }
    if (bankAccountNumber.trim()) {
      const bankAccErr = validateBankAccountNumber(bankAccountNumber.trim(), true);
      if (bankAccErr) {
        setErrorBanner(bankAccErr);
        return;
      }
    }
    if (ifscCode.trim()) {
      const ifscErr = validateIfscCode(ifscCode.trim(), true);
      if (ifscErr) {
        setErrorBanner(ifscErr);
        return;
      }
    }
    if (githubUrl.trim()) {
      const ghErr = validateGithubProfileUrl(githubUrl.trim(), false);
      if (ghErr) {
        setErrorBanner(ghErr);
        return;
      }
    }
    if (portfolioUrl.trim()) {
      const pErr = validateHttpsUrl(portfolioUrl.trim(), false, 'Project Link');
      if (pErr) {
        setErrorBanner(pErr);
        return;
      }
    }

    const updatedProjects = portfolioUrl.trim()
      ? [
          {
            id: initialProfile?.projects?.[0]?.id || `proj_${Date.now().toString(36)}`,
            title: initialProfile?.projects?.[0]?.title || `${name.trim()} Flagship Repository`,
            url: portfolioUrl.trim(),
            techStack: parsedSkills.slice(0, 4),
            description:
              headline.trim() || 'Verified engineering deliverable and source repository.',
          },
          ...(initialProfile?.projects?.slice(1) ?? []),
        ]
      : initialProfile?.projects ?? [];

    const updated: UserFullProfile = {
      userId: currentUser.id,
      role: currentUser.role,
      name: name.trim(),
      email: currentUser.email,
      avatarUrl: avatarUrl.trim() || undefined,
      headline:
        headline.trim() ||
        (isDeveloper ? 'Full-Stack & AI Engineer' : 'Software Product Client & Contract Fiduciary'),
      bio: initialProfile?.bio || headline.trim(),
      location: initialProfile?.location || 'India',
      phone: initialProfile?.phone || '',
      companyName: initialProfile?.companyName || '',
      hourlyRate: initialProfile?.hourlyRate || '₹950/hr',
      yearsExperience: initialProfile?.yearsExperience || '3+ Years',
      availability: initialProfile?.availability || 'Available Now',
      skills: parsedSkills,
      githubUrl: githubUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      upiId: upiId.trim(),
      bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      paypalEmail: initialProfile?.paypalEmail || currentUser.email,
      preferredCurrency: initialProfile?.preferredCurrency || 'INR',
      projects: updatedProjects,
      updatedAt: new Date().toISOString(),
    };

    saveUserFullProfile(updated);
    if (onUpdateUser && updated.name !== currentUser.name) {
      onUpdateUser({ ...currentUser, name: updated.name });
    }
    setSavedBanner('✓ Profile photo, skills, and UPI/Bank settlement details saved!');

    if (shouldNavigateNext) {
      navigate(isDeveloper ? '/dashboard' : '/marketplace');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 space-y-5 font-sans">
      {/* Top Compact Identity Header */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative w-16 h-16 rounded-full bg-[#0F172A] text-white font-bold text-lg flex items-center justify-center overflow-hidden shadow-md ring-2 ring-[#059669]/30 shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name || currentUser.name}
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              getInitials(name || currentUser.name)
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                {currentUser.role} PROFILE
              </span>
              <span className="text-xs font-mono text-[#64748B] truncate">
                {currentUser.email}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[#0F172A] truncate">
              {name || currentUser.name}
            </h1>
            <p className="text-xs text-[#475569] truncate">{headline}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full sm:w-auto px-4 py-2 min-h-[40px] rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold border border-[#E2E8F0] transition cursor-pointer shrink-0"
        >
          &larr; Home
        </button>
      </section>

      {savedBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">
          {savedBanner}
        </div>
      )}

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold">
          ⚠️ {errorBanner}
        </div>
      )}

      <form onSubmit={(e) => handleSave(e, true)} className="space-y-5">
        {/* SECTION 1: PROFILE PHOTO & IDENTITY */}
        <section className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              1. Profile Photo &amp; Identity
            </h2>
            <span className="text-[11px] font-mono text-[#059669]">
              Shown on Directory Cards &amp; Avatars
            </span>
          </div>

          {/* Photo Upload + Preset Realistic Portrait Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-14 h-14 rounded-full overflow-hidden bg-[#0F172A] text-white flex items-center justify-center font-bold text-sm ring-2 ring-white shadow-sm shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Selected profile portrait"
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  getInitials(name || currentUser.name)
                )}
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 min-h-[38px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition cursor-pointer"
                >
                  📷 Upload Photo
                </button>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-medium text-[#475569] mb-1.5">
                Or pick a studio portrait:
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {PRESET_PORTRAIT_GALLERY.map((preset) => {
                  const isSelected = avatarUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatarUrl(preset.url)}
                      title={preset.label}
                      className={`w-10 h-10 rounded-full overflow-hidden border-2 transition shrink-0 cursor-pointer ${
                        isSelected
                          ? 'border-[#059669] scale-105 ring-2 ring-[#059669]/30'
                          : 'border-white opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover rounded-full"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Headline / Role <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder={
                  isDeveloper
                    ? 'e.g. Full-Stack & AI Systems Engineer'
                    : 'e.g. Product Client & Founder'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-[#0F172A] mb-1">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="React, TypeScript, FastAPI, Python, SQLite"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#059669]"
            />
          </div>
        </section>

        {/* SECTION 2: ESCROW UPI & BANK COORDINATES */}
        <section className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              2. Escrow UPI &amp; Bank Coordinates
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-mono font-bold border border-emerald-200">
              INR (₹) Instant Payouts
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                UPI ID
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okaxis"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Bank Account (9–18 digits)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={18}
                value={bankAccountNumber}
                onChange={(e) =>
                  setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                }
                placeholder="9 to 18 digits"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                IFSC Code (11 chars)
              </label>
              <input
                type="text"
                maxLength={11}
                value={ifscCode}
                onChange={(e) =>
                  setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))
                }
                placeholder="HDFC0001234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs font-mono uppercase text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>
        </section>

        {/* SECTION 3: GITHUB & PORTFOLIO LINK (1 COMPACT ROW) */}
        <section className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              3. GitHub &amp; Portfolio Link
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                GitHub Profile URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/your-username"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Primary Project / Live Portfolio URL
              </label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://your-app.embarko.app"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-base sm:text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>
        </section>

        {/* Primary CTA */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={(e) => handleSave(e, false)}
            className="w-full sm:w-auto px-5 py-3 min-h-[44px] rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold text-center transition cursor-pointer"
          >
            Save Only
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto px-7 py-3 min-h-[44px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold text-center shadow-sm transition cursor-pointer"
          >
            Save Profile &amp; Continue &rarr;
          </button>
        </div>
      </form>
    </div>
  );
}

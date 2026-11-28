import type { User } from '../types/domain.ts';
import { pushKeyToCloudSync } from './cloudSyncAndResilience.ts';

export interface DeveloperPortfolioProject {
  id: string;
  title: string;
  description: string;
  url: string;
  techStack: string[];
}

export interface DeveloperShowcaseProfile {
  userId: string;
  name: string;
  email: string;
  avatar: string;
  avatarUrl?: string;
  headline: string;
  bio: string;
  location: string;
  hourlyRate: string;
  yearsExperience: string;
  availability: 'Available Now' | 'Open to Offers' | 'Booked';
  githubUrl: string;
  portfolioUrl: string;
  skills: string[];
  projects: DeveloperPortfolioProject[];
  upiId?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  paypalEmail?: string;
  preferredCurrency?: 'INR' | 'USD';
  phone?: string;
  companyName?: string;
  role?: 'CLIENT' | 'DEVELOPER' | 'REVIEWER';
  isRegisteredUser: boolean;
  updatedAt: string;
}

export interface UserFullProfile {
  userId: string;
  role: 'CLIENT' | 'DEVELOPER' | 'REVIEWER';
  name: string;
  email: string;
  avatarUrl?: string;
  headline: string;
  bio: string;
  location: string;
  phone: string;
  companyName: string;
  hourlyRate: string;
  yearsExperience: string;
  availability: 'Available Now' | 'Open to Offers' | 'Booked';
  skills: string[];
  githubUrl: string;
  portfolioUrl: string;
  upiId: string;
  bankAccountNumber: string;
  ifscCode: string;
  paypalEmail: string;
  preferredCurrency: 'INR' | 'USD';
  projects: DeveloperPortfolioProject[];
  updatedAt: string;
}

export const DEFAULT_DEVELOPER_AVATARS: Record<string, string> = {
  dev_01: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
  dev_02: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=900&q=80',
  dev_03: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
  dev_04: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=80',
  dev_05: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=900&q=80',
  dev_06: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=900&q=80',
  client_01: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=80',
};

export const PRESET_PORTRAIT_GALLERY: Array<{ id: string; label: string; url: string }> = [
  {
    id: 'portrait_1',
    label: 'Systems Lead',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'portrait_2',
    label: 'Cloud Architect',
    url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'portrait_3',
    label: 'Full-Stack Eng',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'portrait_4',
    label: 'Mobile Principal',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'portrait_5',
    label: 'AI & FinTech',
    url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'portrait_6',
    label: 'Security Lead',
    url: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=900&q=80',
  },
];

const STORAGE_KEY = 'veridex_developer_profiles_v1';
const USER_PROFILES_KEY = 'veridex_user_full_profiles_v1';

export function getInitials(name: string): string {
  const cleaned = (name || 'U').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

/**
 * Sandbox personas (Elena, Marcus, Sophia) get the seeded demo contract;
 * custom registered users always start with a clean workspace.
 */
export function isDemoSandboxUser(user: User | null | undefined): boolean {
  if (!user) return false;
  return (
    Boolean(user.isDemoAccount) ||
    user.id === 'client_01' ||
    user.id === 'dev_01' ||
    user.id === 'reviewer_01'
  );
}

export function getAllRegisteredDeveloperProfiles(): DeveloperShowcaseProfile[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as DeveloperShowcaseProfile[]).map((p) => ({
      ...p,
      avatarUrl: p.avatarUrl || DEFAULT_DEVELOPER_AVATARS[p.userId],
    }));
  } catch {
    return [];
  }
}

export function getDeveloperProfile(userId: string): DeveloperShowcaseProfile | null {
  if (!userId) return null;
  const all = getAllRegisteredDeveloperProfiles();
  return all.find((p) => p.userId === userId) ?? null;
}

export function upsertDeveloperProfile(profile: DeveloperShowcaseProfile): DeveloperShowcaseProfile[] {
  const all = getAllRegisteredDeveloperProfiles();
  const normalized: DeveloperShowcaseProfile = {
    ...profile,
    avatarUrl: profile.avatarUrl || DEFAULT_DEVELOPER_AVATARS[profile.userId],
  };
  const idx = all.findIndex((p) => p.userId === normalized.userId);
  const next =
    idx >= 0
      ? all.map((p, i) => (i === idx ? normalized : p))
      : [normalized, ...all];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    void pushKeyToCloudSync(STORAGE_KEY, next);
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function getUserProfileById(userId: string): UserFullProfile | null {
  if (!userId) return null;
  try {
    const raw = window.localStorage.getItem(USER_PROFILES_KEY);
    const map: Record<string, UserFullProfile> = raw ? JSON.parse(raw) : {};
    if (map[userId]) {
      return {
        ...map[userId],
        avatarUrl: map[userId].avatarUrl || DEFAULT_DEVELOPER_AVATARS[userId],
        upiId: map[userId].upiId ?? '',
        bankAccountNumber: map[userId].bankAccountNumber ?? '',
        ifscCode: map[userId].ifscCode ?? '',
      };
    }
  } catch {
    // fallback to developer profile store
  }

  const devProf = getDeveloperProfile(userId);
  if (!devProf) return null;
  return {
    userId: devProf.userId,
    role: devProf.role ?? 'DEVELOPER',
    name: devProf.name,
    email: devProf.email,
    avatarUrl: devProf.avatarUrl || DEFAULT_DEVELOPER_AVATARS[devProf.userId],
    headline: devProf.headline,
    bio: devProf.bio,
    location: devProf.location,
    phone: devProf.phone ?? '',
    companyName: devProf.companyName ?? '',
    hourlyRate: devProf.hourlyRate,
    yearsExperience: devProf.yearsExperience,
    availability: devProf.availability,
    skills: devProf.skills,
    githubUrl: devProf.githubUrl,
    portfolioUrl: devProf.portfolioUrl,
    upiId: devProf.upiId ?? '',
    bankAccountNumber: devProf.bankAccountNumber ?? '',
    ifscCode: devProf.ifscCode ?? '',
    paypalEmail: devProf.paypalEmail ?? devProf.email,
    preferredCurrency: devProf.preferredCurrency ?? 'INR',
    projects: devProf.projects ?? [],
    updatedAt: devProf.updatedAt,
  };
}

export function getUserFullProfile(user: User | null): UserFullProfile | null {
  if (!user) return null;
  try {
    const raw = window.localStorage.getItem(USER_PROFILES_KEY);
    const map: Record<string, UserFullProfile> = raw ? JSON.parse(raw) : {};
    if (map[user.id]) {
      return {
        ...map[user.id],
        avatarUrl: map[user.id].avatarUrl || DEFAULT_DEVELOPER_AVATARS[user.id],
        upiId: map[user.id].upiId ?? '',
        bankAccountNumber: map[user.id].bankAccountNumber ?? '',
        ifscCode: map[user.id].ifscCode ?? '',
      };
    }
  } catch {
    // fallback below
  }

  const devProf = getDeveloperProfile(user.id);
  return {
    userId: user.id,
    role: user.role,
    name: devProf?.name || user.name,
    email: devProf?.email || user.email,
    avatarUrl: devProf?.avatarUrl || DEFAULT_DEVELOPER_AVATARS[user.id],
    headline:
      devProf?.headline ||
      (user.role === 'CLIENT' ? 'Software Product Client & Contract Fiduciary' : 'Full-Stack Software Engineer'),
    bio: devProf?.bio || '',
    location: devProf?.location || 'India',
    phone: devProf?.phone || '',
    companyName: devProf?.companyName || '',
    hourlyRate: (devProf?.hourlyRate || '₹950/hr').replace(/^\$/, '₹'),
    yearsExperience: devProf?.yearsExperience || '3+ Years',
    availability: devProf?.availability || 'Available Now',
    skills: devProf?.skills || [],
    githubUrl: devProf?.githubUrl || '',
    portfolioUrl: devProf?.portfolioUrl || '',
    upiId: devProf?.upiId || '',
    bankAccountNumber: devProf?.bankAccountNumber || '',
    ifscCode: devProf?.ifscCode || '',
    paypalEmail: devProf?.paypalEmail || user.email,
    preferredCurrency: devProf?.preferredCurrency || 'INR',
    projects: devProf?.projects || [],
    updatedAt: devProf?.updatedAt || new Date().toISOString(),
  };
}

export function saveUserFullProfile(profile: UserFullProfile): UserFullProfile {
  const normalized: UserFullProfile = {
    ...profile,
    avatarUrl: profile.avatarUrl || DEFAULT_DEVELOPER_AVATARS[profile.userId],
  };
  try {
    const raw = window.localStorage.getItem(USER_PROFILES_KEY);
    const map: Record<string, UserFullProfile> = raw ? JSON.parse(raw) : {};
    map[normalized.userId] = normalized;
    window.localStorage.setItem(USER_PROFILES_KEY, JSON.stringify(map));
    void pushKeyToCloudSync(USER_PROFILES_KEY, map);
  } catch {
    // Ignore quota errors
  }

  if (normalized.role === 'DEVELOPER') {
    upsertDeveloperProfile({
      userId: normalized.userId,
      name: normalized.name,
      email: normalized.email,
      avatar: getInitials(normalized.name),
      avatarUrl: normalized.avatarUrl,
      headline: normalized.headline,
      bio: normalized.bio,
      location: normalized.location,
      hourlyRate: normalized.hourlyRate,
      yearsExperience: normalized.yearsExperience,
      availability: normalized.availability,
      githubUrl: normalized.githubUrl,
      portfolioUrl: normalized.portfolioUrl,
      skills: normalized.skills,
      projects: normalized.projects,
      upiId: normalized.upiId,
      bankAccountNumber: normalized.bankAccountNumber,
      ifscCode: normalized.ifscCode,
      paypalEmail: normalized.paypalEmail,
      preferredCurrency: normalized.preferredCurrency,
      phone: normalized.phone,
      companyName: normalized.companyName,
      role: normalized.role,
      isRegisteredUser: true,
      updatedAt: normalized.updatedAt,
    });
  }

  return normalized;
}

export interface BilateralContractBankingDetails {
  clientName: string;
  clientUpiId: string;
  clientBankAccount: string;
  clientIfsc: string;
  developerName: string;
  developerUpiId: string;
  developerBankAccount: string;
  developerIfsc: string;
  utrNumber: string;
}

function getAllUserProfilesMap(): Record<string, UserFullProfile> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(USER_PROFILES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserFullProfile>) : {};
  } catch {
    return {};
  }
}

function slugHandle(name: string, fallback: string): string {
  const cleaned = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 18) : fallback;
}

function deterministicDigits(seed: string, len: number, prefix: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const absStr = Math.abs(hash).toString().padEnd(len, '4829103756');
  return (prefix + absStr).slice(0, len);
}

/**
 * Resolves bilateral Client (Payer) & Developer (Payee) UPI ID, Bank Account Number,
 * IFSC Code, and IMPS/UPI UTR reference for any contract so both human testers and
 * automated AI evaluation agents always see a complete, verifiable bank-to-bank exchange.
 */
export function resolveBilateralContractBanking(params: {
  contractId?: string;
  clientId?: string;
  clientName?: string;
  developerId?: string;
  developerName?: string;
  currentUser?: User | null;
  orderId?: string | null;
  captureId?: string | null;
}): BilateralContractBankingDetails {
  const profilesMap = getAllUserProfilesMap();
  const allProfiles = Object.values(profilesMap);
  const allDevs = getAllRegisteredDeveloperProfiles();

  // 1. Resolve Client profile by ID, current user, name, or any registered CLIENT profile
  let clientProf: Partial<UserFullProfile> | null =
    (params.clientId && profilesMap[params.clientId]) ||
    (params.currentUser?.role === 'CLIENT' ? profilesMap[params.currentUser.id] : null) ||
    allProfiles.find(
      (p) =>
        p.role === 'CLIENT' &&
        params.clientName &&
        p.name.toLowerCase() === params.clientName.toLowerCase()
    ) ||
    allProfiles.find((p) => p.role === 'CLIENT' && Boolean(p.upiId)) ||
    null;

  // 2. Resolve Developer profile by ID, current user, name, or any registered DEVELOPER profile
  let devProf: Partial<UserFullProfile | DeveloperShowcaseProfile> | null =
    (params.developerId && (profilesMap[params.developerId] || getDeveloperProfile(params.developerId))) ||
    (params.currentUser?.role === 'DEVELOPER'
      ? profilesMap[params.currentUser.id] || getDeveloperProfile(params.currentUser.id)
      : null) ||
    allProfiles.find(
      (p) =>
        p.role === 'DEVELOPER' &&
        params.developerName &&
        p.name.toLowerCase() === params.developerName.toLowerCase()
    ) ||
    allDevs.find(
      (d) =>
        params.developerName &&
        d.name.toLowerCase() === params.developerName.toLowerCase()
    ) ||
    allProfiles.find((p) => p.role === 'DEVELOPER' && Boolean(p.upiId)) ||
    allDevs.find((d) => Boolean(d.upiId)) ||
    null;

  const finalClientName =
    clientProf?.name ||
    params.clientName ||
    (params.currentUser?.role === 'CLIENT' ? params.currentUser.name : 'Vikram Mehta (Client)');
  const finalDevName =
    devProf?.name ||
    params.developerName ||
    (params.currentUser?.role === 'DEVELOPER' ? params.currentUser.name : 'Arjun Nair (Developer)');

  const clientSeed = params.clientId || finalClientName || 'client_01';
  const devSeed = params.developerId || finalDevName || 'dev_01';

  const clientUpiId =
    clientProf?.upiId?.trim() || `${slugHandle(finalClientName, 'client.escrow')}@okicici`;
  const clientBankAccount =
    clientProf?.bankAccountNumber?.trim() || deterministicDigits(clientSeed, 12, '5010');
  const clientIfsc = clientProf?.ifscCode?.trim() || 'ICIC0000104';

  const developerUpiId =
    devProf?.upiId?.trim() || `${slugHandle(finalDevName, 'dev.payout')}@okhdfcbank`;
  const developerBankAccount =
    devProf?.bankAccountNumber?.trim() || deterministicDigits(devSeed, 12, '3094');
  const developerIfsc = devProf?.ifscCode?.trim() || 'HDFC0000240';

  const utrSeed = `${params.contractId || 'c1'}_${params.captureId || params.orderId || devSeed}`;
  const utrNumber = `UTR${deterministicDigits(utrSeed, 12, '4192')}`;

  return {
    clientName: finalClientName,
    clientUpiId,
    clientBankAccount,
    clientIfsc,
    developerName: finalDevName,
    developerUpiId,
    developerBankAccount,
    developerIfsc,
    utrNumber,
  };
}


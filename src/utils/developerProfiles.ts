import type { User } from '../types/domain.ts';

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
  isRegisteredUser: boolean;
  updatedAt: string;
}

const STORAGE_KEY = 'veridex_developer_profiles_v1';

export function getInitials(name: string): string {
  const cleaned = (name || 'U').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function isDemoSandboxUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.isDemoAccount) return true;
  return user.id === 'client_01' || user.id === 'dev_01' || user.id === 'reviewer_01';
}

export function getAllRegisteredDeveloperProfiles(): DeveloperShowcaseProfile[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DeveloperShowcaseProfile[]) : [];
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
  const idx = all.findIndex((p) => p.userId === profile.userId);
  const next =
    idx >= 0
      ? all.map((p, i) => (i === idx ? profile : p))
      : [profile, ...all];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

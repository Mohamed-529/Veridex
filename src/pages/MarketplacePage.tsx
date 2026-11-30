import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from '../router/Router.tsx';
import type { User, Contract, PayPalTransactionRecord } from '../types/domain.ts';
import { apiUrl } from '../utils/apiClient.ts';
import { DeveloperFullProfileModal } from '../components/marketplace/DeveloperFullProfileModal.tsx';
import { DeveloperAccordionShowcase } from '../components/marketplace/DeveloperAccordionShowcase.tsx';
import {
  DEFAULT_DEVELOPER_AVATARS,
  getAllRegisteredDeveloperProfiles,
  getDeveloperProfile,
  getInitials,
  getUserProfileById,
  isDemoSandboxUser,
  type DeveloperShowcaseProfile,
} from '../utils/developerProfiles.ts';
import {
  getContractPartyNames,
  getLocalMilestoneState,
  saveLocalContract,
} from '../utils/localWorkflowStore.ts';
import {
  generateFunctionalMilestonesForPrompt,
  getMilestoneLayerBadge,
  maskBankAccountNumber,
  validateHttpsUrl,
  validateMeaningfulText,
  type MilestoneDeliveryMode,
} from '../utils/inputValidation.ts';
import { UpiEscrowVaultModal } from '../components/payments/UpiEscrowVaultModal.tsx';
import {
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
} from '../utils/escrowVault.ts';

interface DeveloperProfile {
  id: string;
  name: string;
  title: string;
  avatar: string;
  proofScore: number;
  completedMilestones: number;
  testPassRate: number;
  avgDeliveryDelayHours: number;
  skills: string[];
  hourlyRateEquivalent: string;
  bio: string;
  verifiedBadges: string[];
  githubUser: string;
  activeContracts: number;
}

interface GeneratedSpec {
  title: string;
  summary: string;
  techStack: string[];
  baseTotalUsd: number;
  estimatedTotalUsd: number;
  milestones: Array<{
    sequenceOrder: number;
    title: string;
    description: string;
    agreedAmountUsd: number;
    estimatedDays: number;
    acceptanceCriteria: Array<{
      id: string;
      title: string;
      requiredProofType: 'PULL_REQUEST' | 'CI_TESTS' | 'SECURITY_SCAN';
    }>;
  }>;
}

const VETTED_DEVELOPERS: DeveloperProfile[] = [
  {
    id: 'dev_01',
    name: 'Marcus Chen',
    title: 'Senior Systems & Security Engineer',
    avatar: 'MC',
    proofScore: 98,
    completedMilestones: 14,
    testPassRate: 99.4,
    avgDeliveryDelayHours: 0,
    skills: ['TypeScript', 'Node.js', 'OAuth2', 'SQLite', 'Cryptographic Hashing'],
    hourlyRateEquivalent: '₹950/hr',
    bio: 'Specializes in verifiable APIs, fintech ledgers, and zero-trust backend infrastructure.',
    verifiedBadges: ['SLSA Level 2 Certified', '0 Critical CVEs', '100% Payout Rate'],
    githubUser: 'marcus-chen-dev',
    activeContracts: 0,
  },
  {
    id: 'dev_02',
    name: 'Aisha Patel',
    title: 'Distributed Cloud & AI Architect',
    avatar: 'AP',
    proofScore: 96,
    completedMilestones: 9,
    testPassRate: 98.1,
    avgDeliveryDelayHours: 4,
    skills: ['Python', 'FastAPI', 'Gemini AI', 'PostgreSQL', 'Docker', 'Kubernetes'],
    hourlyRateEquivalent: '₹1,100/hr',
    bio: 'Builds production-grade multi-agent LLM systems and high-throughput vector pipelines.',
    verifiedBadges: ['AI Safety Audit Passed', 'CI/CD Rigor 99%', 'SOC2 Compliant Code'],
    githubUser: 'aisha-cloud',
    activeContracts: 0,
  },
  {
    id: 'dev_03',
    name: 'Liam Vance',
    title: 'Full-Stack & Interactive UI Engineer',
    avatar: 'LV',
    proofScore: 94,
    completedMilestones: 11,
    testPassRate: 97.5,
    avgDeliveryDelayHours: 8,
    skills: ['React', 'TypeScript', 'TailwindCSS', 'Vite', 'State Machines'],
    hourlyRateEquivalent: '₹850/hr',
    bio: 'Crafts ultra-responsive, accessible web applications with pixel-perfect design systems.',
    verifiedBadges: ['WCAG AA Verified', 'Zero-Regression Record', 'Speed Index < 1.2s'],
    githubUser: 'liamvance-ui',
    activeContracts: 0,
  },
  {
    id: 'dev_04',
    name: 'Karthik Subramanian',
    title: 'Principal Mobile & React Native Architect',
    avatar: 'KS',
    proofScore: 99,
    completedMilestones: 16,
    testPassRate: 99.6,
    avgDeliveryDelayHours: 0,
    skills: ['React Native', 'Expo', 'TypeScript', 'Node.js', 'Razorpay SDK'],
    hourlyRateEquivalent: '₹900/hr',
    bio: 'Builds production travel, flight booking, and real-time mobile apps with buttery 60fps UI and rock-solid payment flows.',
    verifiedBadges: ['Chennai, India', '100% On-Time', 'Mobile Specialist'],
    githubUser: 'karthik-subramanian',
    activeContracts: 0,
  },
  {
    id: 'dev_05',
    name: 'Ananya Natarajan',
    title: 'AI & FinTech Systems Engineer',
    avatar: 'AN',
    proofScore: 97,
    completedMilestones: 12,
    testPassRate: 98.9,
    avgDeliveryDelayHours: 1,
    skills: ['Python', 'TypeScript', 'Gemini AI', 'PostgreSQL', 'Security Audits'],
    hourlyRateEquivalent: '₹1,050/hr',
    bio: 'Specializes in multi-agent AI workflows, automated code verification pipelines, and compliant payment settlement backends.',
    verifiedBadges: ['Madurai / Bengaluru', 'AI Verification Lead', '0 Critical CVEs'],
    githubUser: 'ananya-natarajan',
    activeContracts: 0,
  },
  {
    id: 'dev_06',
    name: 'Praveen Rajendran',
    title: 'Full-Stack Cloud & Security Engineer',
    avatar: 'PR',
    proofScore: 95,
    completedMilestones: 10,
    testPassRate: 98.2,
    avgDeliveryDelayHours: 2,
    skills: ['React', 'Next.js', 'Node.js', 'SQLite', 'Docker'],
    hourlyRateEquivalent: '₹880/hr',
    bio: 'Delivers fast, clean full-stack web platforms and secure APIs with thorough automated test suites and zero-downtime deploys.',
    verifiedBadges: ['Coimbatore, India', 'Cloud Native', 'Full-Stack Verified'],
    githubUser: 'praveen-rajendran',
    activeContracts: 0,
  },
];

type IntakeOptionTab = 'IDEA' | 'FILE';

export function MarketplacePage({
  token,
  currentUser,
  contracts,
  selectedContractId,
  onSelectContract,
  onAssignDeveloper,
  onFreezeEscrowHold,
  onRefreshData,
}: {
  token: string;
  currentUser?: User | null;
  contracts?: Contract[];
  selectedContractId?: string;
  onSelectContract?: (id: string) => void;
  onAssignDeveloper?: (
    contractId: string,
    developerId: string,
    developerName: string
  ) => Promise<void> | void;
  onFreezeEscrowHold?: (
    contractId?: string,
    milestoneId?: string,
    overrideAmountCents?: number,
    options?: { holdUtr?: string; simulated?: boolean }
  ) => Promise<PayPalTransactionRecord | null>;
  onRefreshData?: () => void;
}) {
  const navigate = useNavigate();
  const isDeveloper = currentUser?.role === 'DEVELOPER';
  const isDemoUser = isDemoSandboxUser(currentUser);

  // Check if Client has an active unassigned project (Assign Developer Later flow)
  const unassignedContract =
    !isDeveloper && contracts
      ? contracts.find(
          (c) => c.id === selectedContractId && c.developerId === 'unassigned_open_bidding'
        ) ??
        contracts.find((c) => c.developerId === 'unassigned_open_bidding') ??
        null
      : null;

  // Step 1 Client Intake Options: 3 clean choices
  const [intakeTab, setIntakeTab] = useState<IntakeOptionTab>('IDEA');
  const [promptInput, setPromptInput] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileText, setUploadedFileText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [figmaUrl, setFigmaUrl] = useState('');
  const [referenceWebsiteUrl, setReferenceWebsiteUrl] = useState('');
  const [githubRepoUrl, setGithubRepoUrl] = useState('');

  const [deliveryMode, setDeliveryMode] = useState<MilestoneDeliveryMode>('EXISTING_CODEBASE');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSpec, setGeneratedSpec] = useState<GeneratedSpec | null>(null);
  const [specInputError, setSpecInputError] = useState<string | null>(null);
  const [pendingScopeSuggestion, setPendingScopeSuggestion] = useState<{
    originalPrompt: string;
    detectedUrls: string[];
    missingLayers: string[];
    suggestedFullPrompt: string;
  } | null>(null);

  // Developer Directory Selection & Confirmation Lock
  const [hasPickedDeveloper, setHasPickedDeveloper] = useState(false);
  const [selectedDeveloper, setSelectedDeveloper] = useState<DeveloperProfile>(VETTED_DEVELOPERS[0]);
  const [fullScreenProfile, setFullScreenProfile] = useState<DeveloperShowcaseProfile | null>(null);
  const [registeredDevProfiles, setRegisteredDevProfiles] = useState<DeveloperShowcaseProfile[]>(() =>
    getAllRegisteredDeveloperProfiles()
  );

  const [contractCreationLoading, setContractCreationLoading] = useState(false);
  const [contractCreationError, setContractCreationError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [escrowFreezing, setEscrowFreezing] = useState(false);
  const [frozenEscrowTx, setFrozenEscrowTx] = useState<PayPalTransactionRecord | null>(null);
  const [frozenHoldUtr, setFrozenHoldUtr] = useState<string | null>(null);
  const [holdVaultModalAmountCents, setHoldVaultModalAmountCents] = useState<number | null>(null);
  const [confirmedContractInfo, setConfirmedContractInfo] = useState<{
    id: string;
    firstMilestoneId: string;
    firstMilestoneAmountCents: number;
    title: string;
    developerId: string;
    developerName: string;
    totalUsd: number;
    isAssigned: boolean;
  } | null>(null);

  useEffect(() => {
    const localProfiles = getAllRegisteredDeveloperProfiles();
    setRegisteredDevProfiles(localProfiles);
    if (!token || token.startsWith('demo_token_') || token.startsWith('veridex_session_')) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiUrl('/api/v1/users/developers'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ct = res.headers.get('content-type') ?? '';
        if (!res.ok || !ct.includes('application/json')) return;
        const data = (await res.json().catch(() => null)) as {
          developers?: Array<{ id: string; name: string; email: string }>;
        } | null;
        const rows = Array.isArray(data?.developers) ? data.developers : [];
        if (cancelled || rows.length === 0) return;
        const localById = new Map(localProfiles.map((p) => [p.userId, p]));
        const merged: DeveloperShowcaseProfile[] = rows.map((dev) => {
          const existing = localById.get(dev.id);
          if (existing) return existing;
          const initials = dev.name
            .split(/\s+/)
            .map((w) => w[0] || '')
            .join('')
            .slice(0, 2)
            .toUpperCase();
          return {
            userId: dev.id,
            name: dev.name,
            email: dev.email,
            avatar: initials || 'DV',
            avatarUrl: DEFAULT_DEVELOPER_AVATARS[dev.id],
            headline: 'Verified Registered Developer',
            bio: 'Registered Veridex developer account verified in SQLite.',
            location: 'India',
            hourlyRate: '₹950/hr',
            yearsExperience: '3+ Years',
            availability: 'Available Now',
            skills: ['TypeScript', 'React', 'Node.js'],
            githubUrl: 'https://github.com/Mohamed-529/Veridex',
            portfolioUrl: '',
            projects: [],
            isRegisteredUser: true,
            updatedAt: new Date().toISOString(),
          };
        });
        setRegisteredDevProfiles(merged);
      } catch {
        // Keep local developer list if directory endpoint is temporarily unreachable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, token]);

  // Pre-select first registered developer cleanly if available
  useEffect(() => {
    if (!hasPickedDeveloper && registeredDevProfiles.length > 0) {
      const firstReg = registeredDevProfiles[0];
      setSelectedDeveloper((prev) => {
        if (prev?.id === firstReg.userId) return prev;
        return {
          id: firstReg.userId,
          name: firstReg.name,
          title: firstReg.headline,
          avatar: firstReg.avatar,
          proofScore: 98,
          completedMilestones: firstReg.projects.length,
          testPassRate: 100,
          avgDeliveryDelayHours: 0,
          skills: firstReg.skills,
          hourlyRateEquivalent: firstReg.hourlyRate || '₹950/hr',
          bio: firstReg.bio,
          verifiedBadges: ['Registered Developer'],
          githubUser:
            firstReg.githubUrl.replace(/^https?:\/\/github\.com\//i, '') ||
            firstReg.name.toLowerCase(),
          activeContracts: 0,
        };
      });
    }
  }, [registeredDevProfiles, hasPickedDeveloper]);

  const allShowcaseDevelopers: DeveloperShowcaseProfile[] = React.useMemo(() => {
    const buildShowcaseProfile = (dev: DeveloperProfile): DeveloperShowcaseProfile => {
      const saved = registeredDevProfiles.find((p) => p.userId === dev.id);
      if (saved) {
        return {
          ...saved,
          avatarUrl: saved.avatarUrl || DEFAULT_DEVELOPER_AVATARS[dev.id],
        };
      }
      return {
        userId: dev.id,
        name: dev.name,
        email: `${dev.githubUser}@veridex.example`,
        avatar: dev.avatar,
        avatarUrl: DEFAULT_DEVELOPER_AVATARS[dev.id],
        headline: dev.title,
        bio: dev.bio,
        location:
          dev.id === 'dev_04'
            ? 'Chennai, Tamil Nadu'
            : dev.id === 'dev_05'
            ? 'Madurai · Bengaluru'
            : dev.id === 'dev_06'
            ? 'Coimbatore, Tamil Nadu'
            : 'Remote · Global',
        hourlyRate: dev.hourlyRateEquivalent,
        yearsExperience: `${dev.completedMilestones} Verified Milestones`,
        availability: 'Available Now',
        githubUrl: `https://github.com/${dev.githubUser}`,
        portfolioUrl: '',
        skills: dev.skills,
        projects: [
          {
            id: `seed_proj_${dev.id}`,
            title:
              dev.id === 'dev_01'
                ? 'High-Assurance Payment Gateway & Auth Engine'
                : dev.id === 'dev_02'
                ? 'Enterprise Design System & Financial Ledger UI'
                : dev.id === 'dev_03'
                ? 'Autonomous Multi-Agent Code Verification Pipeline'
                : dev.id === 'dev_04'
                ? 'Morfikos Flight Booking & Seat Selection Mobile App'
                : dev.id === 'dev_05'
                ? 'Tri-Agent AI Contract Auditor & Risk Engine'
                : 'Zero-Trust SaaS Commerce & Escrow Platform',
            description: dev.bio,
            url: `https://github.com/${dev.githubUser}`,
            techStack: dev.skills,
          },
        ],
        isRegisteredUser: false,
        updatedAt: '2026-11-01T09:00:00.000Z',
      };
    };

    return [
      ...registeredDevProfiles.filter(
        (rp) => !VETTED_DEVELOPERS.some((vd) => vd.id === rp.userId)
      ),
      ...VETTED_DEVELOPERS.map(buildShowcaseProfile),
    ];
  }, [registeredDevProfiles]);

  // Score available developers against Client's Step 1 requirement keywords & generatedSpec.techStack
  const activeScopeText = (
    generatedSpec?.summary ||
    generatedSpec?.title ||
    unassignedContract?.description ||
    unassignedContract?.title ||
    promptInput ||
    ''
  ).toLowerCase();

  const aiRecommendation = React.useMemo(() => {
    if (!generatedSpec && !unassignedContract) return null;
    const specSkills = (generatedSpec?.techStack ?? ['React', 'TypeScript', 'FastAPI']).map((s) =>
      s.toLowerCase()
    );
    let bestDev = allShowcaseDevelopers[0];
    let bestScore = -1;
    let bestMatches: string[] = [];

    for (const dev of allShowcaseDevelopers) {
      let score = 0;
      const matchedSkills: string[] = [];
      for (const sk of dev.skills) {
        const lowerSk = sk.toLowerCase();
        if (activeScopeText.includes(lowerSk) || specSkills.includes(lowerSk)) {
          score += 3;
          matchedSkills.push(sk);
        }
      }
      const bioAndHeadline = `${dev.headline} ${dev.bio}`.toLowerCase();
      if (/mobile|flight|react native|ios|android/.test(activeScopeText) && /mobile|react native/.test(bioAndHeadline)) {
        score += 5;
      }
      if (/ai|agent|llm|gemini|python|fastapi/.test(activeScopeText) && /ai|agent|python|fastapi/.test(bioAndHeadline)) {
        score += 5;
      }
      if (/ui|frontend|design|react|tailwind|web/.test(activeScopeText) && /ui|react|full-stack/.test(bioAndHeadline)) {
        score += 4;
      }
      if (/payment|oauth|security|auth|escrow|api/.test(activeScopeText) && /security|oauth|payment|systems/.test(bioAndHeadline)) {
        score += 5;
      }
      if (score > bestScore) {
        bestScore = score;
        bestDev = dev;
        bestMatches = matchedSkills.length > 0 ? matchedSkills : dev.skills.slice(0, 3);
      }
    }

    if (!bestDev) return null;
    return {
      developer: bestDev,
      matchedSkills: bestMatches,
      reason: `Matched on ${bestMatches.slice(0, 3).join(', ')} & ${bestDev.projects[0]?.title || 'verified portfolio'}`,
    };
  }, [generatedSpec, unassignedContract, activeScopeText, allShowcaseDevelopers]);

  // Auto-select the AI recommended developer once when recommendation changes (guarded to prevent update loops)
  useEffect(() => {
    if ((generatedSpec || unassignedContract) && aiRecommendation && !hasPickedDeveloper) {
      const rec = aiRecommendation.developer;
      setSelectedDeveloper((prev) => {
        if (prev?.id === rec.userId && prev.verifiedBadges?.[0] === 'AI Recommended') {
          return prev;
        }
        return {
          id: rec.userId,
          name: rec.name,
          title: rec.headline,
          avatar: rec.avatar,
          proofScore: 99,
          completedMilestones: rec.projects.length,
          testPassRate: 99.6,
          avgDeliveryDelayHours: 0,
          skills: rec.skills,
          hourlyRateEquivalent: rec.hourlyRate || '₹950/hr',
          bio: rec.bio,
          verifiedBadges: ['AI Recommended'],
          githubUser:
            rec.githubUrl.replace(/^https?:\/\/github\.com\//i, '') || rec.name.toLowerCase(),
          activeContracts: 0,
        };
      });
    }
  }, [generatedSpec, unassignedContract, aiRecommendation, hasPickedDeveloper]);

  // Real-time input validation
  const promptValidationErr = validateMeaningfulText(promptInput, {
    minChars: 15,
    minWords: 3,
    customErrorMessage: 'Please enter a clear, meaningful project description using real words.',
  });
  const figmaUrlErr = figmaUrl.trim() ? validateHttpsUrl(figmaUrl, false, 'Figma URL') : null;
  const refUrlErr = referenceWebsiteUrl.trim()
    ? validateHttpsUrl(referenceWebsiteUrl, false, 'Reference Site URL')
    : null;
  const ghUrlErr = githubRepoUrl.trim()
    ? validateHttpsUrl(githubRepoUrl, false, 'GitHub Target URL')
    : null;

  const isStep1InputReady =
    intakeTab === 'IDEA'
      ? !promptValidationErr
      : Boolean(uploadedFileName);

  const handleFileChange = async (file: File) => {
    setUploadedFileName(file.name);
    setSpecInputError(null);
    try {
      const content = await file.text();
      setUploadedFileText(content.slice(0, 5000));
    } catch {
      setUploadedFileText(file.name);
    }
  };

  // Adjust total budget dynamically within ±50% range (or 1-unit ₹1/$1 live escrow test mode)
  const handleBudgetChange = (nextTotalUsd: number) => {
    setGeneratedSpec((prev) => {
      if (!prev || prev.milestones.length === 0) return prev;
      if (nextTotalUsd === 1) {
        const oneUnitMilestones = prev.milestones.map((m, idx) => ({
          ...m,
          agreedAmountUsd: idx === 0 ? 1 : 0,
        }));
        return {
          ...prev,
          estimatedTotalUsd: 1,
          milestones: oneUnitMilestones.filter((m) => m.agreedAmountUsd > 0),
        };
      }
      const minUsd = Math.max(500, Math.round((prev.baseTotalUsd * 0.5) / 100) * 100);
      const maxUsd = Math.min(25000, Math.round((prev.baseTotalUsd * 1.5) / 100) * 100);
      const clampedUsd = Math.max(minUsd, Math.min(maxUsd, Math.round(nextTotalUsd / 50) * 50));

      const currentSum = prev.milestones.reduce((s, m) => s + m.agreedAmountUsd, 0) || clampedUsd;
      let allocated = 0;
      const scaledMilestones = prev.milestones.map((m, idx) => {
        const isLast = idx === prev.milestones.length - 1;
        const share = isLast
          ? Math.max(100, clampedUsd - allocated)
          : Math.max(100, Math.round((clampedUsd * (m.agreedAmountUsd / currentSum)) / 50) * 50);
        allocated += share;
        return { ...m, agreedAmountUsd: share };
      });

      return {
        ...prev,
        estimatedTotalUsd: scaledMilestones.reduce((s, m) => s + m.agreedAmountUsd, 0),
        milestones: scaledMilestones,
      };
    });
  };

  // Build final spec from a confirmed requirement text (detecting any embedded links automatically)
  const buildSpecFromConfirmedText = (rawSourceText: string, overrideTitle?: string) => {
    setIsGenerating(true);
    setPendingScopeSuggestion(null);
    setTimeout(() => {
      const cleanText = rawSourceText.trim();
      const detectedLinks = cleanText.match(/https?:\/\/[^\s,)]+/gi) ?? [];
      const firstClause = cleanText
        .replace(/https?:\/\/[^\s,)]+/gi, '')
        .split(/[.!?\r\n,;]/)[0]
        .replace(/^(build|create|develop|design|make)\s+(an?\s+|the\s+)?/i, '')
        .trim();

      let formattedTitle =
        overrideTitle ||
        (firstClause.length >= 4
          ? firstClause.charAt(0).toUpperCase() + firstClause.slice(1)
          : 'Software Milestone Contract');

      if (formattedTitle.length < 4 && detectedLinks[0]) {
        try {
          const u = new URL(detectedLinks[0]);
          const slug = u.pathname.split('/').filter(Boolean).pop() || u.hostname;
          formattedTitle = slug.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
        } catch {
          // keep fallback
        }
      }

      const generatedMilestones = generateFunctionalMilestonesForPrompt(cleanText);
      const totalUsd = generatedMilestones.reduce((s, m) => s + m.agreedAmountUsd, 0);

      setGeneratedSpec({
        title: formattedTitle,
        summary: cleanText,
        techStack: ['React', 'TypeScript', 'FastAPI', 'SQLite'],
        baseTotalUsd: totalUsd,
        estimatedTotalUsd: totalUsd,
        milestones: generatedMilestones.map((m) => ({
          sequenceOrder: m.sequenceOrder,
          title: m.title,
          description: m.description,
          agreedAmountUsd: m.agreedAmountUsd,
          estimatedDays: m.estimatedDays,
          acceptanceCriteria: m.acceptanceCriteria.map((ac) => ({
            id: ac.id,
            title: ac.title,
            requiredProofType: ac.requiredProofType,
          })),
        })),
      });
      setIsGenerating(false);
    }, 300);
  };

  // AI Requirement Engineering Generation (Detects pasted links inside text, checks if scope is partial, and asks client confirmation before fixing milestones & budget)
  const handleGenerateSpec = () => {
    if (!isStep1InputReady) {
      setSpecInputError(
        intakeTab === 'IDEA'
          ? promptValidationErr
          : 'Please select a specification file (.md, .txt, .json, .yaml, .pdf) first.'
      );
      return;
    }
    setSpecInputError(null);

    if (intakeTab === 'FILE') {
      const rawText = (uploadedFileText || uploadedFileName || 'Project Spec').trim();
      const baseFileTitle = (uploadedFileName || 'Project Spec')
        .replace(/\.[^/.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      buildSpecFromConfirmedText(rawText, baseFileTitle.charAt(0).toUpperCase() + baseFileTitle.slice(1));
      return;
    }

    const cleanIdea = promptInput.trim();
    const detectedUrls = cleanIdea.match(/https?:\/\/[^\s,)]+/gi) ?? [];
    const lower = cleanIdea.toLowerCase();

    const hasUi = /\b(ui|ux|frontend|front-end|react|screen|page|dashboard|form|button|design|css|html|mobile|figma)\b/.test(lower);
    const hasBackend = /\b(api|backend|back-end|server|endpoint|route|rest|fastapi|express|node|auth|login|payment|webhook)\b/.test(lower);
    const hasDbOrTest = /\b(db|database|sql|sqlite|postgres|mongo|schema|table|test|ci|security|deploy)\b/.test(lower);

    const missingLayers: string[] = [];
    if (!hasUi) missingLayers.push('Responsive Frontend UI screens & interactive user flows');
    if (!hasBackend) missingLayers.push('Backend REST API endpoints, business validation & auth logic');
    if (!hasDbOrTest) missingLayers.push('Persistent database storage, automated CI tests & security checks');

    // If requirements are brief or missing standard functional layers, ask the Client to confirm whether to include default layers or keep their exact input
    if (missingLayers.length > 0 && cleanIdea.length < 180) {
      const linkNote =
        detectedUrls.length > 0
          ? ` (Verified Reference Links: ${detectedUrls.join(', ')})`
          : '';
      setPendingScopeSuggestion({
        originalPrompt: cleanIdea,
        detectedUrls,
        missingLayers,
        suggestedFullPrompt: `${cleanIdea}${linkNote}. Include: ${missingLayers.join('; ')}.`,
      });
      return;
    }

    buildSpecFromConfirmedText(cleanIdea);
  };

  // Finalize Existing Unassigned Contract OR Deploy New Contract (with optional "Assign Later")
  const handleFinalizeContract = async (assignLater = false) => {
    setShowConfirmModal(false);
    setContractCreationError(null);
    setContractCreationLoading(true);

    try {
      // Case A: Client arrived to assign a developer to an existing unassigned contract
      if (unassignedContract && !assignLater) {
        if (onAssignDeveloper) {
          await onAssignDeveloper(
            unassignedContract.id,
            selectedDeveloper.id,
            selectedDeveloper.name
          );
        }
        const firstMs = unassignedContract.milestones?.[0];
        const firstMsId = firstMs?.id ?? `${unassignedContract.id}_ms_1`;
        const existingTx = getLocalMilestoneState(unassignedContract.id, firstMsId)?.paypalTx ?? null;
        setFrozenEscrowTx(existingTx);
        setConfirmedContractInfo({
          id: unassignedContract.id,
          firstMilestoneId: firstMsId,
          firstMilestoneAmountCents:
            firstMs?.agreedAmountCents ?? unassignedContract.totalBudgetCents,
          title: unassignedContract.title,
          developerId: selectedDeveloper.id,
          developerName: selectedDeveloper.name,
          totalUsd: Math.round(unassignedContract.totalBudgetCents / 100),
          isAssigned: true,
        });
        setContractCreationLoading(false);
        return;
      }

      if (!generatedSpec) {
        setContractCreationLoading(false);
        return;
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const targetDevId = assignLater ? 'unassigned_open_bidding' : selectedDeveloper.id;
      const targetDevName = assignLater ? 'Open Bidding' : selectedDeveloper.name;

      const buildLocalContractFallback = (): Contract => {
        const localId = `contract_${Date.now()}`;
        return {
          id: localId,
          title: generatedSpec.title,
          description: generatedSpec.summary,
          totalBudgetCents: generatedSpec.estimatedTotalUsd * 100,
          currency: 'INR',
          clientId: currentUser?.id ?? 'client_01',
          developerId: targetDevId,
          reviewerId: currentUser?.id ?? 'client_01',
          policyRules: {
            requirePassingCi: true,
            requireSecurityScan: true,
            maxAllowedCriticalVulns: 0,
            maxAllowedHighVulns: 0,
            allowPartialPayout: true,
            latePenaltyDailyBps: 100,
          },
          status: 'ACTIVE',
          version: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
          milestones: generatedSpec.milestones.map((m, idx) => ({
            id: `${localId}_ms_${idx + 1}`,
            contractId: localId,
            sequenceOrder: m.sequenceOrder,
            title: m.title,
            description: m.description,
            agreedAmountCents: m.agreedAmountUsd * 100,
            deadlineIso: new Date(now.getTime() + (idx + 1) * 10 * 24 * 60 * 60 * 1000).toISOString(),
            paymentStatus: 'NOT_READY',
            status: idx === 0 ? 'ACTIVE' : 'DRAFT',
            dependencyMilestoneIds: idx > 0 ? [`${localId}_ms_${idx}`] : [],
            acceptanceCriteria: m.acceptanceCriteria.map((ac) => ({
              id: ac.id,
              title: ac.title,
              description: ac.title,
              requiredProofType: ac.requiredProofType,
            })),
            createdAt: nowIso,
            updatedAt: nowIso,
          })),
        };
      };

      const isLocalDemoSession =
        !token || token.startsWith('demo_token_') || token.startsWith('veridex_session_');

      let finalContract: Contract | null = null;

      if (!isLocalDemoSession && !assignLater) {
        try {
          const payload = {
            title: generatedSpec.title,
            description: generatedSpec.summary,
            totalBudgetCents: generatedSpec.estimatedTotalUsd * 100,
            currency: 'INR',
            developerId: targetDevId,
            policyRules: {
              requirePassingCi: true,
              requireSecurityScan: true,
              maxAllowedCriticalVulns: 0,
              maxAllowedHighVulns: 0,
              allowPartialPayout: true,
              latePenaltyDailyBps: 100,
            },
            milestones: generatedSpec.milestones.map((m, idx) => ({
              sequenceOrder: m.sequenceOrder,
              title: m.title,
              description: m.description,
              agreedAmountCents: m.agreedAmountUsd * 100,
              deadlineIso: new Date(now.getTime() + (idx + 1) * 10 * 24 * 60 * 60 * 1000).toISOString(),
              acceptanceCriteria: m.acceptanceCriteria.map((ac) => ({
                id: ac.id,
                title: ac.title,
                description: ac.title,
                requiredProofType: ac.requiredProofType,
              })),
            })),
          };

          const res = await fetch(apiUrl('/api/v1/contracts'), {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });
          const ct = res.headers.get('content-type') ?? '';
          const data = ct.includes('application/json')
            ? ((await res.json().catch(() => null)) as {
                contract?: Contract;
                error?: { message?: string };
              } | null)
            : null;

          if (res.ok && data?.contract?.id) {
            finalContract = data.contract;
            const activateRes = await fetch(
              apiUrl(`/api/v1/contracts/${encodeURIComponent(data.contract.id)}/activate`),
              {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({}),
              }
            );
            const activateCt = activateRes.headers.get('content-type') ?? '';
            const actData = activateCt.includes('application/json')
              ? ((await activateRes.json().catch(() => null)) as {
                  contract?: Contract;
                } | null)
              : null;
            if (actData?.contract?.id) {
              finalContract = actData.contract;
            }
          }
        } catch {
          // Fall back to local contract persistence
        }
      }

      if (!finalContract) {
        finalContract = buildLocalContractFallback();
      }

      saveLocalContract(
        finalContract,
        currentUser?.name ?? 'Client',
        targetDevName,
        deliveryMode
      );
      if (onSelectContract) onSelectContract(finalContract.id);
      if (onRefreshData) onRefreshData();

      const firstMs = finalContract.milestones?.[0];
      setFrozenEscrowTx(null);
      setConfirmedContractInfo({
        id: finalContract.id,
        firstMilestoneId: firstMs?.id ?? `${finalContract.id}_ms_1`,
        firstMilestoneAmountCents:
          firstMs?.agreedAmountCents ?? finalContract.totalBudgetCents,
        title: finalContract.title,
        developerId: targetDevId,
        developerName: targetDevName,
        totalUsd: generatedSpec.estimatedTotalUsd,
        isAssigned: true,
      });
    } catch (err) {
      setContractCreationError(
        err instanceof Error
          ? `Unable to reach backend API to create contract: ${err.message}`
          : 'Unable to reach backend API to create contract.'
      );
    } finally {
      setContractCreationLoading(false);
    }
  };

  const handleConfirmVaultHoldUtr = async (payload: {
    utr: string;
    simulated: boolean;
  }) => {
    if (!confirmedContractInfo || !onFreezeEscrowHold || holdVaultModalAmountCents === null) return;
    setEscrowFreezing(true);
    try {
      const tx = await onFreezeEscrowHold(
        confirmedContractInfo.id,
        confirmedContractInfo.firstMilestoneId,
        holdVaultModalAmountCents,
        { holdUtr: payload.utr, simulated: payload.simulated }
      );
      if (tx) {
        setFrozenEscrowTx(tx);
        setFrozenHoldUtr(payload.utr);
        setHoldVaultModalAmountCents(null);
      }
    } finally {
      setEscrowFreezing(false);
    }
  };

  // Real progress indicators for Client view
  const isScopeDone = Boolean(generatedSpec || unassignedContract || confirmedContractInfo);
  const isDevDone = Boolean(hasPickedDeveloper || confirmedContractInfo);
  const isLockedDone = Boolean(confirmedContractInfo);

  const devProfileSaved = currentUser ? getDeveloperProfile(currentUser.id) : null;

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#171717] pb-24">
      {/* UNSLOP PAGE HEADER (Solid primary text, quiet status dot, zero gradient wordmark) */}
      <section className="border-b border-[#E6E2D6] bg-[#F7F5EE] px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
              <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#171717]">
                {isDeveloper ? 'Assigned contracts & scope' : 'Scope & engineer matching'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#525252]">
              {isDeveloper
                ? 'Inspect your assigned software contracts and open Submit Delivery to push pull request proof'
                : 'Define project requirements, adjust your INR budget range, and lock an engineer'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-[#525252]">
            <span className="px-3 py-1 rounded-[8px] bg-[#f4f4f5] border border-[#171717]/[0.08] text-[#171717] font-medium">
              {isDeveloper ? 'Developer view' : 'Client studio'}
            </span>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {!isDeveloper ? (
          /* ============================================================ */
          /* CLIENT DIRECTORY & CONTRACT LOCK EXPERIENCE                  */
          /* ============================================================ */
          <div className="space-y-6">
            {/* NON-CLICKABLE REAL-STATE 3-STEP PROGRESS BAR */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { num: '01', title: 'Project scope', sub: 'Idea, PRD or links', done: isScopeDone, active: !isScopeDone },
                { num: '02', title: 'Select developer', sub: 'Pick matched engineer', done: isDevDone, active: isScopeDone && !isDevDone },
                { num: '03', title: 'Finalize & lock', sub: 'Immutable agreement', done: isLockedDone, active: isScopeDone && isDevDone && !isLockedDone },
              ].map((st) => (
                <div
                  key={st.num}
                  className={`p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 select-none ${
                    st.done
                      ? 'bg-[#16a34a]/[0.06] text-[#171717] border-[#16a34a]/25'
                      : st.active
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-white text-[#737373] border-[#171717]/[0.08]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-mono font-medium">
                      Step {st.num} · {st.title}
                    </div>
                    <div className={`text-xs mt-0.5 ${st.active ? 'text-[#a1a1a6]' : 'text-[#737373]'}`}>
                      {st.sub}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-[6px] text-xs font-mono font-medium ${
                      st.done
                        ? 'bg-[#16a34a] text-white'
                        : st.active
                        ? 'bg-white/15 text-white'
                        : 'bg-[#f4f4f5] text-[#737373]'
                    }`}
                  >
                    {st.done ? 'Done' : st.active ? 'Current' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>

            {/* IF CONTRACT CONFIRMED ON THIS PAGE -> LOCKED SUMMARY + IMMEDIATE ESCROW FREEZE PROMPT */}
            {confirmedContractInfo ? (() => {
              const assignedDevProfile = getUserProfileById(confirmedContractInfo.developerId);
              const isEscrowFrozen = Boolean(
                frozenEscrowTx &&
                  (frozenEscrowTx.status === 'AUTHORIZED' || frozenEscrowTx.status === 'CAPTURED')
              );
              const ms1Inr = Math.round(confirmedContractInfo.firstMilestoneAmountCents / 100);
              return (
              <section className="p-4 sm:p-7 rounded-3xl bg-[#edf6f0] border-2 border-[#2f7a50] space-y-5 shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#a8d8b9] pb-4">
                  <div className="space-y-1">
                    <span className="px-3 py-0.5 rounded-full bg-[#116329] text-white text-[10px] font-mono font-bold uppercase">
                      ✓ Contract Fixed &amp; Developer Assigned
                    </span>
                    <h2 className="text-xl font-bold text-[#0b1f17] pt-1">
                      {confirmedContractInfo.title}
                    </h2>
                    <p className="text-xs text-[#1c4b31]">
                      Scope, budget, and assigned developer are locked. Freeze the Milestone 1 ₹ hold in Escrow now so the developer can safely start Stage 1 delivery.
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-xs text-[#1c4b31] uppercase">Total Locked Budget</div>
                    <div className="text-2xl font-black text-[#116329]">
                      ₹{confirmedContractInfo.totalUsd.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                    <div className="text-[10px] font-mono text-[#6b7f75] uppercase">Contract ID</div>
                    <div className="font-mono font-bold text-[#0b1f17] mt-0.5 truncate">{confirmedContractInfo.id}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                    <div className="text-[10px] font-mono text-[#6b7f75] uppercase">Assigned Developer</div>
                    <div className="font-bold text-[#0b1f17] mt-0.5">{confirmedContractInfo.developerName}</div>
                    {assignedDevProfile?.upiId && (
                      <div className="text-[11px] font-mono text-[#059669] truncate mt-0.5">
                        UPI: {assignedDevProfile.upiId}
                        {assignedDevProfile.bankAccountNumber
                          ? ` · ${maskBankAccountNumber(assignedDevProfile.bankAccountNumber)}`
                          : ''}
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                    <div className="text-[10px] font-mono text-[#6b7f75] uppercase">Delivery Mode</div>
                    <div className="font-bold text-[#0b1f17] mt-0.5">
                      {deliveryMode === 'FULL_STACK_APP' ? 'Full-Stack App (*.embarko.app)' : 'Code Update (GitHub PR)'}
                    </div>
                  </div>
                </div>

                {/* IMMEDIATE ESCROW HOLD FREEZE PANEL (Fixed Veridex Escrow Vault UPI QR + 12-Digit Hold UTR) */}
                {isEscrowFrozen ? (
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f0f10] text-[#ededed] border border-white/[0.08] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#4cc38a]" />
                        <span className="text-sm font-semibold text-[#ededed]">
                          ESCROW FROZEN (HELD IN VERIDEX VAULT)
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-[6px] bg-[#4cc38a]/20 text-[#4cc38a] border border-[#4cc38a]/30 text-xs font-mono font-semibold">
                        ₹{((frozenEscrowTx?.authorizedAmountCents ?? confirmedContractInfo.firstMilestoneAmountCents) / 100).toLocaleString('en-IN')} HELD IN VAULT
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-[8px] bg-[#19191b] border border-white/[0.08]">
                        <span className="text-[#85858b] block">Veridex Escrow Vault</span>
                        <span className="text-[#4cc38a] font-semibold break-all block">
                          {VERIDEX_ESCROW_VAULT_UPI}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-[8px] bg-[#19191b] border border-white/[0.08]">
                        <span className="text-[#85858b] block">Verified Hold UTR</span>
                        <span className="text-white font-bold truncate block">
                          {frozenHoldUtr || frozenEscrowTx?.paypalAuthorizationId}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-[8px] bg-[#19191b] border border-white/[0.08]">
                        <span className="text-[#85858b] block">Order ID</span>
                        <span className="truncate block">{frozenEscrowTx?.paypalOrderId}</span>
                      </div>
                    </div>
                    <p className="text-xs text-[#a1a1a6]">
                      Funds stay safely locked in <strong className="text-white">{VERIDEX_ESCROW_VAULT_NAME} ({VERIDEX_ESCROW_VAULT_UPI})</strong> until Stage 2 Deep AI Code Verification passes and you authorize Client-Controlled Release in Stage 4.
                    </p>
                  </div>
                ) : (
                  <div className="p-4 sm:p-5 rounded-2xl bg-white border-2 border-[#146C4E] space-y-3.5 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-mono font-semibold">
                            MANDATORY STEP 1 &middot; RAZORPAY TEST MODE FUNDING
                          </span>
                          <span className="text-xs font-mono text-[#146C4E] font-semibold break-all">
                            🔒 {VERIDEX_ESCROW_VAULT_UPI}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#132019]">
                          Fund ₹{ms1Inr.toLocaleString('en-IN')} via Razorpay Test Mode Checkout
                        </h3>
                        <p className="text-xs text-[#526058] leading-relaxed">
                          Complete the Razorpay Test Mode Checkout (<code className="font-mono font-semibold">payment_capture: 0</code>) to authorize milestone funding before {confirmedContractInfo.developerName} submits code.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        data-testid="marketplace-open-hold-modal-btn"
                        disabled={escrowFreezing}
                        onClick={() =>
                          setHoldVaultModalAmountCents(
                            confirmedContractInfo.firstMilestoneAmountCents
                          )
                        }
                        className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#146C4E] hover:bg-[#0F5A40] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition text-center cursor-pointer"
                      >
                        {escrowFreezing
                          ? 'Opening Razorpay Test Mode...'
                          : `🔒 Authorize ₹${ms1Inr.toLocaleString('en-IN')} via Razorpay Test Mode`}
                      </button>
                      <button
                        type="button"
                        data-testid="marketplace-open-1inr-hold-modal-btn"
                        disabled={escrowFreezing}
                        onClick={() => setHoldVaultModalAmountCents(100)}
                        className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-full bg-[#F7F5EE] hover:bg-[#EFECE2] border border-[#146C4E]/35 text-[#146C4E] text-xs font-semibold transition text-center cursor-pointer"
                        title="Open Razorpay Test Mode checkout for ₹1.00 test hold"
                      >
                        ⚡ Authorize ₹1.00 Test Hold
                      </button>
                    </div>
                  </div>
                )}

                <UpiEscrowVaultModal
                  isOpen={holdVaultModalAmountCents !== null}
                  mode="HOLD"
                  amountCents={holdVaultModalAmountCents ?? confirmedContractInfo.firstMilestoneAmountCents}
                  milestoneTitle={confirmedContractInfo.title}
                  clientName={currentUser?.name || 'Client'}
                  developerName={confirmedContractInfo.developerName}
                  developerUpiId={assignedDevProfile?.upiId}
                  submitting={escrowFreezing}
                  onClose={() => setHoldVaultModalAmountCents(null)}
                  onConfirm={handleConfirmVaultHoldUtr}
                />

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-white hover:bg-[#f6f5f0] border border-[#2f7a50]/30 text-[#0b1f17] text-xs font-semibold transition text-center cursor-pointer"
                  >
                    View Contracts Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/reviews')}
                    className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-bold shadow-sm transition text-center cursor-pointer"
                  >
                    {isEscrowFrozen ? 'Open Escrow & Stage 1 Workbench →' : 'Skip for Now → Escrow & Payouts'}
                  </button>
                </div>
              </section>
              );
            })() : (
              <>
                {/* STEP 01: PROJECT INTAKE OR EXISTING UNASSIGNED CONTRACT SUMMARY */}
                {unassignedContract ? (
                  <section className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-white border-2 border-[#2f7a50]/40 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(11,31,23,0.08)] pb-3">
                      <div className="space-y-0.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#e9efe6] text-[#2f7a50] text-[10px] font-mono font-bold">
                          ✓ STEP 01 ALREADY FIXED
                        </span>
                        <h2 className="text-lg font-bold text-[#0b1f17] pt-1">
                          {unassignedContract.title}
                        </h2>
                        <p className="text-xs text-[#3d5248]">{unassignedContract.description}</p>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-xs text-[#6b7f75]">Locked Budget</div>
                        <div className="text-xl font-black text-[#0b1f17]">
                          ₹{Math.round(unassignedContract.totalBudgetCents / 100).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(unassignedContract.milestones ?? []).map((ms, i) => {
                        const badge = getMilestoneLayerBadge(ms.title, ms.sequenceOrder ?? i + 1);
                        return (
                          <div key={ms.id} className="p-4 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-xs font-mono px-2.5 py-0.5 rounded-full border font-semibold ${badge.colorClass}`}>
                                {badge.label}
                              </span>
                              <span className="text-sm font-bold text-[#2f7a50]">
                                ₹{Math.round(ms.agreedAmountCents / 100).toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-[#0b1f17]">{ms.title}</div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="text-xs text-[#2f7a50] font-semibold">
                      ⬇️ Choose your developer in Step 02 below and click &ldquo;Assign Developer &amp; Finalize Contract&rdquo;.
                    </div>
                  </section>
                ) : (
                  <section className="bg-white rounded-2xl p-4 sm:p-6 lg:p-7 border border-[#171717]/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717]/[0.08] pb-4">
                      <h2 className="text-base sm:text-lg font-medium text-[#171717]">
                        Define software scope
                      </h2>

                      {/* 2 Clean Client Requirement Options (Paste Links removed — links can be pasted directly inside Describe Idea) */}
                      <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/[0.08] gap-1 sm:gap-0">
                        {[
                          { id: 'IDEA' as const, label: 'Describe Idea (or Paste Links)' },
                          { id: 'FILE' as const, label: 'Upload PRD / File' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setIntakeTab(opt.id);
                              setSpecInputError(null);
                              setPendingScopeSuggestion(null);
                            }}
                            className={`px-3.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-[8px] text-xs font-medium text-center transition-colors cursor-pointer ${
                              intakeTab === opt.id
                                ? 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)] border border-[#171717]/[0.08]'
                                : 'text-[#525252] hover:text-[#171717]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2-Card Delivery Scope Switcher (Unslop surface step, no hover scale) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('EXISTING_CODEBASE')}
                        className={`p-3.5 rounded-[12px] border text-left transition-colors flex items-center gap-3.5 cursor-pointer ${
                          deliveryMode === 'EXISTING_CODEBASE'
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-[#fafafa] text-[#171717] border-[#171717]/[0.08] hover:border-[#171717]/25'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 ${
                            deliveryMode === 'EXISTING_CODEBASE' ? 'bg-white/15 text-white' : 'bg-white text-[#171717] border border-[#171717]/[0.08]'
                          }`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <circle cx="6" cy="6" r="2.5" />
                            <circle cx="6" cy="18" r="2.5" />
                            <circle cx="18" cy="9" r="2.5" />
                            <path d="M6 8.5v7M6 12c4 0 12 0 12-0.5" strokeLinecap="round" />
                          </svg>
                        </div>
                        <div>
                          <div className="text-xs font-medium">Code Update</div>
                          <div className={`text-[11px] font-mono ${deliveryMode === 'EXISTING_CODEBASE' ? 'text-[#a1a1a6]' : 'text-[#737373]'}`}>
                            GitHub PR + Commit
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMode('FULL_STACK_APP')}
                        className={`p-3.5 rounded-[12px] border text-left transition-colors flex items-center gap-3.5 cursor-pointer ${
                          deliveryMode === 'FULL_STACK_APP'
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-[#fafafa] text-[#171717] border-[#171717]/[0.08] hover:border-[#171717]/25'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 ${
                            deliveryMode === 'FULL_STACK_APP' ? 'bg-white/15 text-white' : 'bg-white text-[#16a34a] border border-[#171717]/[0.08]'
                          }`}
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18" />
                          </svg>
                        </div>
                        <div>
                          <div className="text-xs font-medium">Full-Stack App</div>
                          <div className={`text-[11px] font-mono ${deliveryMode === 'FULL_STACK_APP' ? 'text-[#a1a1a6]' : 'text-[#737373]'}`}>
                            GitHub PR + *.embarko.app
                          </div>
                        </div>
                      </button>
                    </div>

                    {/* Active Option Input Area */}
                    {intakeTab === 'IDEA' && (
                      <div className="space-y-2.5">
                        <textarea
                          rows={3}
                          value={promptInput}
                          onChange={(e) => {
                            setPromptInput(e.target.value);
                            if (specInputError) setSpecInputError(null);
                            if (pendingScopeSuggestion) setPendingScopeSuggestion(null);
                          }}
                          placeholder="Describe the application or feature you want built (you can also paste any Figma, GitHub, or reference links directly here)..."
                          className={`w-full p-3.5 sm:p-4 min-h-[110px] rounded-2xl border bg-[#fdfdfc] text-xs sm:text-sm outline-none transition ${
                            promptInput.trim().length > 0 && promptValidationErr
                              ? 'border-[#dc2626] ring-2 ring-[#dc2626]/20'
                              : 'border-[rgba(11,31,23,0.12)] focus:border-[#0b1f17]'
                          }`}
                        />
                        {promptInput.trim().length > 0 && promptValidationErr && (
                          <p className="text-xs font-semibold text-[#dc2626]">
                            ⚠️ {promptValidationErr}
                          </p>
                        )}
                      </div>
                    )}

                    {intakeTab === 'FILE' && (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="p-6 rounded-2xl border-2 border-dashed border-[rgba(11,31,23,0.18)] bg-[#fdfdfc] hover:border-[#2f7a50] text-center cursor-pointer transition space-y-1.5"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".md,.txt,.json,.yaml,.yml,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleFileChange(f);
                          }}
                        />
                        <div className="text-xs font-medium text-[#171717]">
                          {uploadedFileName
                            ? `Loaded Spec: ${uploadedFileName}`
                            : 'Click to upload PRD / OpenAPI (.md, .txt, .json, .yaml, .pdf)'}
                        </div>
                      </div>
                    )}

                    {/* CLIENT SCOPE CONFIRMATION CARD (When requirements are partial or contain links) */}
                    {pendingScopeSuggestion && (
                      <div className="p-5 rounded-2xl bg-[#f0fdf4] border border-[#059669]/30 space-y-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-[#065F46] text-sm">
                            Confirm Project Requirements Before Fixing Budget &amp; Milestones
                          </span>
                          <span className="px-2.5 py-0.5 rounded-[6px] bg-white border border-[#059669]/30 text-[#059669] font-mono">
                            Client Confirmation Required
                          </span>
                        </div>

                        {pendingScopeSuggestion.detectedUrls.length > 0 && (
                          <div className="p-3 rounded-[10px] bg-white border border-[#059669]/20 space-y-1">
                            <div className="font-medium text-[#0F172A]">
                              Detected Reference Links in Your Input:
                            </div>
                            <div className="font-mono text-[#059669] break-all">
                              {pendingScopeSuggestion.detectedUrls.join(' · ')}
                            </div>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <p className="text-[#334155]">
                            Your input is brief. Would you like to include recommended default engineering layers so your contract is complete, or proceed strictly with your exact text only?
                          </p>
                          <ul className="pl-4 list-disc text-[#0F172A] space-y-1">
                            {pendingScopeSuggestion.missingLayers.map((layer) => (
                              <li key={layer}>{layer}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPromptInput(pendingScopeSuggestion.suggestedFullPrompt);
                              buildSpecFromConfirmedText(pendingScopeSuggestion.suggestedFullPrompt);
                            }}
                            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-[10px] bg-[#059669] hover:bg-[#047857] text-white font-medium text-center cursor-pointer"
                          >
                            ✓ Confirm with Recommended Default Layers &amp; Fix Budget
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              buildSpecFromConfirmedText(pendingScopeSuggestion.originalPrompt)
                            }
                            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-[10px] bg-white hover:bg-[#f4f4f5] border border-[#171717]/15 text-[#171717] font-medium text-center cursor-pointer"
                          >
                            Use My Exact Input Only &amp; Fix Budget
                          </button>
                        </div>
                      </div>
                    )}

                    {specInputError && (
                      <div className="p-3 rounded-xl bg-[#fdf2f2] border border-[#fca5a5] text-[#991b1b] text-xs font-semibold">
                        ⚠️ {specInputError}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isGenerating || !isStep1InputReady}
                        onClick={handleGenerateSpec}
                        style={{
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(0,0,0,0.06)',
                        }}
                        className="w-full sm:w-auto justify-center px-5 py-2.5 min-h-[44px] rounded-[10px] bg-[#171717] hover:bg-[#262626] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        {isGenerating ? (
                          <>
                            <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                            <span>Generating milestones...</span>
                          </>
                        ) : (
                          <span>Generate Milestones &amp; Budget</span>
                        )}
                      </button>
                    </div>

                    {/* GENERATED SPEC + CLIENT BUDGET RANGE SLIDER */}
                    {generatedSpec && (
                      <div className="p-6 rounded-2xl bg-[#fafafa] border border-[#171717]/[0.08] space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#171717]/[0.08] pb-4">
                          <div className="space-y-1">
                            <span className="text-xs font-mono text-[#16a34a] font-medium">
                              ✓ {generatedSpec.milestones.length} milestones ready
                            </span>
                            <h3 className="text-xl font-medium text-[#171717]">{generatedSpec.title}</h3>
                            <p className="text-sm text-[#525252] line-clamp-2">{generatedSpec.summary}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs text-[#737373]">Total budget</div>
                            <div className="text-3xl font-medium text-[#171717] tabular-nums">
                              ₹{generatedSpec.estimatedTotalUsd.toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Budget Increase / Decrease Range Control */}
                        {(() => {
                          const minUsd = Math.max(500, Math.round((generatedSpec.baseTotalUsd * 0.5) / 100) * 100);
                          const maxUsd = Math.min(25000, Math.round((generatedSpec.baseTotalUsd * 1.5) / 100) * 100);
                          return (
                            <div className="p-5 rounded-[12px] bg-white border border-[#171717]/[0.08] space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span className="font-medium text-[#171717]">
                                  Adjust budget (₹{minUsd.toLocaleString('en-IN')} – ₹{maxUsd.toLocaleString('en-IN')}):
                                </span>
                                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                                  <button
                                    type="button"
                                    onClick={() => handleBudgetChange(1)}
                                    className="px-3 py-1.5 rounded-[8px] bg-[#16a34a]/10 hover:bg-[#16a34a]/15 border border-[#16a34a]/25 text-[#16a34a] text-xs font-medium cursor-pointer"
                                    title="Set contract budget to ₹1 (100 paise) for live gateway hold & release testing"
                                  >
                                    Set ₹1 Live Test
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleBudgetChange(generatedSpec.estimatedTotalUsd - 200)}
                                    disabled={generatedSpec.estimatedTotalUsd <= minUsd}
                                    className="px-3 py-1.5 rounded-[8px] bg-[#f4f4f5] hover:bg-[#e4e4e7] border border-[#171717]/[0.08] font-medium disabled:opacity-40 cursor-pointer"
                                  >
                                    − ₹200
                                  </button>
                                  <span className="font-medium text-base text-[#16a34a]">
                                    ₹{generatedSpec.estimatedTotalUsd.toLocaleString('en-IN')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleBudgetChange(generatedSpec.estimatedTotalUsd + 200)}
                                    disabled={generatedSpec.estimatedTotalUsd >= maxUsd}
                                    className="px-3 py-1.5 rounded-[8px] bg-[#f4f4f5] hover:bg-[#e4e4e7] border border-[#171717]/[0.08] font-medium disabled:opacity-40 cursor-pointer"
                                  >
                                    + ₹200
                                  </button>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={minUsd}
                                max={maxUsd}
                                step={100}
                                value={generatedSpec.estimatedTotalUsd}
                                onChange={(e) => handleBudgetChange(Number(e.target.value))}
                                className="w-full accent-[#16a34a] cursor-pointer"
                              />
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {generatedSpec.milestones.map((ms) => {
                            const badge = getMilestoneLayerBadge(ms.title, ms.sequenceOrder);
                            return (
                              <div key={ms.sequenceOrder} className="p-5 rounded-[12px] bg-white border border-[#171717]/[0.08] space-y-2">
                                <div className="flex justify-between items-center gap-2">
                                  <span className="text-xs font-mono px-2.5 py-0.5 rounded-[6px] bg-[#f4f4f5] text-[#525252] border border-[#171717]/[0.08]">
                                    {badge.label}
                                  </span>
                                  <span className="text-base font-medium text-[#16a34a] tabular-nums">
                                    ₹{ms.agreedAmountUsd.toLocaleString('en-IN')}
                                  </span>
                                </div>
                                <div className="text-base font-medium text-[#171717]">{ms.title}</div>
                                <div className="text-xs text-[#525252] line-clamp-2">{ms.description}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* STEP 02: DEVELOPER DIRECTORY (LOCKED UNTIL STEP 1 IS COMPLETE) */}
                <section className="bg-white rounded-3xl p-4 sm:p-6 lg:p-7 border border-[rgba(11,31,23,0.08)] shadow-sm space-y-5 relative">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(11,31,23,0.06)] pb-4">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-[#0b1f17]">
                        Step 2 · Select Your Developer
                      </h2>
                      <p className="text-xs text-[#3d5248]">
                        {isScopeDone
                          ? 'AI matched your scope against verified engineer portfolios. Pick our recommendation or choose any engineer.'
                          : 'Complete Step 1 above to unlock AI-recommended developer matching.'}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#F8FAFC] text-[#0F172A] font-semibold border border-[#E2E8F0]">
                      {allShowcaseDevelopers.length} Engineers Available
                    </span>
                  </div>

                  {!isScopeDone && (
                    <div
                      data-testid="step2-locked-banner"
                      className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-semibold flex items-center justify-between gap-3"
                    >
                      <span>
                        🔒 Complete Step 1 (Generate Milestones &amp; Confirm Scope) first to unlock Developer Selection
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-200/70 text-amber-950 font-mono text-[10px] font-bold shrink-0">
                        STEP 1 REQUIRED
                      </span>
                    </div>
                  )}

                  {isScopeDone && aiRecommendation && (
                    <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-[#059669]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2.5 py-1 rounded-full bg-[#059669] text-white font-mono text-[10px] font-bold shrink-0">
                          ⭐ AI Recommended for Your Scope
                        </span>
                        <span className="font-bold text-[#0F172A] truncate">
                          {aiRecommendation.developer.name}
                        </span>
                        <span className="text-[#475569] hidden sm:inline truncate">
                          &mdash; {aiRecommendation.reason}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#059669] font-semibold">
                        You can also select any other engineer below
                      </span>
                    </div>
                  )}

                  <div
                    className={
                      !isScopeDone
                        ? 'opacity-50 pointer-events-none select-none transition-opacity'
                        : 'transition-opacity'
                    }
                  >
                    <DeveloperAccordionShowcase
                      developers={allShowcaseDevelopers}
                      selectedDeveloperId={selectedDeveloper.id}
                      recommendedDeveloperId={
                        isScopeDone ? aiRecommendation?.developer.userId : undefined
                      }
                      recommendationReason={aiRecommendation?.reason}
                      onSelectDeveloper={(chosen) => {
                        if (!isScopeDone) return;
                        setHasPickedDeveloper(true);
                        setSelectedDeveloper({
                          id: chosen.userId,
                          name: chosen.name,
                          title: chosen.headline,
                          avatar: chosen.avatar,
                          proofScore: 98,
                          completedMilestones: chosen.projects.length,
                          testPassRate: 100,
                          avgDeliveryDelayHours: 0,
                          skills: chosen.skills,
                          hourlyRateEquivalent: chosen.hourlyRate || 'Custom',
                          bio: chosen.bio,
                          verifiedBadges: ['Verified Profile'],
                          githubUser:
                            chosen.githubUrl.replace(/^https?:\/\/github\.com\//i, '') ||
                            chosen.name.toLowerCase(),
                          activeContracts: 0,
                        });
                      }}
                      onOpenFullProfile={(devProfile) => {
                        if (!isScopeDone) return;
                        setFullScreenProfile(devProfile);
                      }}
                    />
                  </div>
                </section>

                <DeveloperFullProfileModal
                  profile={fullScreenProfile}
                  onClose={() => setFullScreenProfile(null)}
                  onSelectToHire={(chosen) => {
                    setHasPickedDeveloper(true);
                    setSelectedDeveloper({
                      id: chosen.userId,
                      name: chosen.name,
                      title: chosen.headline,
                      avatar: chosen.avatar,
                      proofScore: 98,
                      completedMilestones: chosen.projects.length,
                      testPassRate: 100,
                      avgDeliveryDelayHours: 0,
                      skills: chosen.skills,
                      hourlyRateEquivalent: chosen.hourlyRate || 'Custom',
                      bio: chosen.bio,
                      verifiedBadges: ['Verified Profile'],
                      githubUser: chosen.githubUrl.replace(/^https?:\/\/github\.com\//i, '') || chosen.name.toLowerCase(),
                      activeContracts: 0,
                    });
                  }}
                />

                {/* STEP 03: FINALIZE & LOCK CONTRACT BAR */}
                <section className="bg-white rounded-3xl p-4 sm:p-6 border border-[rgba(11,31,23,0.08)] shadow-sm">
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="text-[10px] font-mono font-bold text-[#2f7a50] uppercase">
                        Contract Agreement Summary
                      </div>
                      <div className="text-base font-bold text-[#0b1f17]">
                        {unassignedContract?.title ||
                          generatedSpec?.title ||
                          'Generate Milestones Above to Define Contract Scope'}
                      </div>
                      <div className="text-sm text-[#3d5248]">
                        Client: <span className="font-semibold text-[#0b1f17]">{currentUser?.name || 'Client'}</span> · Developer:{' '}
                        <span className="font-semibold text-[#2f7a50]">{selectedDeveloper.name}</span> · Budget:{' '}
                        <span className="font-mono font-bold text-base">
                          ₹{(
                            unassignedContract
                              ? Math.round(unassignedContract.totalBudgetCents / 100)
                              : generatedSpec?.estimatedTotalUsd ?? 0
                          ).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
                      {!unassignedContract && generatedSpec && (
                        <button
                          type="button"
                          disabled={contractCreationLoading}
                          onClick={() => void handleFinalizeContract(true)}
                          className="w-full sm:w-auto px-5 py-3 min-h-[44px] rounded-full bg-white hover:bg-[#e9efe6] border border-[rgba(11,31,23,0.15)] text-[#0b1f17] text-xs font-semibold text-center transition cursor-pointer"
                        >
                          Save &amp; Assign Developer Later
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={
                          contractCreationLoading ||
                          (!unassignedContract && !generatedSpec && !isDemoUser)
                        }
                        onClick={() => setShowConfirmModal(true)}
                        className="w-full sm:w-auto px-5 sm:px-7 py-3 min-h-[44px] rounded-full bg-[#0b1f17] hover:bg-[#1a382c] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold text-center transition shadow-sm whitespace-normal sm:whitespace-nowrap cursor-pointer"
                      >
                        {contractCreationLoading
                          ? 'Finalizing Contract...'
                          : unassignedContract
                          ? 'Assign Developer & Finalize Contract'
                          : !generatedSpec && !isDemoUser
                          ? '⬆️ Generate Milestones First'
                          : 'Confirm & Finalize Contract'}
                      </button>
                    </div>
                  </div>
                  {contractCreationError && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                      {contractCreationError}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* FINALIZE CONFIRMATION MODAL */}
            {showConfirmModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0b1f17]/50 backdrop-blur-sm">
                <div className="bg-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-[rgba(11,31,23,0.12)] shadow-2xl">
                  <div className="space-y-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e9efe6] text-[#2f7a50] text-[10px] font-mono font-bold uppercase">
                      Final Contract Lock
                    </span>
                    <h3 className="text-lg font-bold text-[#0b1f17]">
                      Ready to finalize this contract?
                    </h3>
                    <p className="text-sm text-[#3d5248] leading-relaxed">
                      Once confirmed, the project scope, budget (
                      <strong className="text-[#0b1f17]">
                        ₹{(
                          unassignedContract
                            ? Math.round(unassignedContract.totalBudgetCents / 100)
                            : generatedSpec?.estimatedTotalUsd ?? 0
                        ).toLocaleString('en-IN')}
                      </strong>
                      ), and assigned developer (<strong className="text-[#2f7a50]">{selectedDeveloper.name}</strong>) are locked and cannot be changed on this page.
                    </p>
                  </div>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowConfirmModal(false)}
                      className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-full bg-[#f6f5f0] hover:bg-[#ecebe4] text-xs font-semibold text-[#0b1f17] text-center cursor-pointer"
                    >
                      Go Back &amp; Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleFinalizeContract(false)}
                      className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#059669] hover:bg-[#047857] text-xs font-bold text-white text-center shadow-sm cursor-pointer"
                    >
                      Yes, Finalize &amp; Lock Contract
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ============================================================ */
          /* DEVELOPER WORKSPACE VIEW (CLEAN: ASSIGNED CONTRACTS ONLY)    */
          /* ============================================================ */
          <div className="space-y-6">
            {/* Developer Real Credentials Summary (Zero Fake Seed Numbers) */}
            <section className="bg-white rounded-3xl p-4 sm:p-6 lg:p-7 border border-[rgba(11,31,23,0.08)] shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#0b1f17] text-white font-black text-lg flex items-center justify-center shadow-sm shrink-0">
                    {getInitials(currentUser?.name || 'Developer')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[#0b1f17]">{currentUser?.name || 'Developer'}</h2>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#c8f542] text-[#0b1f17] font-bold">
                        VERIFIED ENGINEER
                      </span>
                    </div>
                    <p className="text-xs text-[#6b7f75]">
                      {devProfileSaved?.headline || 'Publish your headline & skills on Workspace Home'}
                    </p>
                  </div>
                </div>

                <span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#e3f0e7] text-[#1b4332] font-semibold">
                  {devProfileSaved?.availability || 'Available Now'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)]">
                  <div className="text-[10px] font-mono text-[#6b7f75]">ASSIGNED CONTRACTS</div>
                  <div className="text-xl font-black text-[#0b1f17] mt-0.5">{contracts?.length ?? 0}</div>
                </div>
                <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)]">
                  <div className="text-[10px] font-mono text-[#6b7f75]">PORTFOLIO PROJECTS</div>
                  <div className="text-xl font-black text-[#2f7a50] mt-0.5">
                    {devProfileSaved?.projects?.length ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.06)]">
                  <div className="text-[10px] font-mono text-[#6b7f75]">HOURLY RATE</div>
                  <div className="text-xl font-black text-[#0b1f17] mt-0.5">
                    {devProfileSaved?.hourlyRate || 'Custom'}
                  </div>
                </div>
              </div>
            </section>

            {/* MY ASSIGNED CLIENT CONTRACTS */}
            <section className="bg-white rounded-3xl p-4 sm:p-6 lg:p-7 border border-[rgba(11,31,23,0.08)] shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(11,31,23,0.06)] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0b1f17]">My Assigned Client Contracts</h2>
                  <p className="text-xs text-[#3d5248]">
                    Active software projects explicitly assigned to {currentUser?.name || 'you'}.
                  </p>
                </div>
                <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#edf6f0] text-[#1c4b31] font-bold border border-[#a8d8b9]">
                  {contracts?.length ?? 0} Assigned
                </span>
              </div>

              {!contracts || contracts.length === 0 ? (
                <div className="p-6 sm:p-8 rounded-2xl bg-[#f6f5f0] border border-dashed border-[rgba(11,31,23,0.15)] text-center space-y-2">
                  <div className="text-sm font-bold text-[#0b1f17]">No Contracts Assigned Yet</div>
                  <p className="text-xs text-[#6b7f75] max-w-md mx-auto">
                    Unassigned projects stay hidden until a client explicitly selects you from the Developer Directory.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {contracts.map((contract) => (
                    <div
                      key={contract.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#2563eb] transition"
                    >
                      <div className="space-y-1.5 max-w-2xl min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0b1f17]">{contract.title}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#e9efe6] text-[#2f7a50] font-bold">
                            {contract.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#3d5248] leading-relaxed">{contract.description}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#6b7f75]">
                          <span>
                            Client: <strong className="text-[#0b1f17]">{getContractPartyNames(contract.id)?.clientName || 'Client'}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Milestones: <strong className="text-[#0b1f17]">{contract.milestones?.length || 1}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Budget: <strong className="text-[#2f7a50]">₹{(contract.totalBudgetCents / 100).toLocaleString('en-IN')}</strong>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectContract?.(contract.id);
                          navigate('/reviews');
                        }}
                        className="w-full md:w-auto justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold transition shadow-sm whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <span>Work on Deliverables</span>
                        <span>&rarr;</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

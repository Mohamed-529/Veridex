import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from '../../router/Router.tsx';
import type { Contract, CurrencyCode, RequiredProofType, User } from '../../types/domain.ts';
import { saveLocalContract } from '../../utils/localWorkflowStore.ts';
import { apiUrl } from '../../utils/apiClient.ts';
import {
  generateFunctionalMilestonesForPrompt,
  getMilestoneLayerBadge,
  validateHttpsUrl,
  validateMeaningfulText,
  type MilestoneDeliveryMode,
} from '../../utils/inputValidation.ts';

interface DirectoryDeveloper {
  id: string;
  name: string;
  email?: string;
  title: string;
  badge: string;
  avatar: string;
  skills: string[];
  proofLink: string;
}

const DEFAULT_SEED_DEVELOPER: DirectoryDeveloper = {
  id: 'dev_01',
  name: 'Marcus Chen',
  email: 'marcus.dev@cloudbuilders.example',
  title: 'Principal Full-Stack & Verification Engineer',
  badge: 'SQLite Verified · Seed Developer',
  avatar: 'MC',
  skills: ['TypeScript', 'React', 'Node.js', 'SQLite'],
  proofLink: 'https://github.com/Mohamed-529/Veridex',
};

interface MilestoneDraft {
  sequenceOrder: number;
  title: string;
  description: string;
  agreedAmount: number;
  deadlineIso: string;
  acceptanceCriteria: Array<{
    id: string;
    title: string;
    description: string;
    requiredProofType: RequiredProofType;
  }>;
}

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  currentUser?: User | null;
  onSuccess: (newContract?: any) => Promise<void> | void;
}

type IntakeTab = 'AI_QUICK_SPEC' | 'UPLOAD_FILE' | 'MANUAL_SPEC';
type WizardStep = 1 | 2 | 3;

export function CreateProjectModal({
  isOpen,
  onClose,
  token,
  currentUser,
  onSuccess,
}: CreateProjectModalProps) {
  const navigate = useNavigate();

  const [availableDevelopers, setAvailableDevelopers] = useState<DirectoryDeveloper[]>([
    DEFAULT_SEED_DEVELOPER,
  ]);
  const [developersError, setDevelopersError] = useState<string | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  useEffect(() => {
    if (!isOpen || !token) return;
    let cancelled = false;
    setDevelopersError(null);
    void (async () => {
      try {
        const res = await fetch(apiUrl('/api/v1/users/developers'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ct = res.headers.get('content-type') ?? '';
        if (!ct.includes('application/json')) return;
        const data = (await res.json()) as {
          developers?: Array<{ id: string; name: string; email: string }>;
          error?: { message?: string };
        };
        if (!res.ok) {
          if (!cancelled) {
            setDevelopersError(
              data.error?.message || `Failed to load developer directory (HTTP ${res.status}).`
            );
          }
          return;
        }
        const rows = Array.isArray(data.developers) ? data.developers : [];
        if (!cancelled && rows.length > 0) {
          const mapped: DirectoryDeveloper[] = rows.map((dev) => ({
            id: dev.id,
            name: dev.name,
            email: dev.email,
            title: 'Registered Developer Account',
            badge: `Verified SQLite Account · ${dev.id}`,
            avatar: dev.name
              .split(/\s+/)
              .map((w) => w[0] || '')
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            skills: ['TypeScript', 'Node.js', 'GitHub PRs'],
            proofLink: 'https://github.com/Mohamed-529/Veridex',
          }));
          setAvailableDevelopers(mapped);
          setSelectedDeveloperId((prev) =>
            prev && mapped.some((m) => m.id === prev) ? prev : mapped[0].id
          );
        }
      } catch {
        if (!cancelled) {
          setDevelopersError('Could not reach backend developer directory.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, token]);

  // 3-Step Wizard State (Step 1: Project Intake Only -> Step 2: Suggested Developers & Generated Milestones -> Step 3: Confirmation Summary Card)
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [activeTab, setActiveTab] = useState<IntakeTab>('AI_QUICK_SPEC');
  const [deliveryMode, setDeliveryMode] = useState<MilestoneDeliveryMode>('EXISTING_CODEBASE');

  // Assigned Developer Selection (real SQLite developer id)
  const [selectedDeveloperId, setSelectedDeveloperId] = useState<string | null>('dev_01');

  // Tab 1: AI Quick Spec Input
  const [promptInput, setPromptInput] = useState('');

  // Tab 2: Document Upload State
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileText, setUploadedFileText] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Tab 3: Reference URLs & Manual Brief
  const [figmaUrl, setFigmaUrl] = useState('');
  const [referenceWebsiteUrl, setReferenceWebsiteUrl] = useState('');
  const [githubRepoOrIssueUrl, setGithubRepoOrIssueUrl] = useState('');

  // Generated Structured Contract State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([]);

  const [isParsing, setIsParsing] = useState(false);
  const [parseNotice, setParseNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoAutoFilled, setDemoAutoFilled] = useState(false);

  if (!isOpen) return null;

  const handleAutoFillDemoContract = () => {
    const devTarget =
      availableDevelopers.find((d) => d.name.includes('Mohamed') || d.id === 'dev_01') ??
      availableDevelopers[0];
    setSelectedDeveloperId(devTarget?.id ?? 'dev_01');
    setDeliveryMode('EXISTING_CODEBASE');
    setActiveTab('AI_QUICK_SPEC');
    setPromptInput(
      'Build Veridex Core Milestone with OAuth2 authentication, Tri-Agent GitHub AST verification, deterministic policy engine, and INR UPI escrow settlement.'
    );
    setTitle('Veridex Core Milestone — OAuth2 & Escrow Engine');
    setDescription(
      'Milestone-governed software delivery contract for OAuth2 authentication, Tri-Agent AI verification, and deterministic INR UPI escrow settlement.'
    );
    setMilestones([
      {
        sequenceOrder: 1,
        title: 'Milestone 1: Veridex Core Engine & Escrow Settlement',
        description:
          'Implement multi-agent GitHub AST verification, deterministic policy cap calculation, and INR UPI escrow settlement ledger.',
        agreedAmount: 2500,
        deadlineIso: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        acceptanceCriteria: [
          {
            id: 'ac_demo_01',
            title: 'Tri-Agent GitHub PR & AST Verification',
            description: 'Evidence, Risk, and Arbitrator agents verify repository source tree and commit SHA.',
            requiredProofType: 'PULL_REQUEST',
          },
          {
            id: 'ac_demo_02',
            title: 'Automated Test Suite & Coverage Gate',
            description: 'Automated test suite passing >=90% statement coverage with deterministic policy math.',
            requiredProofType: 'CI_TESTS',
          },
          {
            id: 'ac_demo_03',
            title: 'Zero Critical/High Security Vulnerabilities',
            description: 'Static and dependency security scan free of critical or high CVEs.',
            requiredProofType: 'SECURITY_SCAN',
          },
        ],
      },
    ]);
    setDemoAutoFilled(true);
    setParseNotice({
      type: 'success',
      message: 'Auto-filled Veridex Core Milestone (₹2,500) assigned to Mohamed-529 with 3 acceptance criteria.',
    });
  };

  const totalBudgetDollars = milestones.reduce((sum, m) => sum + (Number(m.agreedAmount) || 0), 0);
  const totalBudgetCents = totalBudgetDollars * 100;

  // Real-time validation for Step 1 tabs
  const promptError = validateMeaningfulText(promptInput, {
    minChars: 15,
    minWords: 3,
    customErrorMessage: 'Please enter a clear, meaningful project description using real words.',
  });
  const figmaUrlError = figmaUrl.trim() ? validateHttpsUrl(figmaUrl, false, 'Figma Prototype URL') : null;
  const refUrlError = referenceWebsiteUrl.trim()
    ? validateHttpsUrl(referenceWebsiteUrl, false, 'Reference Website URL')
    : null;
  const githubLinkError = githubRepoOrIssueUrl.trim()
    ? validateHttpsUrl(githubRepoOrIssueUrl, false, 'GitHub Target Repo or Issue URL')
    : null;

  const isStep1Valid =
    activeTab === 'AI_QUICK_SPEC'
      ? !promptError
      : activeTab === 'UPLOAD_FILE'
      ? Boolean(uploadedFileName)
      : Boolean(figmaUrl.trim() || referenceWebsiteUrl.trim() || githubRepoOrIssueUrl.trim()) &&
        !figmaUrlError &&
        !refUrlError &&
        !githubLinkError;

  const buildFunctionalMilestonesFromSource = (sourceText: string, fileName?: string) => {
    const cleanSource = sourceText.trim() || fileName || 'Full-Stack Verifiable Software Application';
    const customHeadline = fileName
      ? fileName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      : cleanSource
          .replace(/^(build|create|develop|design|make)\s+(an?\s+|the\s+)?/i, '')
          .replace(/[.!?]+$/, '')
          .slice(0, 64);
    const derivedTitle =
      customHeadline.length >= 4
        ? customHeadline.charAt(0).toUpperCase() + customHeadline.slice(1)
        : 'Full-Stack Verifiable Software Contract';

    const templates = generateFunctionalMilestonesForPrompt(cleanSource);
    const now = Date.now();
    const draftMilestones: MilestoneDraft[] = templates.map((t, idx) => ({
      sequenceOrder: t.sequenceOrder,
      title: t.title,
      description: t.description,
      agreedAmount: t.agreedAmountUsd,
      deadlineIso: new Date(now + (idx + 1) * 10 * 24 * 60 * 60 * 1000).toISOString(),
      acceptanceCriteria: t.acceptanceCriteria.map((ac) => ({
        id: ac.id,
        title: ac.title,
        description: ac.description,
        requiredProofType: ac.requiredProofType,
      })),
    }));

    setTitle(derivedTitle);
    setDescription(
      `Milestone-governed software delivery contract for "${derivedTitle}" (${
        deliveryMode === 'FULL_STACK_APP'
          ? 'Mode 2: GitHub PR + Live Embarko Deployment'
          : 'Mode 1: GitHub PR & Commit Verification'
      }).`
    );
    setMilestones(draftMilestones);
  };

  const handleFileSelected = async (file: File) => {
    setUploadedFileName(file.name);
    setParseNotice(null);
    try {
      const text = await file.text();
      setUploadedFileText(text.slice(0, 5000));
    } catch {
      setUploadedFileText(file.name);
    }
  };

  // Step 1 -> Step 2 Transition
  const handleContinueToStep2 = () => {
    setParseNotice(null);
    setError(null);

    if (activeTab === 'AI_QUICK_SPEC') {
      if (promptError) {
        setParseNotice({ type: 'error', message: promptError });
        return;
      }
      setIsParsing(true);
      buildFunctionalMilestonesFromSource(promptInput);
      setIsParsing(false);
      setWizardStep(2);
      return;
    }

    if (activeTab === 'UPLOAD_FILE') {
      if (!uploadedFileName) {
        setParseNotice({
          type: 'error',
          message: 'Please upload a specification document (.md, .txt, .json, .yaml, .pdf) before continuing.',
        });
        return;
      }
      buildFunctionalMilestonesFromSource(uploadedFileText, uploadedFileName);
      setWizardStep(2);
      return;
    }

    // MANUAL_SPEC (Links)
    if (!figmaUrl.trim() && !referenceWebsiteUrl.trim() && !githubRepoOrIssueUrl.trim()) {
      setParseNotice({
        type: 'error',
        message: 'Please provide at least one valid HTTPS reference link (Figma, Website, or GitHub URL).',
      });
      return;
    }
    if (figmaUrlError || refUrlError || githubLinkError) {
      setParseNotice({
        type: 'error',
        message: figmaUrlError || refUrlError || githubLinkError || 'Invalid URL format.',
      });
      return;
    }
    const combinedLinks = [figmaUrl.trim(), referenceWebsiteUrl.trim(), githubRepoOrIssueUrl.trim()]
      .filter(Boolean)
      .join(' · ');
    buildFunctionalMilestonesFromSource(`Full-Stack Web & API Build (${combinedLinks})`);
    setWizardStep(2);
  };

  const handleMilestoneAmountChange = (index: number, amount: number) => {
    setMilestones((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, agreedAmount: Math.max(50, amount) } : m))
    );
  };

  // Step 3 Final Submission: Lock Escrow & Confirm Contract
  const handleFinalLockContract = async () => {
    setError(null);
    setError(null);
    setLoading(true);

    const chosenDev =
      availableDevelopers.find((d) => d.id === selectedDeveloperId) ?? availableDevelopers[0];
    if (!chosenDev) {
      setError('Please select a registered developer account from the directory.');
      setLoading(false);
      return;
    }

    const developerId = chosenDev.id;
    const developerName = chosenDev.name;
    const clientName = currentUser?.name ?? 'Client';
    const contractTitle = title.trim() || 'Verifiable Software Delivery Contract';
    const contractDescription =
      description.trim() || 'Milestone-governed software delivery contract.';
    const policyRules = {
      requirePassingCi: true,
      requireSecurityScan: true,
      maxAllowedCriticalVulns: 0,
      maxAllowedHighVulns: 0,
      allowPartialPayout: true,
      latePenaltyDailyBps: 100,
    };

    try {
      const res = await fetch(apiUrl('/api/v1/contracts'), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: contractTitle,
          description: contractDescription,
          totalBudgetCents,
          currency,
          developerId,
          policyRules,
          milestones: milestones.map((m, idx) => ({
            sequenceOrder: idx + 1,
            title: m.title,
            description: m.description,
            agreedAmountCents: Math.round((Number(m.agreedAmount) || 0) * 100),
            deadlineIso: m.deadlineIso,
            acceptanceCriteria: m.acceptanceCriteria,
          })),
        }),
      });

      const ct = res.headers.get('content-type') ?? '';
      const data = ct.includes('application/json')
        ? ((await res.json().catch(() => null)) as {
            contract?: Contract;
            error?: { code?: string; message?: string };
          } | null)
        : null;

      if (!res.ok) {
        const msg =
          data?.error?.message ||
          `Backend rejected contract creation (HTTP ${res.status}). Verify developer assignment and milestone fields.`;
        setError(msg);
        setLoading(false);
        return;
      }

      if (!data?.contract?.id) {
        setError('Backend did not return a created contract record.');
        setLoading(false);
        return;
      }

      // Immediately activate the contract so the assigned developer can accept it
      let finalContract: Contract = data.contract;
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
      if (activateRes.ok) {
        const actData = (await activateRes.json().catch(() => null)) as {
          contract?: Contract;
        } | null;
        if (actData?.contract?.id) {
          finalContract = actData.contract;
        }
      }

      saveLocalContract(finalContract, clientName, developerName, deliveryMode);
      await onSuccess(finalContract);
      setLoading(false);
      onClose();
      navigate('/contracts');
      return;
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to reach backend API to create contract: ${err.message}`
          : 'Unable to reach backend API to create contract.'
      );
      setLoading(false);
      return;
    }
  };

  const chosenDeveloperObj = availableDevelopers.find((d) => d.id === selectedDeveloperId) ?? null;
  const finalDeadlineDate =
    milestones[milestones.length - 1]?.deadlineIso?.slice(0, 10) ??
    new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0b1f17]/40 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#f6f5f0] border border-[rgba(11,31,23,0.12)] rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto touch-scroll pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl flex flex-col font-sans text-[#0b1f17]">
        {/* HEADER WITH 3-STEP WIZARD INDICATOR */}
        <div className="px-4 sm:px-6 pt-2.5 sm:pt-4 pb-3.5 sm:pb-4 border-b border-[rgba(11,31,23,0.08)] bg-white sticky top-0 z-20">
          <div aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-2 sm:hidden" />
          <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-[10px] font-mono font-medium px-2.5 py-0.5 rounded-full bg-[#e9efe6] text-[#2f7a50] border border-[rgba(47,122,80,0.15)] uppercase">
                CLIENT CONTRACT STUDIO · STEP {wizardStep} OF 3
              </span>
              <span className="text-[10px] text-[#6b7f75] font-mono">
                {wizardStep === 1
                  ? '1. Project Intake'
                  : wizardStep === 2
                  ? '2. Milestones & Developer Match'
                  : '3. Escrow Lock Confirmation'}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0b1f17] tracking-tight mt-1">
              Create New Software Contract
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f6f5f0] hover:bg-[#ecebe4] text-[#3d5248] hover:text-[#0b1f17] flex items-center justify-center border border-[rgba(11,31,23,0.1)] text-xs transition cursor-pointer shrink-0"
          >
            ✕
          </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 1-CLICK DEMO AUTO-FILL BAR AT TOP OF MODAL                     */}
        {/* ============================================================== */}
        <div className="px-4 sm:px-6 pt-3 pb-1 space-y-2.5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}
          {developersError && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
              {developersError}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[rgba(11,31,23,0.08)]">
            <span className="text-[11px] font-semibold text-[#0b1f17]">Contract Currency:</span>
            <div className="flex items-center gap-1.5">
              {(['INR', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer ${
                    currency === code
                      ? 'bg-[#146C4E] text-white'
                      : 'bg-[#F7F5EE] text-[#3D4D44] border border-[#E6E2D6]'
                  }`}
                >
                  {code === 'INR' ? '₹ INR (Razorpay)' : '$ USD'}
                </button>
              ))}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#E8F3EE] border border-[#146C4E]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[10px] font-mono font-bold text-[#146C4E] uppercase tracking-wider">
                1-Click Hackathon Demo Quick-Fill
              </div>
              <div className="text-xs text-[#132019] font-medium">
                Populate contract title, developer (<code className="font-mono font-bold">Mohamed-529</code>), ₹2,500 milestone, and 3 acceptance criteria
              </div>
            </div>
            <button
              type="button"
              data-testid="autofill-demo-contract-btn"
              onClick={handleAutoFillDemoContract}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[40px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
            >
              ⚡ Auto-Fill Demo Contract (Veridex Core Milestone — ₹2,500)
            </button>
          </div>

          {demoAutoFilled && (
            <div className="mt-3 p-4 rounded-2xl bg-white border-2 border-[#146C4E] space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded bg-[#E8F3EE] text-[#146C4E] text-[10px] font-mono font-bold">
                    READY TO ASSIGN &middot; MOHAMED-529
                  </span>
                  <h3 className="text-sm font-bold text-[#132019] mt-1">{title}</h3>
                </div>
                <div className="text-right font-mono">
                  <div className="text-[10px] text-[#526058]">Milestone Budget</div>
                  <div className="text-base font-bold text-[#146C4E]">₹2,500.00</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                <div className="p-2.5 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6]">
                  <span className="text-[#526058] block text-[10px]">DEVELOPER</span>
                  <strong className="text-[#132019]">Mohamed-529</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6]">
                  <span className="text-[#526058] block text-[10px]">TARGET REPO</span>
                  <strong className="text-[#132019] truncate block">Mohamed-529/Veridex</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F7F5EE] border border-[#E6E2D6]">
                  <span className="text-[#526058] block text-[10px]">ACCEPTANCE GATES</span>
                  <strong className="text-[#146C4E]">3/3 (PR · CI · Security)</strong>
                </div>
              </div>

              <button
                type="button"
                data-testid="create-and-assign-contract-btn"
                disabled={loading}
                onClick={() => void handleFinalLockContract()}
                className="w-full py-3 min-h-[44px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
              >
                {loading
                  ? 'Creating & Assigning Contract...'
                  : '✓ Create & Assign Contract (₹2,500 → Mohamed-529) →'}
              </button>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* STEP 1 — PROJECT INTAKE ONLY                                   */}
        {/* ============================================================== */}
        {wizardStep === 1 && (
          <div className="p-3.5 sm:p-6 space-y-5 text-xs">
            {/* 3-TAB INTAKE SELECTOR */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-[#e9efe6]/70 rounded-2xl border border-[rgba(11,31,23,0.08)]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('AI_QUICK_SPEC');
                  setParseNotice(null);
                }}
                className={`py-2.5 px-3 min-h-[42px] rounded-xl text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'AI_QUICK_SPEC'
                    ? 'bg-white text-[#0b1f17] shadow-sm font-semibold'
                    : 'text-[#3d5248] hover:text-[#0b1f17]'
                }`}
              >
                <span>✨</span>
                <span>AI Quick Spec</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('UPLOAD_FILE');
                  setParseNotice(null);
                }}
                className={`py-2.5 px-3 min-h-[42px] rounded-xl text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'UPLOAD_FILE'
                    ? 'bg-white text-[#0b1f17] shadow-sm font-semibold'
                    : 'text-[#3d5248] hover:text-[#0b1f17]'
                }`}
              >
                <span>📄</span>
                <span>Upload PRD / File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('MANUAL_SPEC');
                  setParseNotice(null);
                }}
                className={`py-2.5 px-3 min-h-[42px] rounded-xl text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'MANUAL_SPEC'
                    ? 'bg-white text-[#0b1f17] shadow-sm font-semibold'
                    : 'text-[#3d5248] hover:text-[#0b1f17]'
                }`}
              >
                <span>🔗</span>
                <span>Links &amp; Manual</span>
              </button>
            </div>

            {/* Milestone Delivery Mode Selector */}
            <div className="p-3.5 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-[#0b1f17]">
                  Milestone Delivery Mode:
                </span>
                <span className="text-[10px] font-mono text-[#2f7a50] font-semibold">
                  {deliveryMode === 'FULL_STACK_APP'
                    ? 'Mode 2: GitHub PR + Live .embarko.app'
                    : 'Mode 1: GitHub PR + Commit SHA'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('EXISTING_CODEBASE')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    deliveryMode === 'EXISTING_CODEBASE'
                      ? 'bg-[#0b1f17] text-white border-[#0b1f17]'
                      : 'bg-[#f6f5f0] text-[#0b1f17] border-[rgba(11,31,23,0.1)]'
                  }`}
                >
                  <div className="font-bold text-[11px]">Mode 1 — Existing Codebase / Feature Update</div>
                  <div className={`text-[10px] mt-0.5 ${deliveryMode === 'EXISTING_CODEBASE' ? 'text-[#c8f542]' : 'text-[#6b7f75]'}`}>
                    Requires GitHub Repo + PR + Commit SHA + Branch.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMode('FULL_STACK_APP')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    deliveryMode === 'FULL_STACK_APP'
                      ? 'bg-[#0b1f17] text-white border-[#0b1f17]'
                      : 'bg-[#f6f5f0] text-[#0b1f17] border-[rgba(11,31,23,0.1)]'
                  }`}
                >
                  <div className="font-bold text-[11px]">Mode 2 — New Full-Stack Application Build</div>
                  <div className={`text-[10px] mt-0.5 ${deliveryMode === 'FULL_STACK_APP' ? 'text-[#c8f542]' : 'text-[#6b7f75]'}`}>
                    Requires GitHub PR + mandatory Live Embarko URL (*.embarko.app).
                  </div>
                </button>
              </div>
            </div>

            {/* TAB 1: AI QUICK SPEC */}
            {activeTab === 'AI_QUICK_SPEC' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0b1f17]">
                    Describe what you want to build in plain words:
                  </span>
                  <span className="text-[10px] font-mono text-[#2f7a50] bg-[#e9efe6] px-2 py-0.5 rounded-full shrink-0">
                    AI Functional Layers
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={promptInput}
                  onChange={(e) => {
                    setPromptInput(e.target.value);
                    if (parseNotice) setParseNotice(null);
                  }}
                  placeholder="e.g. Build an AI Milestone Verification API with responsive React frontend, FastAPI backend, SQLite database, and PayPal escrow release."
                  className={`w-full px-3.5 py-3 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] placeholder:text-[#6b7f75] outline-none font-sans transition ${
                    promptInput.trim().length > 0 && promptError
                      ? 'border-[#dc2626] ring-2 ring-[#dc2626]/20 bg-[#fdf2f2]/40'
                      : 'border-[rgba(11,31,23,0.12)] focus:border-[#2f7a50]'
                  }`}
                />
                {promptInput.trim().length > 0 && promptError && (
                  <p className="text-[11px] font-semibold text-[#dc2626]">⚠️ {promptError}</p>
                )}
              </div>
            )}

            {/* TAB 2: UPLOAD PRD / FILE */}
            {activeTab === 'UPLOAD_FILE' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFileSelected(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-7 rounded-2xl border-2 border-dashed text-center cursor-pointer transition space-y-2 ${
                  isDragging
                    ? 'border-[#2f7a50] bg-[#e9efe6]'
                    : 'border-[rgba(11,31,23,0.18)] bg-white hover:border-[#2f7a50]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.txt,.json,.yaml,.yml,.pdf,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileSelected(file);
                  }}
                />
                <div className="text-2xl">📄</div>
                <div className="font-semibold text-[#0b1f17] text-sm">
                  {uploadedFileName
                    ? `Uploaded: ${uploadedFileName}`
                    : 'Drop your PRD, OpenAPI, or Spec Document here'}
                </div>
                <p className="text-[11px] text-[#6b7f75]">
                  Supports Markdown (.md), OpenAPI (.json / .yaml), Text (.txt), PDF, or Word (.docx)
                </p>
              </div>
            )}

            {/* TAB 3: LINKS & MANUAL */}
            {activeTab === 'MANUAL_SPEC' && (
              <div className="p-5 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] space-y-3 shadow-xs">
                <div className="font-semibold text-[#0b1f17]">
                  Paste Reference Links (HTTPS required):
                </div>
                <div className="space-y-2.5">
                  <div>
                    <input
                      type="url"
                      value={figmaUrl}
                      onChange={(e) => setFigmaUrl(e.target.value)}
                      placeholder="Figma Prototype URL (https://www.figma.com/design/...)"
                      className={`w-full px-3.5 py-2 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] placeholder:text-[#6b7f75] outline-none ${
                        figmaUrlError ? 'border-[#dc2626]' : 'border-[rgba(11,31,23,0.1)] focus:border-[#2f7a50]'
                      }`}
                    />
                    {figmaUrlError && (
                      <p className="text-[11px] font-semibold text-[#dc2626] pt-0.5">⚠️ {figmaUrlError}</p>
                    )}
                  </div>
                  <div>
                    <input
                      type="url"
                      value={referenceWebsiteUrl}
                      onChange={(e) => setReferenceWebsiteUrl(e.target.value)}
                      placeholder="Live Reference App / Embarko Site (https://app.embarko.app)"
                      className={`w-full px-3.5 py-2 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] placeholder:text-[#6b7f75] outline-none ${
                        refUrlError ? 'border-[#dc2626]' : 'border-[rgba(11,31,23,0.1)] focus:border-[#2f7a50]'
                      }`}
                    />
                    {refUrlError && (
                      <p className="text-[11px] font-semibold text-[#dc2626] pt-0.5">⚠️ {refUrlError}</p>
                    )}
                  </div>
                  <div>
                    <input
                      type="url"
                      value={githubRepoOrIssueUrl}
                      onChange={(e) => setGithubRepoOrIssueUrl(e.target.value)}
                      placeholder="GitHub Target Repo or Issue (https://github.com/owner/repo)"
                      className={`w-full px-3.5 py-2 rounded-xl bg-[#f6f5f0] border text-[#0b1f17] placeholder:text-[#6b7f75] outline-none ${
                        githubLinkError ? 'border-[#dc2626]' : 'border-[rgba(11,31,23,0.1)] focus:border-[#2f7a50]'
                      }`}
                    />
                    {githubLinkError && (
                      <p className="text-[11px] font-semibold text-[#dc2626] pt-0.5">⚠️ {githubLinkError}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {parseNotice && (
              <div
                className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
                  parseNotice.type === 'success'
                    ? 'bg-[#edf6f0] text-[#1c4b31] border border-[#a8d8b9]'
                    : 'bg-[#fdf2f2] text-[#a62b2b] border border-[#f3c2c2]'
                }`}
              >
                <span>{parseNotice.type === 'success' ? '✓' : '⚠️'}</span>
                <span>{parseNotice.message}</span>
              </div>
            )}

            {/* Primary CTA Button: Continue to Developer Match -> */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={!isStep1Valid || isParsing}
                onClick={handleContinueToStep2}
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue to Developer Match &rarr;</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STEP 2 — SUGGESTED DEVELOPERS & GENERATED MILESTONES           */}
        {/* ============================================================== */}
        {wizardStep === 2 && (
          <div className="p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setWizardStep(1)}
                className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#e9efe6] border border-[rgba(11,31,23,0.12)] text-[#0b1f17] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>&larr; Back</span>
              </button>
              <span className="text-[11px] font-mono text-[#2f7a50] font-semibold">
                {milestones.length} Functional Layer Milestones Generated
              </span>
            </div>

            {/* Generated Functional Milestones with Color-Coded Pill Badges */}
            <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] space-y-3">
              <div className="flex items-center justify-between border-b border-[rgba(11,31,23,0.06)] pb-2.5">
                <div>
                  <div className="text-xs font-bold text-[#0b1f17]">{title}</div>
                  <div className="text-[11px] text-[#6b7f75]">
                    Structured functional layers — pay only as each layer is verified
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-[10px] text-[#6b7f75]">Total Escrow Budget</div>
                  <div className="text-sm font-bold text-[#2f7a50]">
                    ${totalBudgetDollars.toLocaleString()} USD
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {milestones.map((m, idx) => {
                  const badge = getMilestoneLayerBadge(m.title, m.sequenceOrder);
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[#f6f5f0] border border-[rgba(11,31,23,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${badge.colorClass}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-bold text-[#0b1f17] text-xs">{m.title}</span>
                        </div>
                        <p className="text-[11px] text-[#3d5248]">{m.description}</p>
                      </div>

                      <div className="flex items-center gap-1.5 font-mono shrink-0">
                        <span className="text-[#6b7f75]">$</span>
                        <input
                          type="number"
                          min={50}
                          value={m.agreedAmount}
                          onChange={(e) => handleMilestoneAmountChange(idx, Number(e.target.value))}
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-[rgba(11,31,23,0.12)] text-[#0b1f17] text-xs font-bold text-right"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recommended Developers Matched by Proof-of-Work & Skills */}
            <div className="p-4 rounded-2xl bg-white border border-[rgba(11,31,23,0.08)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[#0b1f17]">
                    Recommended Developers (Matched by Proof-of-Work &amp; Skills)
                  </h3>
                  <p className="text-[11px] text-[#6b7f75]">
                    Select a developer below or skip to assign a developer later.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeveloperId(null);
                    setWizardStep(3);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#f6f5f0] hover:bg-[#e9efe6] border border-[rgba(11,31,23,0.15)] text-[#0b1f17] text-[11px] font-semibold transition cursor-pointer"
                >
                  Select Developer Later &rarr;
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {availableDevelopers.map((dev) => {
                  const isSelected = selectedDeveloperId === dev.id;
                  return (
                    <div
                      key={dev.id}
                      className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-2.5 ${
                        isSelected
                          ? 'border-[#2f7a50] bg-[#edf6f0]/70 ring-1 ring-[#2f7a50]'
                          : 'border-[rgba(11,31,23,0.1)] bg-[#f6f5f0]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-[#0b1f17] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                              {dev.avatar}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0b1f17] truncate">{dev.name}</div>
                              <div className="text-[10px] text-[#3d5248] truncate">{dev.title}</div>
                            </div>
                          </div>
                          <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white text-[#2f7a50] border border-[rgba(47,122,80,0.2)] shrink-0">
                            {dev.badge}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {dev.skills.slice(0, 4).map((sk) => (
                            <span
                              key={sk}
                              className="px-2 py-0.5 rounded bg-white border border-[rgba(11,31,23,0.08)] text-[9px] font-mono text-[#0b1f17]"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>

                        <div className="text-[10px] font-mono text-[#2f7a50] truncate">
                          Proof: {dev.proofLink}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDeveloperId(dev.id);
                          setWizardStep(3);
                        }}
                        className="w-full py-2 rounded-lg bg-[#0b1f17] hover:bg-[#1a382c] text-white text-[11px] font-semibold transition cursor-pointer"
                      >
                        Select Developer &rarr;
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STEP 3 — GREEN CONFIRMATION & ESCROW LOCK SUMMARY CARD         */}
        {/* ============================================================== */}
        {wizardStep === 3 && (
          <div className="p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setWizardStep(2)}
                className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#e9efe6] border border-[rgba(11,31,23,0.12)] text-[#0b1f17] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>&larr; Back</span>
              </button>
              <span className="text-[11px] font-mono text-[#116329] font-bold">
                ✓ READY FOR ESCROW AUTHORIZATION
              </span>
            </div>

            {error && (
              <div className="p-3 rounded-2xl bg-[#fdf2f2] border border-[#f3c2c2] text-[#a62b2b]">
                {error}
              </div>
            )}

            {/* CRISP GREEN CONFIRMATION CARD */}
            <div className="p-6 rounded-3xl bg-[#edf6f0] border-2 border-[#2f7a50] space-y-4 shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#a8d8b9] pb-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#116329] text-white uppercase">
                    ESCROW LOCK SUMMARY
                  </span>
                  <h3 className="text-base font-bold text-[#0b1f17] mt-1.5">{title}</h3>
                  <p className="text-[11px] text-[#1c4b31] mt-0.5">{description}</p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-mono uppercase text-[#1c4b31]">
                    Total Escrow Amount
                  </div>
                  <div className="text-2xl font-black text-[#116329]">
                    ${totalBudgetDollars.toLocaleString()}.00 USD
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                  <div className="text-[10px] font-mono uppercase text-[#6b7f75]">
                    Assigned Developer
                  </div>
                  <div className="text-xs font-bold text-[#0b1f17] mt-1">
                    {chosenDeveloperObj
                      ? chosenDeveloperObj.name
                      : 'Open for Bidding / Later Assignment'}
                  </div>
                  <div className="text-[10px] text-[#2f7a50] mt-0.5">
                    {chosenDeveloperObj ? chosenDeveloperObj.title : 'Flexible Developer Assignment'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                  <div className="text-[10px] font-mono uppercase text-[#6b7f75]">
                    Delivery Proof Mode
                  </div>
                  <div className="text-xs font-bold text-[#0b1f17] mt-1">
                    {deliveryMode === 'FULL_STACK_APP'
                      ? 'Mode 2: Full-Stack + Embarko'
                      : 'Mode 1: GitHub PR & Commit'}
                  </div>
                  <div className="text-[10px] text-[#2f7a50] mt-0.5">
                    {deliveryMode === 'FULL_STACK_APP'
                      ? 'Requires live *.embarko.app URL'
                      : 'Auto-verified CI & PR checks'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#a8d8b9]">
                  <div className="text-[10px] font-mono uppercase text-[#6b7f75]">
                    Target Delivery Deadline
                  </div>
                  <div className="text-xs font-bold text-[#0b1f17] mt-1 font-mono">
                    {finalDeadlineDate}
                  </div>
                  <div className="text-[10px] text-[#2f7a50] mt-0.5">
                    29-Day PayPal Escrow Hold
                  </div>
                </div>
              </div>

              {/* Milestone Breakdown inside Green Card */}
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-mono uppercase font-bold text-[#1c4b31]">
                  Project Scope &amp; Functional Milestones ({milestones.length})
                </div>
                {milestones.map((m) => {
                  const badge = getMilestoneLayerBadge(m.title, m.sequenceOrder);
                  return (
                    <div
                      key={m.sequenceOrder}
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-[#a8d8b9] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border shrink-0 ${badge.colorClass}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-semibold text-[#0b1f17] truncate">{m.title}</span>
                      </div>
                      <span className="font-mono font-bold text-[#116329] shrink-0">
                        ${m.agreedAmount.toLocaleString()} USD
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Final CTA: Lock Escrow & Confirm Contract */}
            <div className="pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleFinalLockContract()}
                className="w-full py-3.5 rounded-full bg-[#116329] hover:bg-[#0e5222] text-white text-xs font-bold shadow-lg transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Locking Escrow &amp; Persisting Contract...</span>
                  </>
                ) : (
                  <span>
                    🔒 Lock Escrow &amp; Confirm Contract (${totalBudgetDollars.toLocaleString()}.00 USD) &rarr;
                  </span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

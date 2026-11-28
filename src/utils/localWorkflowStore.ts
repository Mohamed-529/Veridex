import type {
  Contract,
  EvaluationRun,
  EvidenceSubmission,
  HumanApprovalRecord,
  PayPalTransactionRecord,
} from '../types/domain.ts';
import type { MilestoneDeliveryMode } from './inputValidation.ts';
import { pushKeyToCloudSync } from './cloudSyncAndResilience.ts';

const CONTRACTS_KEY = 'veridex_custom_contracts_v1';
const MILESTONE_STATE_KEY = 'veridex_milestone_workflow_v1';
const PROJECT_CHAT_KEY = 'veridex_project_live_chat_v1';
const ESCROW_GATEWAY_CONFIG_KEY = 'veridex_escrow_gateway_config_v1';

export interface DeepCodeFinding {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category:
    | 'MISSING_FEATURE'
    | 'STUB_OR_TODO'
    | 'HARDCODED_MOCK_DATA'
    | 'SECURITY_FLAW'
    | 'LAYER_MISSING'
    | 'SCOPE_MISMATCH';
  file: string;
  line: number | null;
  requirementRef: string;
  detail: string;
  codeSnippet?: string;
}

export interface DeepCodeInspectionReport {
  repoOwner: string;
  repoName: string;
  branch: string;
  commitSha: string;
  prNumber: number | null;
  totalFilesInRepo: number;
  inspectedFiles: Array<{
    path: string;
    lineCount: number;
    status: 'VERIFIED' | 'FLAGGED' | 'MISSING';
    summary: string;
  }>;
  prDiffFilesCount: number;
  layerChecks: Array<{
    layer: 'UI Components' | 'Backend API Logic' | 'Database Schema/Queries' | 'AI Workflows' | 'Security & Zero-Stub Gate';
    required: boolean;
    passed: boolean;
    matchedFiles: string[];
    evidenceSummary: string;
  }>;
  completenessPct: number;
  passedZeroTolerance: boolean;
  findings: DeepCodeFinding[];
  inspectedAt: string;
}

export interface ProjectChatMessage {
  id: string;
  contractId: string;
  milestoneId?: string;
  senderId: string;
  senderName: string;
  senderRole: 'CLIENT' | 'DEVELOPER' | 'REVIEWER';
  text: string;
  imageAttachments: Array<{
    id: string;
    name: string;
    dataUrl: string;
  }>;
  isRevisionRequest?: boolean;
  seenByClient?: boolean;
  seenByDeveloper?: boolean;
  emailAlertSentTo?: string;
  createdAt: string;
}

export interface EscrowGatewayConfig {
  fastApiUrl: string;
  gatewayProvider: 'RAZORPAY_INR' | 'PAYPAL_USD';
  razorpayKeyId: string;
  currency: 'INR' | 'USD';
  enableOneRupeeTestMode: boolean;
}

export interface StoredContractMeta {
  contract: Contract;
  clientName: string;
  developerName: string;
  developerAccepted?: boolean;
  deliveryMode?: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
  settledAtIso?: string;
  repoUrl?: string;
}

export interface StoredMilestoneWorkflow {
  submission?: EvidenceSubmission & {
    deliveryMode?: MilestoneDeliveryMode;
    liveEmbarkoUrl?: string;
  };
  evaluation?: EvaluationRun;
  deepCodeReport?: DeepCodeInspectionReport;
  approval?: HumanApprovalRecord;
  paypalTx?: PayPalTransactionRecord;
  holdUtr?: string;
  releaseUtr?: string;
  escrowVaultUpi?: string;
  destinationDeveloperUpi?: string;
  deliveryMode?: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
  settledAtIso?: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
    void pushKeyToCloudSync(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

export function isSeedContractId(id: string | undefined | null): boolean {
  if (!id) return false;
  return (
    id.startsWith('contract_seed_') ||
    id.startsWith('contract_demo_') ||
    id === 'contract_01'
  );
}

export function getAllLocalContractMetas(): StoredContractMeta[] {
  const list = readJson<StoredContractMeta[]>(CONTRACTS_KEY, []);
  if (!Array.isArray(list)) return [];
  // Strictly purge any legacy pre-populated seed/demo contracts
  const filtered = list.filter((m) => m?.contract?.id && !isSeedContractId(m.contract.id));
  if (filtered.length !== list.length) {
    writeJson(CONTRACTS_KEY, filtered);
  }
  return filtered;
}

export function purgeDemoSandboxLocalClutter(): void {
  const list = readJson<StoredContractMeta[]>(CONTRACTS_KEY, []);
  if (!Array.isArray(list) || list.length === 0) return;
  const cleaned = list.filter(
    (m) =>
      m?.contract?.id &&
      !isSeedContractId(m.contract.id) &&
      m.contract.clientId !== 'client_01' &&
      m.contract.developerId !== 'dev_01'
  );
  if (cleaned.length !== list.length) {
    writeJson(CONTRACTS_KEY, cleaned);
  }
}

export function getLocalContracts(): Contract[] {
  return getAllLocalContractMetas().map((m) => m.contract);
}

export function getContractPartyNames(contractId: string): {
  clientName: string;
  developerName: string;
  developerAccepted: boolean;
  deliveryMode: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
  settledAtIso?: string;
  repoUrl?: string;
} | null {
  const found = getAllLocalContractMetas().find((m) => m.contract.id === contractId);
  if (!found) return null;
  return {
    clientName: found.clientName,
    developerName: found.developerName,
    developerAccepted: Boolean(found.developerAccepted),
    deliveryMode: found.deliveryMode ?? 'EXISTING_CODEBASE',
    liveEmbarkoUrl: found.liveEmbarkoUrl,
    settledAtIso: found.settledAtIso,
    repoUrl: found.repoUrl,
  };
}

export function setContractDeliveryMode(
  contractId: string,
  deliveryMode: MilestoneDeliveryMode,
  liveEmbarkoUrl?: string
): void {
  const current = getAllLocalContractMetas();
  const next = current.map((m) =>
    m.contract.id === contractId
      ? {
          ...m,
          deliveryMode,
          liveEmbarkoUrl: liveEmbarkoUrl ?? m.liveEmbarkoUrl,
        }
      : m
  );
  writeJson(CONTRACTS_KEY, next);
}

export function acceptLocalContract(contractId: string): void {
  const current = getAllLocalContractMetas();
  const next = current.map((m) =>
    m.contract.id === contractId ? { ...m, developerAccepted: true } : m
  );
  writeJson(CONTRACTS_KEY, next);
}

export function markContractSettled(
  contractId: string,
  settledAtIso: string,
  repoUrl?: string
): void {
  const current = getAllLocalContractMetas();
  const next = current.map((m) =>
    m.contract.id === contractId
      ? {
          ...m,
          settledAtIso: m.settledAtIso ?? settledAtIso,
          repoUrl: repoUrl ?? m.repoUrl,
        }
      : m
  );
  writeJson(CONTRACTS_KEY, next);
}

export function getContractSupportWarrantyStatus(
  contractId: string,
  milestones?: Contract['milestones']
): {
  isSettled: boolean;
  settledAtIso: string | null;
  daysRemaining: number;
  totalWarrantyDays: number;
  expiresAtIso: string | null;
  unlockedRepoUrl: string | null;
} {
  const meta = getAllLocalContractMetas().find((m) => m.contract.id === contractId);
  let settledAtIso: string | null = meta?.settledAtIso ?? null;
  let unlockedRepoUrl: string | null = meta?.repoUrl ?? null;

  for (const ms of milestones ?? meta?.contract.milestones ?? []) {
    const msState = getLocalMilestoneState(contractId, ms.id);
    if (msState?.submission?.repoUrl && !unlockedRepoUrl) {
      unlockedRepoUrl = msState.submission.repoUrl;
    }
    if (
      ms.status === 'SETTLED' ||
      ms.paymentStatus === 'CAPTURED' ||
      msState?.paypalTx?.status === 'CAPTURED' ||
      msState?.settledAtIso
    ) {
      settledAtIso =
        settledAtIso ??
        msState?.settledAtIso ??
        msState?.paypalTx?.updatedAt ??
        ms.updatedAt ??
        new Date().toISOString();
    }
  }

  const totalWarrantyDays = 45;
  if (!settledAtIso) {
    return {
      isSettled: false,
      settledAtIso: null,
      daysRemaining: totalWarrantyDays,
      totalWarrantyDays,
      expiresAtIso: null,
      unlockedRepoUrl: null,
    };
  }

  const settledMs = new Date(settledAtIso).getTime();
  const expiresMs = settledMs + totalWarrantyDays * 24 * 60 * 60 * 1000;
  const diffDays = Math.ceil((expiresMs - Date.now()) / (24 * 60 * 60 * 1000));
  const daysRemaining = Math.max(0, Math.min(totalWarrantyDays, diffDays));

  return {
    isSettled: true,
    settledAtIso,
    daysRemaining,
    totalWarrantyDays,
    expiresAtIso: new Date(expiresMs).toISOString(),
    unlockedRepoUrl,
  };
}

export function assignDeveloperToLocalContract(
  contractId: string,
  developerId: string,
  developerName: string
): void {
  const current = getAllLocalContractMetas();
  const next = current.map((m) =>
    m.contract.id === contractId
      ? {
          ...m,
          developerName,
          contract: {
            ...m.contract,
            developerId,
            updatedAt: new Date().toISOString(),
          },
        }
      : m
  );
  writeJson(CONTRACTS_KEY, next);
}

export function deleteLocalContract(contractId: string): void {
  const current = getAllLocalContractMetas();
  const next = current.filter((m) => m.contract.id !== contractId);
  writeJson(CONTRACTS_KEY, next);
}

export function saveLocalContract(
  contract: Contract,
  clientName: string,
  developerName: string,
  deliveryMode: MilestoneDeliveryMode = 'EXISTING_CODEBASE'
): void {
  if (isSeedContractId(contract.id)) return;
  const current = getAllLocalContractMetas();
  const idx = current.findIndex((m) => m.contract.id === contract.id);
  const prevAccepted = idx >= 0 ? current[idx].developerAccepted : false;
  const prevMode = idx >= 0 ? current[idx].deliveryMode : undefined;
  const prevSettledAt = idx >= 0 ? current[idx].settledAtIso : undefined;
  const prevRepoUrl = idx >= 0 ? current[idx].repoUrl : undefined;
  const entry: StoredContractMeta = {
    contract,
    clientName,
    developerName,
    developerAccepted: prevAccepted,
    deliveryMode: deliveryMode || prevMode || 'EXISTING_CODEBASE',
    settledAtIso: prevSettledAt,
    repoUrl: prevRepoUrl,
  };
  const next = idx >= 0 ? current.map((m, i) => (i === idx ? entry : m)) : [entry, ...current];
  writeJson(CONTRACTS_KEY, next);
}

function stateKey(contractId: string, milestoneId: string): string {
  return `${contractId}::${milestoneId}`;
}

export function getLocalMilestoneState(
  contractId: string,
  milestoneId: string
): StoredMilestoneWorkflow | null {
  const map = readJson<Record<string, StoredMilestoneWorkflow>>(MILESTONE_STATE_KEY, {});
  return map[stateKey(contractId, milestoneId)] ?? null;
}

export function patchLocalMilestoneState(
  contractId: string,
  milestoneId: string,
  patch: Partial<StoredMilestoneWorkflow>
): StoredMilestoneWorkflow {
  const map = readJson<Record<string, StoredMilestoneWorkflow>>(MILESTONE_STATE_KEY, {});
  const key = stateKey(contractId, milestoneId);
  const next: StoredMilestoneWorkflow = {
    ...(map[key] ?? {}),
    ...patch,
  };
  map[key] = next;
  writeJson(MILESTONE_STATE_KEY, map);
  if (patch.paypalTx?.status === 'CAPTURED' || patch.settledAtIso) {
    markContractSettled(
      contractId,
      patch.settledAtIso ?? patch.paypalTx?.updatedAt ?? new Date().toISOString(),
      next.submission?.repoUrl
    );
  }
  return next;
}

/**
 * Live Project Chat (Real-Time WebSocket / BroadcastChannel + Offline Email Alert Sync)
 */
const CHAT_PRESENCE_KEY = 'veridex_chat_presence_v1';

export function setChatRecipientPresence(
  contractId: string,
  role: 'CLIENT' | 'DEVELOPER' | 'REVIEWER',
  isOpen: boolean
): void {
  if (!contractId) return;
  const map = readJson<Record<string, { isOpen: boolean; updatedAt: number }>>(
    CHAT_PRESENCE_KEY,
    {}
  );
  map[`${contractId}::${role}`] = { isOpen, updatedAt: Date.now() };
  writeJson(CHAT_PRESENCE_KEY, map);
}

export function isChatRecipientOnline(
  contractId: string,
  role: 'CLIENT' | 'DEVELOPER' | 'REVIEWER'
): boolean {
  if (!contractId) return false;
  const map = readJson<Record<string, { isOpen: boolean; updatedAt: number }>>(
    CHAT_PRESENCE_KEY,
    {}
  );
  const entry = map[`${contractId}::${role}`];
  if (!entry || !entry.isOpen) return false;
  // Consider active if heartbeat updated within the last 5 minutes
  return Date.now() - entry.updatedAt < 5 * 60 * 1000;
}

export function lookupRegisteredAccountEmailByNameOrRole(
  name: string,
  role: 'CLIENT' | 'DEVELOPER'
): string {
  try {
    const raw = window.localStorage.getItem('veridex_registered_accounts_v1');
    if (raw) {
      const accounts = JSON.parse(raw) as Array<{
        name: string;
        email: string;
        role: string;
      }>;
      const byName = accounts.find(
        (a) => a.name.toLowerCase() === (name || '').trim().toLowerCase()
      );
      if (byName?.email) return byName.email;
      const byRole = accounts.find((a) => a.role === role);
      if (byRole?.email) return byRole.email;
    }
  } catch {
    // ignore
  }
  const slug = (name || role.toLowerCase())
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '');
  return `${slug || 'user'}@veridex.io`;
}

export function getProjectChatMessages(contractId: string): ProjectChatMessage[] {
  if (!contractId) return [];
  const all = readJson<Record<string, ProjectChatMessage[]>>(PROJECT_CHAT_KEY, {});
  return Array.isArray(all[contractId]) ? all[contractId] : [];
}

export function markProjectChatMessagesSeen(
  contractId: string,
  viewerRole: 'CLIENT' | 'DEVELOPER' | 'REVIEWER'
): ProjectChatMessage[] {
  if (!contractId) return [];
  const all = readJson<Record<string, ProjectChatMessage[]>>(PROJECT_CHAT_KEY, {});
  const existing = Array.isArray(all[contractId]) ? all[contractId] : [];
  let changed = false;
  const updated = existing.map((m) => {
    if (viewerRole === 'CLIENT' && !m.seenByClient) {
      changed = true;
      return { ...m, seenByClient: true };
    }
    if (viewerRole === 'DEVELOPER' && !m.seenByDeveloper) {
      changed = true;
      return { ...m, seenByDeveloper: true };
    }
    return m;
  });
  if (changed) {
    all[contractId] = updated;
    writeJson(PROJECT_CHAT_KEY, all);
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const bc = new BroadcastChannel('veridex_live_chat_v1');
        bc.postMessage({ type: 'MESSAGES_SEEN', contractId, viewerRole });
        bc.close();
      }
    } catch {
      // ignore
    }
  }
  return updated;
}

export function appendProjectChatMessage(msg: ProjectChatMessage): ProjectChatMessage[] {
  const all = readJson<Record<string, ProjectChatMessage[]>>(PROJECT_CHAT_KEY, {});
  const existing = Array.isArray(all[msg.contractId]) ? all[msg.contractId] : [];
  const updated = [...existing, msg];
  all[msg.contractId] = updated;
  writeJson(PROJECT_CHAT_KEY, all);

  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const bc = new BroadcastChannel('veridex_live_chat_v1');
      bc.postMessage({ type: 'NEW_CHAT_MESSAGE', contractId: msg.contractId, message: msg });
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }

  return updated;
}

/**
 * Escrow Gateway Configuration (FastAPI ₹1 / $1 Hold & Release Integration)
 */
export function getEscrowGatewayConfig(): EscrowGatewayConfig {
  return readJson<EscrowGatewayConfig>(ESCROW_GATEWAY_CONFIG_KEY, {
    fastApiUrl: 'http://127.0.0.1:8000',
    gatewayProvider: 'RAZORPAY_INR',
    razorpayKeyId: '',
    currency: 'INR',
    enableOneRupeeTestMode: true,
  });
}

export function saveEscrowGatewayConfig(patch: Partial<EscrowGatewayConfig>): EscrowGatewayConfig {
  const current = getEscrowGatewayConfig();
  const next: EscrowGatewayConfig = { ...current, ...patch };
  writeJson(ESCROW_GATEWAY_CONFIG_KEY, next);
  return next;
}

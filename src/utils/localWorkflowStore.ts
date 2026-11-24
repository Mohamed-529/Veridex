import type {
  Contract,
  EvaluationRun,
  EvidenceSubmission,
  HumanApprovalRecord,
  PayPalTransactionRecord,
} from '../types/domain.ts';
import type { MilestoneDeliveryMode } from './inputValidation.ts';

const CONTRACTS_KEY = 'veridex_custom_contracts_v1';
const MILESTONE_STATE_KEY = 'veridex_milestone_workflow_v1';

export interface StoredContractMeta {
  contract: Contract;
  clientName: string;
  developerName: string;
  developerAccepted?: boolean;
  deliveryMode?: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
}

export interface StoredMilestoneWorkflow {
  submission?: EvidenceSubmission & {
    deliveryMode?: MilestoneDeliveryMode;
    liveEmbarkoUrl?: string;
  };
  evaluation?: EvaluationRun;
  approval?: HumanApprovalRecord;
  paypalTx?: PayPalTransactionRecord;
  deliveryMode?: MilestoneDeliveryMode;
  liveEmbarkoUrl?: string;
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
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllLocalContractMetas(): StoredContractMeta[] {
  const list = readJson<StoredContractMeta[]>(CONTRACTS_KEY, []);
  return Array.isArray(list) ? list : [];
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
} | null {
  const found = getAllLocalContractMetas().find((m) => m.contract.id === contractId);
  if (!found) return null;
  return {
    clientName: found.clientName,
    developerName: found.developerName,
    developerAccepted: Boolean(found.developerAccepted),
    deliveryMode: found.deliveryMode ?? 'EXISTING_CODEBASE',
    liveEmbarkoUrl: found.liveEmbarkoUrl,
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
  const current = getAllLocalContractMetas();
  const idx = current.findIndex((m) => m.contract.id === contract.id);
  const prevAccepted = idx >= 0 ? current[idx].developerAccepted : false;
  const prevMode = idx >= 0 ? current[idx].deliveryMode : undefined;
  const entry: StoredContractMeta = {
    contract,
    clientName,
    developerName,
    developerAccepted: prevAccepted,
    deliveryMode: deliveryMode || prevMode || 'EXISTING_CODEBASE',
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
  return next;
}

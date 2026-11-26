/**
 * Enterprise Resilience & Cross-Device Cloud Sync Engine
 *
 * Implements:
 * 1. Circuit Breaker (CLOSED / OPEN / HALF_OPEN) for PayPal Escrow, GitHub API & AI calls
 * 2. Commit SHA Audit Cache (Instant AI evaluation reload + prevents GitHub rate limits)
 * 3. Sliding-Window Rate Limiter (Protects AI evaluation, Auth OTP, and Escrow payment endpoints)
 * 4. Cross-Device Cloud State Sync (Ensures accounts, developer profiles, contracts, and live chat
 *    created on Device 1 / Phone work seamlessly on Device 2 / Laptop)
 */

import type { DeepCodeInspectionReport } from './localWorkflowStore.ts';

// ============================================================================
// 1. CIRCUIT BREAKER (Protects PayPal Escrow, GitHub API & AI Calls)
// ============================================================================
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CircuitRecord {
  state: CircuitState;
  failures: number;
  lastFailureTime: number;
  successCount: number;
}

const CIRCUIT_STORAGE_KEY = 'veridex_circuit_breakers_v1';
const FAILURE_THRESHOLD = 3;
const RESET_TIMEOUT_MS = 20_000;

const memoryCircuits: Record<string, CircuitRecord> = {};

function getCircuit(serviceName: string): CircuitRecord {
  if (!memoryCircuits[serviceName]) {
    memoryCircuits[serviceName] = {
      state: 'CLOSED',
      failures: 0,
      lastFailureTime: 0,
      successCount: 0,
    };
  }
  const rec = memoryCircuits[serviceName];
  if (rec.state === 'OPEN' && Date.now() - rec.lastFailureTime >= RESET_TIMEOUT_MS) {
    rec.state = 'HALF_OPEN';
  }
  return rec;
}

export function getCircuitBreakerStatus(serviceName: string): CircuitRecord {
  return { ...getCircuit(serviceName) };
}

export async function withCircuitBreaker<T>(
  serviceName: string,
  operation: () => Promise<T>,
  fallback?: () => Promise<T> | T
): Promise<T> {
  const circuit = getCircuit(serviceName);

  if (circuit.state === 'OPEN') {
    if (fallback) {
      return await fallback();
    }
    throw new Error(
      `[CircuitBreaker:${serviceName}] Service circuit is OPEN after ${circuit.failures} failures. Fast-failing to protect escrow state.`
    );
  }

  try {
    const result = await operation();
    circuit.failures = 0;
    circuit.state = 'CLOSED';
    circuit.successCount += 1;
    try {
      window.localStorage.setItem(CIRCUIT_STORAGE_KEY, JSON.stringify(memoryCircuits));
    } catch {
      // ignore
    }
    return result;
  } catch (err) {
    circuit.failures += 1;
    circuit.lastFailureTime = Date.now();
    if (circuit.failures >= FAILURE_THRESHOLD) {
      circuit.state = 'OPEN';
    }
    try {
      window.localStorage.setItem(CIRCUIT_STORAGE_KEY, JSON.stringify(memoryCircuits));
    } catch {
      // ignore
    }
    if (fallback) {
      return await fallback();
    }
    throw err;
  }
}

// ============================================================================
// 2. COMMIT SHA AUDIT CACHING (Instant AI Audit Reload & GitHub Rate Limit Guard)
// ============================================================================
const SHA_CACHE_KEY = 'veridex_commit_sha_audit_cache_v1';
const SHA_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedCommitAudit {
  cacheKey: string;
  commitSha: string;
  repoUrl: string;
  report: DeepCodeInspectionReport;
  cachedAt: number;
}

export function getCachedCommitAudit(
  repoUrl: string,
  commitSha: string,
  contractTitle: string
): DeepCodeInspectionReport | null {
  try {
    const raw = window.localStorage.getItem(SHA_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedCommitAudit>;
    const key = `${repoUrl.trim().toLowerCase()}::${commitSha.trim().toLowerCase()}::${contractTitle.trim().toLowerCase()}`;
    const entry = map[key];
    if (!entry) return null;
    if (Date.now() - entry.cachedAt > SHA_CACHE_TTL_MS) {
      return null;
    }
    return entry.report;
  } catch {
    return null;
  }
}

export function setCachedCommitAudit(
  repoUrl: string,
  commitSha: string,
  contractTitle: string,
  report: DeepCodeInspectionReport
): void {
  try {
    const raw = window.localStorage.getItem(SHA_CACHE_KEY);
    const map: Record<string, CachedCommitAudit> = raw ? JSON.parse(raw) : {};
    const key = `${repoUrl.trim().toLowerCase()}::${commitSha.trim().toLowerCase()}::${contractTitle.trim().toLowerCase()}`;
    map[key] = {
      cacheKey: key,
      commitSha,
      repoUrl,
      report,
      cachedAt: Date.now(),
    };
    window.localStorage.setItem(SHA_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

// ============================================================================
// 3. SLIDING-WINDOW RATE LIMITER (Stops Spam on AI Evaluation & Escrow Endpoints)
// ============================================================================
const rateBuckets: Record<string, number[]> = {};

export function checkRateLimit(
  actionKey: string,
  maxRequests = 6,
  windowMs = 30_000
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const timestamps = (rateBuckets[actionKey] ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets[actionKey] = timestamps;
    return { allowed: false, retryAfterSec, remaining: 0 };
  }
  timestamps.push(now);
  rateBuckets[actionKey] = timestamps;
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, maxRequests - timestamps.length),
  };
}

// ============================================================================
// 4. CROSS-DEVICE CLOUD KV SYNC (Shared Registry Across Every Phone & Laptop)
// ============================================================================
// Uses a public CORS-enabled JSON KV endpoint so accounts, profiles, contracts,
// and live chat created on Device 1 (e.g. Phone) are immediately discoverable
// on Device 2 (e.g. Laptop) even on a static host like Embarko.
const CLOUD_KV_URL = 'https://keyvalue.immanuel.co/api/KeyVal';
const CLOUD_APP_TOKEN = 'vdx94218a';

const SYNCED_KEYS = [
  'veridex_registered_accounts_v1',
  'veridex_registered_dev_profiles_v1',
  'veridex_developer_profiles_v1',
  'veridex_user_full_profiles_v1',
  'veridex_custom_contracts_v1',
  'veridex_milestone_workflow_v1',
  'veridex_project_live_chat_v1',
] as const;

function toCloudKey(localKey: string): string {
  return localKey.replace(/[^a-zA-Z0-9]/g, '');
}

function encodeBase64Url(jsonStr: string): string {
  try {
    return btoa(encodeURIComponent(jsonStr));
  } catch {
    return '';
  }
}

function decodeBase64Url(encoded: string): string | null {
  try {
    const cleaned = encoded.replace(/^"|"$/g, '').trim();
    if (!cleaned || cleaned === 'null') return null;
    return decodeURIComponent(atob(cleaned));
  } catch {
    return null;
  }
}

export async function pushKeyToCloudSync(localKey: string, value: unknown): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const jsonStr = typeof value === 'string' ? value : JSON.stringify(value);
    const encoded = encodeBase64Url(jsonStr);
    if (!encoded || encoded.length > 28000) return;
    const cloudKey = toCloudKey(localKey);
    await fetch(`${CLOUD_KV_URL}/UpdateValue/${CLOUD_APP_TOKEN}/${cloudKey}/${encoded}`, {
      method: 'POST',
    });
  } catch {
    // Silent fallback if offline
  }
}

export async function pullKeyFromCloudSync<T>(localKey: string): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  try {
    const cloudKey = toCloudKey(localKey);
    const res = await fetch(`${CLOUD_KV_URL}/GetValue/${CLOUD_APP_TOKEN}/${cloudKey}`);
    if (!res.ok) return null;
    const text = await res.text();
    const decoded = decodeBase64Url(text);
    if (!decoded) return null;
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

/**
 * Merges remote cloud accounts/profiles/contracts into localStorage without losing local items.
 */
export async function hydrateCrossDeviceWorkspace(): Promise<void> {
  if (typeof window === 'undefined') return;
  await Promise.allSettled(
    SYNCED_KEYS.map(async (key) => {
      const remoteData = await pullKeyFromCloudSync<unknown>(key);
      if (!remoteData) return;
      const localRaw = window.localStorage.getItem(key);
      if (!localRaw) {
        window.localStorage.setItem(key, JSON.stringify(remoteData));
        return;
      }
      try {
        const localData = JSON.parse(localRaw);
        if (Array.isArray(remoteData) && Array.isArray(localData)) {
          // Merge arrays by id / userId / email / contract.id
          const mergedMap = new Map<string, unknown>();
          for (const item of [...remoteData, ...localData]) {
            if (item && typeof item === 'object') {
              const rec = item as Record<string, any>;
              const uid =
                rec.id ||
                rec.userId ||
                rec.email ||
                rec.contract?.id ||
                JSON.stringify(rec);
              mergedMap.set(String(uid), item);
            }
          }
          const merged = Array.from(mergedMap.values());
          window.localStorage.setItem(key, JSON.stringify(merged));
        } else if (
          typeof remoteData === 'object' &&
          typeof localData === 'object' &&
          !Array.isArray(remoteData) &&
          !Array.isArray(localData)
        ) {
          const mergedObj = { ...(remoteData as object), ...(localData as object) };
          window.localStorage.setItem(key, JSON.stringify(mergedObj));
        }
      } catch {
        // ignore merge error
      }
    })
  );
}

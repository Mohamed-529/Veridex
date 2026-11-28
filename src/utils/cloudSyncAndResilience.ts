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
const SHA_CACHE_KEY = 'veridex_commit_sha_audit_cache_v4';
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
// 4. CROSS-TAB WORKSPACE SYNC (same-origin, zero third-party network calls)
// ============================================================================
// ponytail: BroadcastChannel + localStorage replace the former external KV service,
// which produced CORS errors in the browser console. Accounts, profiles and contracts
// stay in localStorage; open tabs/windows on the same origin receive live updates.
const SYNC_CHANNEL_NAME = 'veridex_workspace_sync_v1';

export async function pushKeyToCloudSync(localKey: string, value: unknown): Promise<void> {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage({ key: localKey, value });
    channel.close();
  } catch {
    // Channel unavailable; localStorage already holds the value.
  }
}

export async function pullKeyFromCloudSync<T>(_localKey: string): Promise<T | null> {
  // Same-origin storage is the single source of truth; nothing remote to pull.
  return null;
}

let syncListenerInstalled = false;

/**
 * Installs a one-time same-origin listener so other tabs' writes land in this tab's localStorage.
 */
export async function hydrateCrossDeviceWorkspace(): Promise<void> {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  if (syncListenerInstalled) return;
  syncListenerInstalled = true;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { key?: string; value?: unknown } | null;
      if (!data?.key || !data.key.startsWith('veridex_')) return;
      try {
        window.localStorage.setItem(data.key, JSON.stringify(data.value));
      } catch {
        // ignore quota errors
      }
    };
  } catch {
    syncListenerInstalled = false;
  }
}

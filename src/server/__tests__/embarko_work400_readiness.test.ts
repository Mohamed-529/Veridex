import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createServerApp } from '../index.ts';
import { DeterministicMockEvaluator } from '../services/EvaluationService.ts';
import { isDemoSandboxUser } from '../../utils/developerProfiles.ts';
import type { User } from '../../types/domain.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeUser(id: string, isDemoAccount: boolean): User {
  return {
    id,
    name: 'T',
    email: `${id}@x.test`,
    role: 'CLIENT',
    isActive: true,
    isDemoAccount,
    createdAt: new Date().toISOString(),
  };
}

async function post(
  app: http.RequestListener,
  urlPath: string,
  body: unknown
): Promise<{ status: number; body: any }> {
  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('bind failed');
  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

describe('Embarko Work-400 readiness', () => {
  it('1. isDemoSandboxUser recognises sandbox personas and rejects custom users', () => {
    assert.equal(isDemoSandboxUser(makeUser('client_01', true)), true);
    assert.equal(isDemoSandboxUser(makeUser('dev_01', true)), true);
    assert.equal(isDemoSandboxUser(makeUser('reviewer_01', true)), true);
    assert.equal(isDemoSandboxUser(makeUser('client_abc123', false)), false);
    assert.equal(isDemoSandboxUser(null), false);
  });

  it('2. cloud sync no longer calls the external keyvalue.immanuel.co host', async () => {
    const src = read('src/utils/cloudSyncAndResilience.ts');
    assert.ok(!src.includes('keyvalue.immanuel.co'), 'external KV host must be removed');
    const mod = await import('../../utils/cloudSyncAndResilience.ts');
    await mod.hydrateCrossDeviceWorkspace();
    await mod.pushKeyToCloudSync('veridex_registered_accounts_v1', []);
    assert.equal(await mod.pullKeyFromCloudSync('veridex_registered_accounts_v1'), null);
  });

  it('3. production blocks demo-switch but seeded sandbox users can sign in with real credentials', async () => {
    const container = createServerApp({
      dbPath: ':memory:',
      authOptions: {
        nodeEnv: 'production',
        secret: 'production-grade-secret-key-with-over-32-characters-entropy',
        enableDemoImpersonation: true,
      },
    });
    try {
      const demo = await post(container.app, '/api/v1/auth/demo-switch', { userId: 'client_01' });
      assert.equal(demo.status, 403);
      assert.equal(demo.body.error.code, 'DEMO_MODE_DISABLED');

      const elena = await post(container.app, '/api/v1/auth/login', {
        email: 'elena.client@acmefintech.example',
        password: 'ClientPass!2026',
      });
      assert.equal(elena.status, 200);
      assert.equal(elena.body.user.id, 'client_01');

      const marcus = await post(container.app, '/api/v1/auth/login', {
        email: 'marcus.dev@cloudbuilders.example',
        password: 'DevPass!2026',
      });
      assert.equal(marcus.status, 200);
      assert.equal(marcus.body.user.id, 'dev_01');
    } finally {
      container.db.close();
    }
  });

  it('4. seed milestone 1 demo fixture is always on-time (permitted cap == agreed amount)', async () => {
    const container = createServerApp({
      dbPath: ':memory:',
      authOptions: { enableDemoImpersonation: true },
      evaluatorProvider: new DeterministicMockEvaluator(),
    });
    try {
      const dev = container.userRepo.findById('dev_01')!;
      container.evidenceService.submitDemoFixture(dev, 'ms_seed_01', 'SUCCESSFUL_SUBMISSION');
      const evalRun = await container.evaluationService.evaluateMilestone(dev, 'ms_seed_01');
      assert.equal(evalRun.policyCalculation.permittedAmountCents, 250000);
    } finally {
      container.db.close();
    }
  });

  it('5. showcase player has no horizontal chapter strip, purple slop or emoji icons', () => {
    const src = read('src/components/landing/VeridexShowcasePlayer.tsx');
    assert.ok(!src.includes('overflow-x-auto'), 'no horizontal overflow strip');
    assert.ok(!src.includes('#8957e5'), 'no purple slop');
    assert.ok(!src.includes('animate-ping'), 'no looping ping motion');
    for (const e of ['🔍', '🛡️', '⚖️']) assert.ok(!src.includes(e), `emoji ${e} removed`);
  });

  it('6. landing page and login expose a one-click judge sandbox', () => {
    const landing = read('src/components/landing/PublicLandingPage.tsx');
    assert.ok(landing.includes('onLaunchSandbox'));
    const login = read('src/components/auth/FullScreenLoginPage.tsx');
    assert.ok(login.includes("handleQuickSandbox('client_01')"));
    assert.ok(login.includes("handleQuickSandbox('dev_01')"));
    for (const bad of ['Â·', 'â†', 'â‚¹', 'âœ', 'âŒ', 'ðŸ']) {
      assert.ok(!login.includes(bad), `FullScreenLoginPage must not contain mojibake ${bad}`);
    }
  });

  it('7. vite static SPA route generator emits dist/reviews/index.html when dist exists', () => {
    const distIndex = path.join(ROOT, 'dist', 'index.html');
    if (fs.existsSync(distIndex)) {
      assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'reviews', 'index.html')));
      assert.ok(fs.existsSync(path.join(ROOT, 'dist', '404.html')));
    }
  });
});

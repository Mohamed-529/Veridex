import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { AppDatabase } from '../repositories/Database.ts';
import { createServerApp } from '../index.ts';
import {
  MongoPersistenceService,
  type MongoSnapshotDocument,
  type MongoSnapshotStore,
} from '../services/MongoPersistenceService.ts';

const ROOT = process.cwd();

async function requestJson(
  server: http.Server,
  method: string,
  urlPath: string,
  options?: { token?: string; body?: unknown }
): Promise<{ status: number; data: any }> {
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const headers: Record<string, string> = {};
  if (options?.token) headers['authorization'] = `Bearer ${options.token}`;
  let payload: string | undefined;
  if (options?.body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(options.body);
  }
  const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, {
    method,
    headers,
    body: payload,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

describe('Cross-device sync & persistence fixes', () => {
  it('1. AppDatabase honors SQLITE_DB_PATH and persists data across restarts', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veridex-sqlite-path-'));
    const customDbFile = path.join(tmpDir, 'nested', 'veridex.sqlite');
    const prev = process.env.SQLITE_DB_PATH;
    process.env.SQLITE_DB_PATH = customDbFile;
    try {
      const db1 = new AppDatabase();
      assert.equal(db1.filePath, path.resolve(customDbFile));
      assert.equal(fs.existsSync(customDbFile), true);
      db1.close();

      const db2 = new AppDatabase();
      assert.equal(db2.filePath, path.resolve(customDbFile));
      const ping = db2.ping();
      assert.equal(ping.ok, true);
      db2.close();
    } finally {
      if (prev === undefined) {
        delete process.env.SQLITE_DB_PATH;
      } else {
        process.env.SQLITE_DB_PATH = prev;
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('2. Cross-device auth, contract creation+activation, acceptance, and session revocation sync through SQLite', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veridex-xdev-'));
    const dbPath = path.join(tmpDir, 'shared.sqlite');
    const container = createServerApp({
      dbPath,
      authOptions: {
        secret: 'xdev-test-secret-at-least-32-characters-long',
        nodeEnv: 'production',
        enableDemoImpersonation: false,
      },
    });
    const server = http.createServer(container.app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
      // Device 1: register Client
      const clientReg = await requestJson(server, 'POST', '/api/v1/auth/register', {
        body: {
          name: 'Alice Client',
          email: 'alice.xdev@example.com',
          phone: '9876543210',
          password: 'StrongPassword123',
          role: 'CLIENT',
        },
      });
      assert.equal(clientReg.status, 201);

      // Device 2: register Developer
      const devReg = await requestJson(server, 'POST', '/api/v1/auth/register', {
        body: {
          name: 'Bob Developer',
          email: 'bob.xdev@example.com',
          phone: '9876543211',
          password: 'StrongPassword123',
          role: 'DEVELOPER',
        },
      });
      assert.equal(devReg.status, 201);

      // Device 1 logs in and validates /auth/me
      const clientLogin = await requestJson(server, 'POST', '/api/v1/auth/login', {
        body: { email: 'alice.xdev@example.com', password: 'StrongPassword123' },
      });
      assert.equal(clientLogin.status, 200);
      const clientToken = clientLogin.data.token as string;

      const meRes = await requestJson(server, 'GET', '/api/v1/auth/me', { token: clientToken });
      assert.equal(meRes.status, 200);
      assert.equal(meRes.data.user.email, 'alice.xdev@example.com');

      // Device 1 fetches developer directory and sees Bob from Device 2
      const devsRes = await requestJson(server, 'GET', '/api/v1/users/developers', {
        token: clientToken,
      });
      assert.equal(devsRes.status, 200);
      const bob = devsRes.data.developers.find((d: any) => d.email === 'bob.xdev@example.com');
      assert.ok(bob?.id, 'Developer registered on Device 2 must appear in directory on Device 1');

      // Device 1 creates and activates contract (Marketplace payload shape with acceptanceCriteria.description)
      const createRes = await requestJson(server, 'POST', '/api/v1/contracts', {
        token: clientToken,
        body: {
          title: 'Cross-Device Sync Test Contract',
          description: 'Verifies shared SQLite synchronization across two devices.',
          totalBudgetCents: 250000,
          currency: 'INR',
          developerId: bob.id,
          policyRules: {
            requirePassingCi: true,
            requireSecurityScan: true,
            maxAllowedCriticalVulns: 0,
            maxAllowedHighVulns: 0,
            allowPartialPayout: true,
            latePenaltyDailyBps: 100,
          },
          milestones: [
            {
              sequenceOrder: 1,
              title: 'Milestone 1',
              description: 'Deliver core feature',
              agreedAmountCents: 250000,
              deadlineIso: new Date(Date.now() + 7 * 86400_000).toISOString(),
              acceptanceCriteria: [
                {
                  id: 'ac_1',
                  title: 'PR & Tests',
                  description: 'PR & Tests',
                  requiredProofType: 'PULL_REQUEST',
                },
              ],
            },
          ],
        },
      });
      assert.equal(createRes.status, 201);
      const contractId = createRes.data.contract.id as string;

      const actRes = await requestJson(server, 'POST', `/api/v1/contracts/${contractId}/activate`, {
        token: clientToken,
        body: {},
      });
      assert.equal(actRes.status, 200);
      assert.equal(actRes.data.contract.status, 'ACTIVE');

      // Device 2 logs in as Bob, lists contracts, and accepts contract via API
      const devLogin = await requestJson(server, 'POST', '/api/v1/auth/login', {
        body: { email: 'bob.xdev@example.com', password: 'StrongPassword123' },
      });
      assert.equal(devLogin.status, 200);
      const devToken = devLogin.data.token as string;

      const devContracts = await requestJson(server, 'GET', '/api/v1/contracts', { token: devToken });
      assert.equal(devContracts.status, 200);
      assert.ok(
        devContracts.data.contracts.some((c: any) => c.id === contractId),
        'Contract created on Device 1 must appear on Device 2'
      );

      const acceptRes = await requestJson(server, 'POST', `/api/v1/contracts/${contractId}/accept`, {
        token: devToken,
        body: {},
      });
      assert.equal(acceptRes.status, 200);
      assert.ok(acceptRes.data.contract.developerAcceptedAt);

      // Device 1 refreshes contracts and sees developerAcceptedAt immediately
      const clientContracts = await requestJson(server, 'GET', '/api/v1/contracts', {
        token: clientToken,
      });
      const synced = clientContracts.data.contracts.find((c: any) => c.id === contractId);
      assert.ok(synced?.developerAcceptedAt, 'Device 1 must see Device 2 acceptance from SQLite');

      // Logout revokes token -> /auth/me rejects with 401
      const logoutRes = await requestJson(server, 'POST', '/api/v1/auth/logout', {
        token: clientToken,
      });
      assert.equal(logoutRes.status, 200);
      const meAfterLogout = await requestJson(server, 'GET', '/api/v1/auth/me', {
        token: clientToken,
      });
      assert.equal(meAfterLogout.status, 401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      container.db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('3. Frontend wires all 6 cross-device sync safeguards cleanly', () => {
    const loginSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/auth/FullScreenLoginPage.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    const dashSrc = fs.readFileSync(path.join(ROOT, 'src/pages/DashboardPage.tsx'), 'utf8');
    const revSrc = fs.readFileSync(path.join(ROOT, 'src/pages/ReviewsPage.tsx'), 'utf8');
    const mktSrc = fs.readFileSync(path.join(ROOT, 'src/pages/MarketplacePage.tsx'), 'utf8');

    assert.ok(loginSrc.includes('if (API_BASE_URL || res.status >= 500)'));
    assert.ok(appSrc.includes("apiUrl('/api/v1/auth/me')"));
    assert.ok(appSrc.includes('contractsRes.status === 401 || ledgerRes.status === 401'));
    assert.ok(appSrc.includes("window.addEventListener('focus', triggerRefresh)"));
    assert.ok(appSrc.includes('mergedContracts = [...cData.data.contracts]'));
    assert.ok(appSrc.includes('/accept'));
    assert.ok(dashSrc.includes('onAcceptContract'));
    assert.ok(revSrc.includes('Boolean(activeContract?.developerAcceptedAt)'));
    assert.ok(revSrc.includes('onAcceptContract'));
    assert.ok(mktSrc.includes("apiUrl('/api/v1/users/developers')"));
    assert.ok(mktSrc.includes('/activate'));
    assert.ok(!mktSrc.includes('contract_market_'));
  });

  it('4. MongoPersistenceService preserves users, sessions, and contracts across complete local disk wipe', async () => {
    const cloudMap = new Map<string, MongoSnapshotDocument>();
    const fakeAtlasStore: MongoSnapshotStore = {
      async connect() {},
      async loadSnapshot(id) {
        return cloudMap.get(id) ?? null;
      },
      async saveSnapshot(doc) {
        cloudMap.set(doc._id, {
          ...doc,
          data: Buffer.from(doc.data as Buffer),
        });
      },
      async close() {},
    };

    const tmp1 = fs.mkdtempSync(path.join(os.tmpdir(), 'veridex-render-boot1-'));
    const dbPath1 = path.join(tmp1, 'veridex.sqlite');
    const mongo1 = new MongoPersistenceService({
      dbName: 'veridex',
      snapshotId: 'primary',
      customStore: fakeAtlasStore,
    });
    const secret = 'atlas-survival-secret-at-least-32-chars-long';

    const c1 = createServerApp({
      dbPath: dbPath1,
      mongoPersistence: mongo1,
      authOptions: { secret, nodeEnv: 'production', enableDemoImpersonation: false },
    });
    const s1 = http.createServer(c1.app);
    await new Promise<void>((resolve) => s1.listen(0, '127.0.0.1', resolve));

    let clientToken = '';
    let contractId = '';
    try {
      const regClient = await requestJson(s1, 'POST', '/api/v1/auth/register', {
        body: {
          name: 'Survive Client',
          email: 'survive.client@example.com',
          phone: '9876500001',
          password: 'StrongPassword123',
          role: 'CLIENT',
        },
      });
      assert.equal(regClient.status, 201);

      const regDev = await requestJson(s1, 'POST', '/api/v1/auth/register', {
        body: {
          name: 'Survive Dev',
          email: 'survive.dev@example.com',
          phone: '9876500002',
          password: 'StrongPassword123',
          role: 'DEVELOPER',
        },
      });
      assert.equal(regDev.status, 201);
      const devId = regDev.data.user.id as string;

      const login = await requestJson(s1, 'POST', '/api/v1/auth/login', {
        body: { email: 'survive.client@example.com', password: 'StrongPassword123' },
      });
      assert.equal(login.status, 200);
      clientToken = login.data.token as string;

      const created = await requestJson(s1, 'POST', '/api/v1/contracts', {
        token: clientToken,
        body: {
          title: 'Atlas Restart Survival Contract',
          description: 'Must survive complete Render ephemeral disk wipe.',
          totalBudgetCents: 150000,
          currency: 'INR',
          developerId: devId,
          policyRules: {
            requirePassingCi: true,
            requireSecurityScan: true,
            maxAllowedCriticalVulns: 0,
            maxAllowedHighVulns: 0,
            allowPartialPayout: true,
            latePenaltyDailyBps: 100,
          },
          milestones: [
            {
              sequenceOrder: 1,
              title: 'M1',
              description: 'Build feature',
              agreedAmountCents: 150000,
              deadlineIso: new Date(Date.now() + 7 * 86400_000).toISOString(),
              acceptanceCriteria: [
                { id: 'ac_1', title: 'PR', description: 'PR', requiredProofType: 'PULL_REQUEST' },
              ],
            },
          ],
        },
      });
      assert.equal(created.status, 201);
      contractId = created.data.contract.id as string;

      const health1 = await requestJson(s1, 'GET', '/api/v1/health');
      assert.equal(health1.data.capabilities.mongodbPersistenceConfigured, true);
      assert.equal(health1.data.capabilities.mongodbConnected, true);
      assert.ok(cloudMap.has('primary'), 'Snapshot must be saved to MongoDB Atlas after mutations');
    } finally {
      await new Promise<void>((resolve) => s1.close(() => resolve()));
      await mongo1.flushAndClose(c1.db);
      c1.db.close();
      // Completely wipe Server 1's disk (simulating Render free-tier container reset!)
      fs.rmSync(tmp1, { recursive: true, force: true });
    }

    // Boot brand-new Server 2 on a brand-new empty directory, hydrating from Atlas
    const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'veridex-render-boot2-'));
    const dbPath2 = path.join(tmp2, 'veridex.sqlite');
    const mongo2 = new MongoPersistenceService({
      dbName: 'veridex',
      snapshotId: 'primary',
      customStore: fakeAtlasStore,
    });
    const hydrated = await mongo2.hydrateToFile(dbPath2);
    assert.equal(hydrated, true);

    const c2 = createServerApp({
      dbPath: dbPath2,
      mongoPersistence: mongo2,
      authOptions: { secret, nodeEnv: 'production', enableDemoImpersonation: false },
    });
    const s2 = http.createServer(c2.app);
    await new Promise<void>((resolve) => s2.listen(0, '127.0.0.1', resolve));

    try {
      // Existing token from before restart still works!
      const me = await requestJson(s2, 'GET', '/api/v1/auth/me', { token: clientToken });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, 'survive.client@example.com');

      // Device 2 can log in and see the persisted contract!
      const devLogin = await requestJson(s2, 'POST', '/api/v1/auth/login', {
        body: { email: 'survive.dev@example.com', password: 'StrongPassword123' },
      });
      assert.equal(devLogin.status, 200);

      const contracts = await requestJson(s2, 'GET', '/api/v1/contracts', {
        token: devLogin.data.token,
      });
      assert.equal(contracts.status, 200);
      assert.ok(
        contracts.data.contracts.some((c: any) => c.id === contractId),
        'Contract must survive complete Render disk wipe via MongoDB Atlas'
      );
    } finally {
      await new Promise<void>((resolve) => s2.close(() => resolve()));
      await mongo2.flushAndClose(c2.db);
      c2.db.close();
      fs.rmSync(tmp2, { recursive: true, force: true });
    }
  });
});

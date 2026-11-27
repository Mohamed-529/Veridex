import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createServerApp } from '../index.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');

async function postJson(
  app: http.RequestListener,
  urlPath: string,
  body: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: any }> {
  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('bind failed');
  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

async function getJson(
  app: http.RequestListener,
  urlPath: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: any }> {
  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('bind failed');
  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, {
      method: 'GET',
      headers,
    });
    return { status: res.status, body: await res.json() };
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

describe('3-Step Mobile OTP Password Reset & Unboxed Login UI', () => {
  it('1. enforces Step 1 (Mobile) -> Step 2 (Verify OTP) -> Step 3 (New Password) with hashed OTP and single-use reset token', async () => {
    const container = createServerApp({
      dbPath: ':memory:',
      rateLimitOptions: { disableRateLimiting: true },
    });

    try {
      // Register account with 10-digit mobile number
      const reg = await postJson(container.app, '/api/v1/auth/register', {
        name: 'Karthik Rajan',
        email: 'karthik.rajan@example.com',
        phone: '9876543210',
        password: 'OldPassword!2026',
        role: 'CLIENT',
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.body.user.phone, '9876543210');
      const initialToken = String(reg.body.token);

      // Unregistered number is rejected clearly
      const missingRes = await postJson(container.app, '/api/v1/auth/password-reset/request', {
        phone: '9123456789',
      });
      assert.equal(missingRes.status, 404);
      assert.equal(missingRes.body.error.code, 'ACCOUNT_NOT_FOUND_FOR_MOBILE');

      // Step 1: Request OTP for registered mobile number
      const reqOtp = await postJson(container.app, '/api/v1/auth/password-reset/request', {
        phone: '9876543210',
      });
      assert.equal(reqOtp.status, 200);
      assert.ok(reqOtp.body.challengeId);
      assert.equal(reqOtp.body.maskedPhone, '+91 ••••••3210');
      assert.match(String(reqOtp.body.sandboxOtp), /^\d{6}$/);

      // Ensure OTP is NEVER stored in plaintext in SQLite
      const challengeRow = container.db.raw
        .prepare('SELECT otp_hash FROM password_reset_challenges WHERE id = ?')
        .get(reqOtp.body.challengeId) as { otp_hash: string };
      assert.ok(challengeRow);
      assert.notEqual(challengeRow.otp_hash, reqOtp.body.sandboxOtp);
      assert.equal(challengeRow.otp_hash.length, 64);

      // Cannot bypass Step 2 by calling confirm directly with a bogus reset token
      const bypassConfirm = await postJson(container.app, '/api/v1/auth/password-reset/confirm', {
        resetToken: 'forged_token_attempt',
        newPassword: 'NewStrong!2026',
      });
      assert.equal(bypassConfirm.status, 400);
      assert.equal(bypassConfirm.body.error.code, 'INVALID_OR_EXPIRED_RESET_TOKEN');

      // Step 2: Wrong OTP must be rejected and decrement attempts
      const wrongOtp = reqOtp.body.sandboxOtp === '111111' ? '222222' : '111111';
      const badVerify = await postJson(container.app, '/api/v1/auth/password-reset/verify', {
        challengeId: reqOtp.body.challengeId,
        phone: '9876543210',
        otp: wrongOtp,
      });
      assert.equal(badVerify.status, 400);
      assert.equal(badVerify.body.error.code, 'INVALID_OTP');
      assert.match(String(badVerify.body.error.message), /4 attempts remaining/);

      // Step 2: Correct OTP unlocks Step 3 with single-use resetToken
      const okVerify = await postJson(container.app, '/api/v1/auth/password-reset/verify', {
        challengeId: reqOtp.body.challengeId,
        phone: '9876543210',
        otp: reqOtp.body.sandboxOtp,
      });
      assert.equal(okVerify.status, 200);
      assert.equal(okVerify.body.verified, true);
      assert.ok(okVerify.body.resetToken);

      // Step 3: Weak password rejected
      const weakReset = await postJson(container.app, '/api/v1/auth/password-reset/confirm', {
        resetToken: okVerify.body.resetToken,
        newPassword: 'short',
      });
      assert.equal(weakReset.status, 400);
      assert.equal(weakReset.body.error.code, 'WEAK_PASSWORD');

      // Step 3: Strong password succeeds
      const confirmRes = await postJson(container.app, '/api/v1/auth/password-reset/confirm', {
        resetToken: okVerify.body.resetToken,
        newPassword: 'NewStrong!2026',
      });
      assert.equal(confirmRes.status, 200);
      assert.equal(confirmRes.body.ok, true);
      assert.equal(confirmRes.body.email, 'karthik.rajan@example.com');

      // Single-use token cannot be replayed
      const replayRes = await postJson(container.app, '/api/v1/auth/password-reset/confirm', {
        resetToken: okVerify.body.resetToken,
        newPassword: 'AnotherStrong!2026',
      });
      assert.equal(replayRes.status, 400);
      assert.equal(replayRes.body.error.code, 'INVALID_OR_EXPIRED_RESET_TOKEN');

      // Previous active session is revoked on password reset
      const oldSessionCheck = await getJson(container.app, '/api/v1/auth/me', {
        Authorization: `Bearer ${initialToken}`,
      });
      assert.equal(oldSessionCheck.status, 401);

      // Old password no longer works
      const oldLogin = await postJson(container.app, '/api/v1/auth/login', {
        email: 'karthik.rajan@example.com',
        password: 'OldPassword!2026',
      });
      assert.equal(oldLogin.status, 401);

      // New password logs in cleanly
      const newLogin = await postJson(container.app, '/api/v1/auth/login', {
        email: 'karthik.rajan@example.com',
        password: 'NewStrong!2026',
      });
      assert.equal(newLogin.status, 200);
      assert.equal(newLogin.body.user.email, 'karthik.rajan@example.com');
    } finally {
      container.db.close();
    }
  });

  it('2. locks out OTP verification after 5 wrong attempts', async () => {
    const container = createServerApp({
      dbPath: ':memory:',
      rateLimitOptions: { disableRateLimiting: true },
    });

    try {
      await postJson(container.app, '/api/v1/auth/register', {
        name: 'Priya Menon',
        email: 'priya.menon@example.com',
        phone: '9988776655',
        password: 'StartPass!2026',
        role: 'DEVELOPER',
      });

      const reqOtp = await postJson(container.app, '/api/v1/auth/password-reset/request', {
        phone: '9988776655',
      });
      assert.equal(reqOtp.status, 200);
      const wrongOtp = reqOtp.body.sandboxOtp === '000000' ? '999999' : '000000';

      for (let i = 0; i < 5; i++) {
        const res = await postJson(container.app, '/api/v1/auth/password-reset/verify', {
          challengeId: reqOtp.body.challengeId,
          phone: '9988776655',
          otp: wrongOtp,
        });
        assert.equal(res.status, 400);
      }

      // 6th attempt even with the right OTP must be blocked
      const lockedRes = await postJson(container.app, '/api/v1/auth/password-reset/verify', {
        challengeId: reqOtp.body.challengeId,
        phone: '9988776655',
        otp: reqOtp.body.sandboxOtp,
      });
      assert.equal(lockedRes.status, 429);
      assert.equal(lockedRes.body.error.code, 'OTP_MAX_ATTEMPTS_EXCEEDED');
    } finally {
      container.db.close();
    }
  });

  it('3. FullScreenLoginPage never auto-fills OTP, hides password inputs until verified, and removes Fiduciary Escrow Ledger box', () => {
    const loginSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/auth/FullScreenLoginPage.tsx'),
      'utf8'
    );
    assert.ok(!loginSrc.includes('setEnteredResetCode(otpCode)'), 'OTP must never be auto-filled');
    assert.ok(!loginSrc.includes('Auto-filled for instant verification'), 'no auto-fill banner');
    assert.ok(loginSrc.includes("resetStep === 'MOBILE'"), 'Step 1 mobile-only view exists');
    assert.ok(loginSrc.includes("resetStep === 'OTP'"), 'Step 2 OTP-only view exists');
    assert.ok(
      loginSrc.includes("resetStep === 'NEW_PASSWORD' && resetVerifiedToken"),
      'Step 3 password inputs strictly gated by verified token'
    );
    assert.ok(!loginSrc.includes('Fiduciary Escrow Ledger'), 'old boxed Fiduciary Escrow Ledger card removed');
    assert.ok(!loginSrc.includes('SHA-256 SEALED'), 'old badge pill removed');
  });
});

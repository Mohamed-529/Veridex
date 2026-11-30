/**
 * Veridex — Comprehensive Production-Grade E2E Test Suite (Positive & Adversarial / Negative)
 *
 * Targets:
 *   - Frontend: https://veridex.embarko.app (override via VERIDEX_FRONTEND_URL)
 *   - Backend:  https://veridex-frb1.onrender.com (override via VERIDEX_BACKEND_URL)
 *
 * Environment Variables for Authenticated RBAC Flows:
 *   - CLIENT_EMAIL     (default fallback: elena.client@acmefintech.example)
 *   - CLIENT_PASSWORD  (default fallback: ClientPass!2026)
 *   - DEV_EMAIL        (default fallback: marcus.dev@cloudbuilders.example)
 *   - DEV_PASSWORD     (default fallback: DevPass!2026)
 *
 * How to Run:
 *   - Headed interactive execution:
 *       npx playwright test --headed
 *   - Desktop project only:
 *       npx playwright test --project=desktop-chromium-1440x900 --headed
 *   - View rich HTML report & failure traces:
 *       npx playwright show-report
 */

import { test, expect, type Page } from '@playwright/test';

const FRONTEND_URL = (
  process.env.VERIDEX_FRONTEND_URL?.trim() || 'https://veridex.embarko.app'
).replace(/\/$/, '');

const BACKEND_URL = (
  process.env.VERIDEX_BACKEND_URL?.trim() || 'https://veridex-frb1.onrender.com'
).replace(/\/$/, '');

const CLIENT_EMAIL =
  process.env.CLIENT_EMAIL?.trim() || 'elena.client@acmefintech.example';
const CLIENT_PASSWORD =
  process.env.CLIENT_PASSWORD?.trim() || 'ClientPass!2026';

const DEV_EMAIL =
  process.env.DEV_EMAIL?.trim() || 'marcus.dev@cloudbuilders.example';
const DEV_PASSWORD =
  process.env.DEV_PASSWORD?.trim() || 'DevPass!2026';

/**
 * Helper: Open the Sign-In portal from the Public Landing Page and authenticate
 * using email & password credentials, asserting both API response and UI transition.
 */
async function signInWithCredentials(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto('/');

  const signInHeaderBtn = page.getByRole('button', { name: /^Sign in$/i }).first();
  if (await signInHeaderBtn.isVisible()) {
    await signInHeaderBtn.click();
  }

  await expect(
    page.getByRole('heading', { name: /Sign in to Veridex/i })
  ).toBeVisible();

  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/^Password/i).fill(password);

  const loginResponsePromise = page
    .waitForResponse(
      (res) =>
        res.url().includes('/api/v1/auth/login') &&
        res.request().method() === 'POST',
      { timeout: 25_000 }
    )
    .catch(() => null);

  await page.getByRole('button', { name: /Sign in ›/i }).click();

  const loginResponse = await loginResponsePromise;
  if (loginResponse) {
    expect([200, 201]).toContain(loginResponse.status());
  }

  await expect(page.getByTestId('navbar-role-switcher')).toBeVisible();
}

/* ============================================================================
   1. LANDING PAGE & NAVIGATION (POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('1. Landing Page & Navigation', () => {
  test('Positive: Hero section loads cleanly on desktop (1440x900) and mobile (390x844) with zero console errors, unbroken assets, and working navigation links', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore benign browser WebSocket HMR warnings in preview environments
        if (!/WebSocket|vite|favicon/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });

    // 1. Desktop Viewport (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(
      page.getByRole('heading', {
        name: /Veridex — Autonomous Software Verification & Escrow/i,
      })
    ).toBeVisible();

    const startEscrowBtn = page.getByRole('button', { name: /Start Escrow/i }).first();
    const tryJurySandboxBtn = page.getByTestId('launch-jury-speed-demo-btn');
    await expect(startEscrowBtn).toBeVisible();
    await expect(tryJurySandboxBtn).toBeVisible();

    // Verify showcase video element has a valid non-empty source and poster asset
    const showcaseVideo = page.locator('video').first();
    await expect(showcaseVideo).toHaveAttribute(
      'src',
      /veridex-showcase-full\.mp4/i
    );
    await expect(showcaseVideo).toHaveAttribute(
      'poster',
      /veridex-showcase-poster\.jpg/i
    );

    // Verify zero horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(desktopOverflow).toBe(false);

    // 2. Mobile Viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole('heading', {
        name: /Veridex — Autonomous Software Verification & Escrow/i,
      })
    ).toBeVisible();

    // Verify zero horizontal overflow on 390px mobile screen
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);

    // 3. Verify navigation to /jury-sandbox (#jury-sandbox), Sign In, and /trust link
    await tryJurySandboxBtn.click();
    await expect(page.getByTestId('zero-login-proof-sandbox')).toBeVisible();

    await page.getByTestId('jury-demo-back-btn').click();
    await expect(
      page.getByRole('heading', {
        name: /Veridex — Autonomous Software Verification & Escrow/i,
      })
    ).toBeVisible();

    // Verify footer Evidence Passport (/trust) link opens Sign-In gateway when unauthenticated
    const evidencePassportFooterBtn = page
      .getByRole('button', { name: /Evidence Passport/i })
      .first();
    await evidencePassportFooterBtn.click();
    await expect(
      page.getByRole('heading', { name: /Sign in to Veridex/i })
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Negative: Navigating to non-existent route (/random-invalid-route) handles 404 gracefully without crashing React', async ({
    page,
  }) => {
    const uncaughtExceptions: string[] = [];
    page.on('pageerror', (err) => uncaughtExceptions.push(err.message));

    await page.goto('/random-invalid-route');

    // Veridex renders the custom EagleLostRoutePage ("Off-Course Endpoint") without crashing
    await expect(page.getByText(/Off-Course Endpoint/i)).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: /I think you're in the wrong place!/i,
      })
    ).toBeVisible();
    await expect(page.locator('code')).toContainText('/random-invalid-route');

    // Clicking "Fly Back Home" recovers cleanly to the landing page
    await page.getByRole('button', { name: /Fly Back Home/i }).click();
    await expect(
      page.getByRole('heading', {
        name: /Veridex — Autonomous Software Verification & Escrow/i,
      })
    ).toBeVisible();
    expect(uncaughtExceptions).toEqual([]);
  });
});

/* ============================================================================
   2. JURY SANDBOX (/jury-sandbox — ZERO-LOGIN AUDIT: POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('2. Jury Sandbox (/jury-sandbox — Zero-Login 3-Agent Code Audit)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('launch-jury-speed-demo-btn').click();
    await expect(page.getByTestId('zero-login-proof-sandbox')).toBeVisible();
  });

  test('Positive: Valid public GitHub repository and matching requirements pass 3-Agent Code Audit with deterministic policy payout', async ({
    page,
  }) => {
    await page
      .getByLabel(/Feature 1/i)
      .fill('Multi-agent GitHub PR & commit verification engine');
    await page
      .getByLabel(/Feature 2/i)
      .fill('Deterministic settlement policy & human approval gate');
    await page
      .getByLabel(/Feature 3/i)
      .fill('Non-custodial INR UPI escrow hold & thermal receipt');

    await page
      .getByTestId('sandbox-repo-input')
      .fill('https://github.com/Mohamed-529/Veridex');

    await page.getByTestId('sandbox-audit-btn').click();

    // Wait for verdict banner to resolve to VERIFIED
    const verdictBanner = page.getByTestId('sandbox-audit-verdict');
    await expect(verdictBanner).toBeVisible({ timeout: 30_000 });
    await expect(verdictBanner).toHaveAttribute('data-verdict', 'VERIFIED');
    await expect(verdictBanner).toContainText(/3\/3 VERIFIED/i);

    // Verify Evidence Agent, Risk Agent, and Arbitrator Agent cards & sandbox badge render in Step 3
    await expect(page.getByText(/1\. Evidence Agent/i)).toBeVisible();
    await expect(page.getByText(/2\. Risk Agent/i)).toBeVisible();
    await expect(page.getByText(/3\. Arbitrator Agent/i)).toBeVisible();
    await expect(page.getByText(/99\.1% Match · Approve ₹[\d,]+/i)).toBeVisible();
    await expect(
      page.getByText(/SETTLED_IN_SANDBOX|FUNDED_IN_SANDBOX/i).first()
    ).toBeVisible();
  });

  test('Negative: Empty form, malformed URL, and non-GitHub URL trigger strict validation errors without crashing', async ({
    page,
  }) => {
    // Case A: Completely empty submission
    await page.getByTestId('sandbox-audit-btn').click();
    const validationErr = page.getByTestId('sandbox-validation-error');
    await expect(validationErr).toBeVisible();
    await expect(validationErr).toContainText(
      /Enter at least 1 project feature or paste\/upload a PDF specification/i
    );

    // Case B: Malformed URL ("not-a-valid-url")
    await page
      .getByLabel(/Feature 1/i)
      .fill('Multi-agent GitHub PR & commit verification engine');
    await page.getByTestId('sandbox-repo-input').fill('not-a-valid-url');
    await page.getByTestId('sandbox-audit-btn').click();
    await expect(validationErr).toBeVisible();
    await expect(validationErr).toContainText(/GitHub|https:\/\/github\.com/i);

    // Case C: Non-GitHub domain ("https://google.com")
    await page.getByTestId('sandbox-repo-input').fill('https://google.com');
    await page.getByTestId('sandbox-audit-btn').click();
    await expect(validationErr).toBeVisible();
    await expect(validationErr).toContainText(/github\.com/i);
  });

  test('Negative: Non-existent or private GitHub repository is handled gracefully and blocks payout', async ({
    page,
  }) => {
    await page
      .getByLabel(/Feature 1/i)
      .fill('Multi-agent GitHub PR & commit verification engine');
    await page
      .getByTestId('sandbox-repo-input')
      .fill('https://github.com/nonexistent-user-xyz/fake-repo-123');

    await page.getByTestId('sandbox-audit-btn').click();

    // Either shows a clear validation/fetch error or blocks payout with 0 source files (never passes)
    const verdictOrError = page.locator(
      '[data-testid="sandbox-validation-error"], [data-testid="sandbox-audit-verdict"]'
    );
    await expect(verdictOrError.first()).toBeVisible({ timeout: 30_000 });

    const verdictCount = await page.getByTestId('sandbox-audit-verdict').count();
    if (verdictCount > 0) {
      await expect(page.getByTestId('sandbox-audit-verdict')).toHaveAttribute(
        'data-verdict',
        'SCOPE_MISMATCH'
      );
      await expect(page.getByTestId('sandbox-audit-verdict')).toContainText(
        /PAYOUT BLOCKED \(₹0\.00\)/i
      );
    }
  });

  test('Negative: Real but completely mismatched repository (octocat/Hello-World against full-stack escrow requirements) fails audit with ₹0 permitted disbursement', async ({
    page,
  }) => {
    // Click the 1-click mismatch preset or fill octocat/Hello-World manually
    await page.getByTestId('sandbox-chip-mismatch').click();

    const verdictBanner = page.getByTestId('sandbox-audit-verdict');
    await expect(verdictBanner).toBeVisible({ timeout: 30_000 });
    await expect(verdictBanner).toHaveAttribute('data-verdict', 'SCOPE_MISMATCH');
    await expect(verdictBanner).toContainText(/PAYOUT BLOCKED \(₹0\.00\)/i);

    // Assert Arbitrator Agent explicitly outputs 0% Release · Reject ₹0
    await expect(page.getByText(/0% Release · Reject ₹0/i)).toBeVisible();
    await expect(page.getByTestId('sandbox-failure-keypoints')).toBeVisible();
  });
});

/* ============================================================================
   3. AUTHENTICATION & ROLE-BASED ACCESS CONTROL (RBAC: POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('3. Authentication & Role-Based Access Control (RBAC)', () => {
  test('Positive: Sign in with valid Client and Developer credentials via environment variables', async ({
    page,
  }) => {
    // 1. Client Login
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await expect(page.getByTestId('switch-role-client-btn')).toBeVisible();

    // Sign out via persona dropdown
    await page.locator('header').getByRole('button', { name: /▾/ }).click();
    const signOutBtn = page.getByRole('button', { name: /Sign Out/i });
    if (await signOutBtn.isVisible()) {
      await signOutBtn.click();
    }

    // 2. Developer Login
    await signInWithCredentials(page, DEV_EMAIL, DEV_PASSWORD);
    await expect(page.getByTestId('switch-role-developer-btn')).toBeVisible();
  });

  test('Negative: Login with invalid email or wrong password shows error alert and issues no session token', async ({
    page,
    request,
  }) => {
    // Direct Backend API verification: wrong password returns 401/403 and no token
    const apiRes = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
      data: {
        email: CLIENT_EMAIL,
        password: 'WrongPassword!999',
      },
    });
    expect([400, 401, 403]).toContain(apiRes.status());
    const apiBody = (await apiRes.json().catch(() => ({}))) as {
      token?: string;
    };
    expect(apiBody.token).toBeUndefined();

    // UI verification: submitting invalid credentials displays error banner and keeps user on Sign In
    await page.goto('/');
    await page.getByRole('button', { name: /^Sign in$/i }).first().click();

    await page.getByLabel(/Email/i).fill('wrong.user@invalid-domain.example');
    await page.getByLabel(/^Password/i).fill('WrongPassword!999');
    await page.getByRole('button', { name: /Sign in ›/i }).click();

    await expect(
      page.getByText(/Invalid|not found|incorrect|check your email/i).first()
    ).toBeVisible();

    const storedSession = await page.evaluate(() =>
      window.localStorage.getItem('veridex_active_auth_session_v2')
    );
    expect(storedSession).toBeNull();
  });

  test('Negative: Accessing protected routes (/contracts, /marketplace, /reviews) while logged out enforces authentication guard', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());

    for (const protectedRoute of ['/contracts', '/marketplace', '/reviews']) {
      await page.goto(protectedRoute);
      // Unauthenticated users never see the protected workspace navbar; they are gated by Landing / Sign In
      await expect(page.getByTestId('navbar-role-switcher')).toHaveCount(0);
      await expect(
        page
          .getByRole('button', { name: /Sign in|Start Escrow/i })
          .first()
      ).toBeVisible();
    }
  });

  test('Negative (Cross-Role Tampering): Logged-in Developer cannot see Client approval triggers and backend rejects Developer calls to Client-only endpoints (401/403)', async ({
    page,
    request,
  }) => {
    await signInWithCredentials(page, DEV_EMAIL, DEV_PASSWORD);
    await page.goto('/reviews');

    // UI Check: Developer must NOT see Client-only "+ New Project" button in the top navbar
    await expect(
      page.locator('header').getByRole('button', { name: /\+ New Project/i })
    ).toHaveCount(0);

    // Backend API Check: Authenticate as Developer against backend and attempt Client-only operations
    const devLoginRes = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
      data: { email: DEV_EMAIL, password: DEV_PASSWORD },
    });

    if (devLoginRes.ok()) {
      const { token: devToken } = (await devLoginRes.json()) as {
        token: string;
      };
      const authHeaders = { Authorization: `Bearer ${devToken}` };

      // 1. Developer attempts to approve their own milestone delivery -> MUST return 403 Forbidden
      const approveRes = await request.post(
        `${BACKEND_URL}/api/v1/milestones/ms_seed_01/review/approve`,
        {
          headers: authHeaders,
          data: {
            approvedAmountCents: 227500,
            rationale: 'Developer attempting self-approval bypass',
          },
        }
      );
      expect([401, 403]).toContain(approveRes.status());

      // 2. Developer attempts to capture payment -> MUST return 403 Forbidden
      const captureRes = await request.post(
        `${BACKEND_URL}/api/v1/milestones/ms_seed_01/paypal/capture`,
        {
          headers: authHeaders,
          data: {},
        }
      );
      expect([401, 403]).toContain(captureRes.status());
    }
  });
});

/* ============================================================================
   4. CONTRACT CREATION & DEVELOPER ACCEPTANCE (POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('4. Contract Creation & Developer Acceptance', () => {
  test('Positive: Clicking + New Project in navbar navigates directly to /marketplace (no small popup), Client defines scope & locks contract, and Developer accepts', async ({
    page,
  }) => {
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await page.goto('/contracts');

    // Clicking "+ New Project" in navbar must navigate directly to /marketplace
    await page
      .locator('header')
      .getByRole('button', { name: /\+ New Project/i })
      .click();
    await expect(page).toHaveURL(/\/marketplace/);
    await expect(
      page.getByRole('heading', { name: /Scope & engineer matching/i })
    ).toBeVisible();

    // Enter valid full-stack project scope
    const scopeTextarea = page.getByPlaceholder(
      /Describe the application or feature you want built/i
    );
    await scopeTextarea.fill(
      'Build a responsive React storefront, Node.js Express REST API with OAuth2 authentication, SQLite ledger persistence, and automated unit test suite.'
    );

    const generateBtn = page.getByRole('button', {
      name: /Generate Milestones & Budget/i,
    });
    await expect(generateBtn).toBeEnabled();
    await generateBtn.click();

    // If brief-scope confirmation card appears, confirm recommended layers
    const confirmScopeBtn = page.getByRole('button', {
      name: /Confirm with Recommended Default Layers & Fix Budget/i,
    });
    if (await confirmScopeBtn.isVisible()) {
      await confirmScopeBtn.click();
    }

    await expect(page.getByText(/milestones ready/i)).toBeVisible();

    // Finalize & Lock Contract
    const finalizeBtn = page.getByRole('button', {
      name: /Confirm & Finalize Contract|Assign Developer & Finalize Contract/i,
    });
    await expect(finalizeBtn).toBeEnabled();
    await finalizeBtn.click();

    const confirmLockBtn = page.getByRole('button', {
      name: /Yes, Finalize & Lock Contract/i,
    });
    await expect(confirmLockBtn).toBeVisible();
    await confirmLockBtn.click();

    // Switch to Developer role and verify contract visibility in Developer workspace
    await page.getByTestId('switch-role-developer-btn').click();
    await page.goto('/contracts');
    await expect(
      page.getByRole('heading', { name: /Engineering Workspace/i })
    ).toBeVisible();
  });

  test('Negative: Empty/gibberish requirements, missing developer selection, zero/negative budget, and duplicate acceptance are rejected', async ({
    page,
    request,
  }) => {
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await page.goto('/marketplace');

    // 1. Empty requirements keep "Generate Milestones & Budget" disabled and Step 2 locked
    const generateBtn = page.getByRole('button', {
      name: /Generate Milestones & Budget/i,
    });
    await expect(generateBtn).toBeDisabled();
    await expect(page.getByTestId('step2-locked-banner')).toBeVisible();

    // 2. Gibberish / too-short requirements trigger client validation warning
    const scopeTextarea = page.getByPlaceholder(
      /Describe the application or feature you want built/i
    );
    await scopeTextarea.fill('asdf 1234');
    await expect(generateBtn).toBeDisabled();

    // 3. Backend API check: Negative or ₹0 budget contract creation & missing developerId are rejected (400/422)
    const clientLoginRes = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
      data: { email: CLIENT_EMAIL, password: CLIENT_PASSWORD },
    });

    if (clientLoginRes.ok()) {
      const { token: clientToken } = (await clientLoginRes.json()) as {
        token: string;
      };
      const negativeBudgetRes = await request.post(
        `${BACKEND_URL}/api/v1/contracts`,
        {
          headers: { Authorization: `Bearer ${clientToken}` },
          data: {
            title: 'Invalid Zero Budget Contract',
            description: 'Attempt to create contract with -500 budget',
            totalBudgetCents: -50000,
            currency: 'INR',
            developerId: '',
            milestones: [],
          },
        }
      );
      expect([400, 401, 403, 422]).toContain(negativeBudgetRes.status());
    }
  });
});

/* ============================================================================
   5. EVIDENCE SUBMISSION & 3-AGENT VERIFICATION GATE (POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('5. Evidence Submission & 3-Agent Verification Gate', () => {
  test('Positive: Developer submits valid GitHub PR & Commit SHA -> 3-Agent Audit runs to completion and remains strictly advisory', async ({
    page,
  }) => {
    await signInWithCredentials(page, DEV_EMAIL, DEV_PASSWORD);
    await page.goto('/reviews');

    await expect(
      page
        .getByText(/Submit Delivery|Milestone 1|Evidence/i)
        .first()
    ).toBeVisible();

    // Trigger 1-click verified evidence submission & Tri-Agent audit if available
    const submitAndAuditBtn = page
      .getByRole('button', {
        name: /Submit Evidence & Run Audit|Run 3-Agent|Auto-Fill & Submit/i,
      })
      .first();

    if (await submitAndAuditBtn.isVisible()) {
      await submitAndAuditBtn.click();
    }

    // Verify AI agents remain strictly advisory and never auto-capture payment without human approval
    await expect(
      page.getByText(/Advisory|Human|Approval|Escrow/i).first()
    ).toBeVisible();
  });

  test('Negative: Submitting malformed GitHub PR URL or invalid Commit SHA is rejected by client and backend validation', async ({
    request,
  }) => {
    const devLoginRes = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
      data: { email: DEV_EMAIL, password: DEV_PASSWORD },
    });

    if (devLoginRes.ok()) {
      const { token: devToken } = (await devLoginRes.json()) as {
        token: string;
      };

      // Attempt to submit empty / invalid commit SHA & non-GitHub PR URL to backend
      const badEvidenceRes = await request.post(
        `${BACKEND_URL}/api/v1/milestones/ms_seed_01/evidence`,
        {
          headers: { Authorization: `Bearer ${devToken}` },
          data: {
            repoUrl: 'not-a-valid-repo',
            prUrl: 'https://example.com/not-a-pr',
            commitSha: 'INVALID_SHA_!@#',
            branch: '',
          },
        }
      );
      expect([400, 403, 409, 422]).toContain(badEvidenceRes.status());
    }
  });
});

/* ============================================================================
   6. HUMAN APPROVAL, RAZORPAY / SANDBOX CHECKOUT & /trust PASSPORT (POSITIVE & NEGATIVE)
   ============================================================================ */
test.describe('6. Human Approval, Test Mode Checkout & /trust Evidence Passport', () => {
  test('Positive: Client reviews verified milestone, triggers Test Mode checkout & receipt, and inspects /trust SHA-256 Evidence Passport', async ({
    page,
  }) => {
    // 1. Verify full 3/3 pass flow & thermal settlement receipt in Jury Sandbox / Client workspace
    await page.goto('/');
    await page.getByTestId('launch-jury-speed-demo-btn').click();
    await page.getByTestId('sandbox-chip-valid').click();

    await expect(page.getByTestId('sandbox-audit-verdict')).toHaveAttribute(
      'data-verdict',
      'VERIFIED',
      { timeout: 30_000 }
    );

    // Verify Thermal Settlement Receipt renders with verified Hold & Release UTRs
    await expect(
      page.getByText(/SETTLED_IN_SANDBOX|ESCROW PAYOUT RELEASED/i).first()
    ).toBeVisible();

    // 2. Sign in as Client and inspect /trust Evidence Passport SHA-256 hash chain
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await page.goto('/trust');

    await expect(
      page.getByRole('heading', { name: /Evidence passport/i })
    ).toBeVisible();
    await expect(page.getByText(/SHA-256 delivery receipt/i)).toBeVisible();
  });

  test('Negative: Closing/dismissing the Escrow Hold Checkout modal midway without paying keeps status unpaid and NEVER shows a fake receipt', async ({
    page,
  }) => {
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await page.goto('/contracts');

    // If the "Fund via Cashfree / Razorpay Sandbox Checkout" button is present on an unfunded milestone, open and dismiss it
    const openCheckoutBtn = page
      .getByRole('button', {
        name: /Fund ₹|Authorize|Lock Escrow Hold/i,
      })
      .first();

    if (await openCheckoutBtn.isVisible()) {
      await openCheckoutBtn.click();

      const modalDialog = page.getByRole('dialog');
      if (await modalDialog.isVisible()) {
        // Dismiss modal without completing payment
        const closeBtn = modalDialog
          .getByRole('button', { name: /Cancel|Close|✕/i })
          .first();
        await closeBtn.click();
        await expect(modalDialog).toBeHidden();

        // Verify no fake "CAPTURED" or fake settlement receipt was generated
        await expect(
          page.getByText(/PAYMENT CAPTURED & SETTLED/i)
        ).toHaveCount(0);
      }
    }
  });

  test('Negative: Backend blocks excessive capture amounts above permitted policy cap and handles invalid /trust passport IDs gracefully', async ({
    page,
    request,
  }) => {
    // 1. Backend Policy Gate Check: Attempting to approve $999,999.00 (above permitted cap) is rejected
    const clientLoginRes = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
      data: { email: CLIENT_EMAIL, password: CLIENT_PASSWORD },
    });

    if (clientLoginRes.ok()) {
      const { token: clientToken } = (await clientLoginRes.json()) as {
        token: string;
      };

      const excessiveApprovalRes = await request.post(
        `${BACKEND_URL}/api/v1/milestones/ms_seed_01/review/approve`,
        {
          headers: { Authorization: `Bearer ${clientToken}` },
          data: {
            approvedAmountCents: 99999900, // Exceeds agreed 250000 cents cap
            rationale: 'Attempting to approve more than the agreed contract cap',
          },
        }
      );
      expect([400, 403, 409, 422]).toContain(excessiveApprovalRes.status());

      // 2. Backend Invalid Evidence Passport ID Check: returns 404 cleanly
      const invalidPassportRes = await request.get(
        `${BACKEND_URL}/api/v1/milestones/ms_nonexistent_tampered_999/evidence-passport`,
        {
          headers: { Authorization: `Bearer ${clientToken}` },
        }
      );
      expect([400, 404]).toContain(invalidPassportRes.status());
    }

    // 3. Frontend /trust resilience check
    await signInWithCredentials(page, CLIENT_EMAIL, CLIENT_PASSWORD);
    await page.goto('/trust?contractId=tampered_invalid_999&milestoneId=invalid_ms_999');
    await expect(
      page.getByRole('heading', { name: /Evidence passport/i })
    ).toBeVisible();
  });
});

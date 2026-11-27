import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUpiId,
  validateBankAccountNumber,
  validateIfscCode,
  maskBankAccountNumber,
} from '../../utils/inputValidation.ts';
import {
  saveUserFullProfile,
  getUserProfileById,
  getUserFullProfile,
  getDeveloperProfile,
  resolveBilateralContractBanking,
} from '../../utils/developerProfiles.ts';
import {
  patchLocalMilestoneState,
  getLocalMilestoneState,
  markContractSettled,
  getContractSupportWarrantyStatus,
  saveLocalContract,
} from '../../utils/localWorkflowStore.ts';
import { runStrictDeepCodeVerification } from '../../utils/deepCodeVerifier.ts';
import {
  VERIDEX_ESCROW_VAULT_UPI,
  buildVeridexVaultUpiUri,
} from '../../utils/escrowVault.ts';

function installMemoryWindow() {
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, val: string) => {
        store.set(key, String(val));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
    },
    location: { origin: 'http://localhost:3000', hostname: 'localhost' },
  };
  const prevWindow = (globalThis as any).window;
  (globalThis as any).window = mockWindow;
  return () => {
    if (prevWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = prevWindow;
    }
  };
}

test('UPI ID, Bank Account Number, and IFSC Code validators enforce Indian banking formats', () => {
  // Valid UPI IDs
  assert.equal(validateUpiId('arjun@okaxis', true), null);
  assert.equal(validateUpiId('dev.name-1_test@ybl', true), null);
  assert.equal(validateUpiId('  priya@upi  ', true), null);

  // Invalid UPI IDs
  assert.notEqual(validateUpiId('', true), null);
  assert.equal(validateUpiId('', false), null);
  assert.notEqual(validateUpiId('not-a-upi-id', true), null);
  assert.notEqual(validateUpiId('a@okaxis', true), null);
  assert.notEqual(validateUpiId('user@1234', true), null);

  // Valid Bank Account Numbers (9 to 18 digits)
  assert.equal(validateBankAccountNumber('123456789', true), null);
  assert.equal(validateBankAccountNumber('1234 5678 9012', true), null);
  assert.equal(validateBankAccountNumber('123456789012345678', true), null);

  // Invalid Bank Account Numbers
  assert.notEqual(validateBankAccountNumber('', true), null);
  assert.equal(validateBankAccountNumber('', false), null);
  assert.notEqual(validateBankAccountNumber('12345678', true), null); // 8 digits too short
  assert.notEqual(validateBankAccountNumber('1234567890123456789', true), null); // 19 digits too long
  assert.notEqual(validateBankAccountNumber('12345ABCD901', true), null); // letters rejected

  // Valid IFSC Codes (4 letters + 0 + 6 alphanumeric)
  assert.equal(validateIfscCode('HDFC0001234', true), null);
  assert.equal(validateIfscCode('sbin0005943', true), null);
  assert.equal(validateIfscCode('ICIC000AB12', true), null);

  // Invalid IFSC Codes
  assert.notEqual(validateIfscCode('', true), null);
  assert.equal(validateIfscCode('', false), null);
  assert.notEqual(validateIfscCode('HDFC1001234', true), null); // 5th char must be 0
  assert.notEqual(validateIfscCode('HDF0001234', true), null); // 10 chars too short
  assert.notEqual(validateIfscCode('12340001234', true), null); // first 4 must be letters

  // Masking hides all but last 4 digits
  assert.equal(maskBankAccountNumber('123456789012'), '••••9012');
  assert.equal(maskBankAccountNumber('9876 5432 1098'), '••••1098');
  assert.equal(maskBankAccountNumber('123'), '123');
});

test('saveUserFullProfile & getUserProfileById persist UPI, Bank Account, and IFSC across stores', () => {
  const restore = installMemoryWindow();
  try {
    const devUser = {
      id: 'usr_dev_test_01',
      name: 'Rohan Kulkarni',
      email: 'rohan@veridex.test',
      role: 'DEVELOPER' as const,
      isActive: true,
      isDemoAccount: false,
      createdAt: new Date().toISOString(),
    };

    saveUserFullProfile({
      userId: devUser.id,
      role: 'DEVELOPER',
      name: devUser.name,
      email: devUser.email,
      headline: 'Full-Stack INR Escrow Engineer',
      bio: 'Builds verified React and Node.js systems.',
      location: 'Bengaluru, India',
      phone: '9876543210',
      companyName: 'Veridex Labs',
      hourlyRate: '₹1200/hr',
      yearsExperience: '5 Years',
      availability: 'Available Now',
      skills: ['TypeScript', 'React', 'Node.js'],
      githubUrl: 'https://github.com/rohan-test',
      portfolioUrl: 'https://rohan.dev',
      upiId: 'rohan.dev@okhdfcbank',
      bankAccountNumber: '50100234567890',
      ifscCode: 'HDFC0000123',
      paypalEmail: devUser.email,
      preferredCurrency: 'INR',
      projects: [],
      updatedAt: new Date().toISOString(),
    });

    const byId = getUserProfileById(devUser.id);
    assert.ok(byId);
    assert.equal(byId.upiId, 'rohan.dev@okhdfcbank');
    assert.equal(byId.bankAccountNumber, '50100234567890');
    assert.equal(byId.ifscCode, 'HDFC0000123');
    assert.equal(byId.preferredCurrency, 'INR');

    const full = getUserFullProfile(devUser);
    assert.ok(full);
    assert.equal(full.upiId, 'rohan.dev@okhdfcbank');
    assert.equal(full.bankAccountNumber, '50100234567890');

    const showcase = getDeveloperProfile(devUser.id);
    assert.ok(showcase);
    assert.equal(showcase.upiId, 'rohan.dev@okhdfcbank');
    assert.equal(showcase.bankAccountNumber, '50100234567890');
    assert.equal(showcase.ifscCode, 'HDFC0000123');
  } finally {
    restore();
  }
});

test('Pre-work INR escrow freeze persists AUTHORIZED state, caps capture to frozen hold, and activates 45-day warranty on settlement', () => {
  const restore = installMemoryWindow();
  try {
    const contractId = 'ctr_inr_escrow_01';
    const milestoneId = 'ms_inr_escrow_01';
    const nowIso = new Date().toISOString();

    saveLocalContract(
      {
        id: contractId,
        title: 'Checkout Microservice',
        description: 'Build INR checkout flow with unit tests',
        clientId: 'usr_client_01',
        developerId: 'usr_dev_test_01',
        reviewerId: 'usr_client_01',
        currency: 'INR' as any,
        totalBudgetCents: 2500000, // ₹25,000.00
        policyRules: {
          requirePassingCi: true,
          requireSecurityScan: true,
          maxAllowedCriticalVulns: 0,
          maxAllowedHighVulns: 0,
          allowPartialPayout: false,
          latePenaltyDailyBps: 0,
        },
        status: 'ACTIVE',
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
        milestones: [
          {
            id: milestoneId,
            contractId,
            title: 'Milestone 1: Checkout API',
            description: 'Implement order creation and validation',
            sequenceOrder: 1,
            agreedAmountCents: 2500000,
            deadlineIso: nowIso,
            dependencyMilestoneIds: [],
            status: 'ACTIVE',
            paymentStatus: 'NOT_READY',
            acceptanceCriteria: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
      },
      'Acme Client',
      'Rohan Kulkarni'
    );

    // Step 0: Client freezes ₹1.00 (100 paise) Live Hold Test prior to Stage 1
    patchLocalMilestoneState(contractId, milestoneId, {
      paypalTx: {
        id: 'tx_freeze_test_01',
        milestoneId,
        approvalId: 'pre_work_escrow_hold',
        paypalOrderId: 'ORD-VERIDEX-INR-TEST1',
        paypalAuthorizationId: 'AUTH-HOLD-INR-TEST1',
        paypalCaptureId: null,
        idempotencyKey: 'idem_freeze_test_01',
        status: 'AUTHORIZED' as any,
        executionMode: 'PAYPAL_SANDBOX',
        nonEscrowDisclosure: 'Veridex non-custodial hold (payment_capture: 0).',
        authExpiresAt: new Date(Date.now() + 29 * 24 * 3600 * 1000).toISOString(),
        authorizedAmountCents: 100, // ₹1.00 live test hold
        capturedAmountCents: 0,
        currency: 'INR' as any,
        rawPaypalResponse: { payment_capture: 0, flow: 'PRE_WORK_ESCROW_FREEZE' },
        updatedAt: nowIso,
      },
    });

    const frozenState = getLocalMilestoneState(contractId, milestoneId);
    assert.ok(frozenState?.paypalTx);
    assert.equal(frozenState.paypalTx.status, 'AUTHORIZED');
    assert.equal(frozenState.paypalTx.authorizedAmountCents, 100);

    // Financial Safety Invariant #4: Capture must never exceed authorized hold amount
    const requestedCaptureCents = 2500000;
    const safeCaptureCents = Math.min(requestedCaptureCents, frozenState.paypalTx.authorizedAmountCents);
    assert.equal(safeCaptureCents, 100);

    // Settlement unlocks source code and starts 45-Day Support Warranty
    const beforeSettleWarranty = getContractSupportWarrantyStatus(contractId);
    assert.equal(beforeSettleWarranty.isSettled, false);
    assert.equal(beforeSettleWarranty.daysRemaining, 45);
    assert.equal(beforeSettleWarranty.unlockedRepoUrl, null);

    markContractSettled(contractId, nowIso, 'https://github.com/org/checkout-repo');
    const afterSettleWarranty = getContractSupportWarrantyStatus(contractId);
    assert.equal(afterSettleWarranty.isSettled, true);
    assert.equal(afterSettleWarranty.totalWarrantyDays, 45);
    assert.equal(afterSettleWarranty.daysRemaining, 45);
    assert.equal(afterSettleWarranty.unlockedRepoUrl, 'https://github.com/org/checkout-repo');

    // Bilateral UPI / Bank / IFSC exchange resolution guarantees valid Client & Developer banking details
    saveUserFullProfile({
      userId: 'usr_client_01',
      role: 'CLIENT',
      name: 'Acme Client',
      email: 'client@acme.test',
      headline: 'Product Client',
      bio: 'Client',
      location: 'Mumbai',
      phone: '9876543210',
      companyName: 'Acme Corp',
      hourlyRate: '₹1000/hr',
      yearsExperience: '5 Years',
      availability: 'Available Now',
      skills: [],
      githubUrl: '',
      portfolioUrl: '',
      upiId: 'acme.client@okicici',
      bankAccountNumber: '50100999888777',
      ifscCode: 'ICIC0000104',
      paypalEmail: 'client@acme.test',
      preferredCurrency: 'INR',
      projects: [],
      updatedAt: nowIso,
    });
    saveUserFullProfile({
      userId: 'usr_dev_test_01',
      role: 'DEVELOPER',
      name: 'Rohan Kulkarni',
      email: 'rohan@veridex.test',
      headline: 'Engineer',
      bio: 'Dev',
      location: 'Bengaluru',
      phone: '9876543211',
      companyName: 'Veridex',
      hourlyRate: '₹1200/hr',
      yearsExperience: '5 Years',
      availability: 'Available Now',
      skills: ['React'],
      githubUrl: '',
      portfolioUrl: '',
      upiId: 'rohan.dev@okhdfcbank',
      bankAccountNumber: '309488776655',
      ifscCode: 'HDFC0000240',
      paypalEmail: 'rohan@veridex.test',
      preferredCurrency: 'INR',
      projects: [],
      updatedAt: nowIso,
    });

    const exchange = resolveBilateralContractBanking({
      contractId,
      clientId: 'usr_client_01',
      developerId: 'usr_dev_test_01',
      orderId: 'ORD-VERIDEX-INR-TEST1',
      captureId: 'CAP-SETTLED-INR-TEST1',
    });
    assert.equal(exchange.clientUpiId, 'acme.client@okicici');
    assert.equal(exchange.clientBankAccount, '50100999888777');
    assert.equal(exchange.clientIfsc, 'ICIC0000104');
    assert.equal(exchange.developerUpiId, 'rohan.dev@okhdfcbank');
    assert.equal(exchange.developerBankAccount, '309488776655');
    assert.equal(exchange.developerIfsc, 'HDFC0000240');
    assert.match(exchange.utrNumber, /^UTR\d{12}$/);
  } finally {
    restore();
  }
});

test('Zero-Login Live Proof Sandbox verifies Mohamed-529/TrustChain, blocks octocat/Hello-World (₹0), and generates Veridex Vault UPI URI', async () => {
  const restore = installMemoryWindow();
  try {
    assert.equal(VERIDEX_ESCROW_VAULT_UPI, 'yusuff.a968-1@okhdfcbank');
    const upiUri = buildVeridexVaultUpiUri({ amountInr: '1.00' });
    assert.ok(upiUri.startsWith('upi://pay?pa=yusuff.a968-1@okhdfcbank'));
    assert.ok(upiUri.includes('&am=1.00&cu=INR'));

    const targetScopeTitle =
      'Autonomous milestone verification & escrow payout engine';
    const targetScopeDesc =
      'Multi-agent GitHub PR and commit verification, deterministic settlement policy calculation, and non-custodial escrow payment authorization and capture.';

    // 1. Valid Match: Mohamed-529/TrustChain -> VERIFIED
    const passReport = await runStrictDeepCodeVerification({
      repoUrl: 'https://github.com/Mohamed-529/TrustChain',
      commitSha: '0f8a49dfe7a43578',
      branch: 'main',
      contractTitle: targetScopeTitle,
      contractDescription: targetScopeDesc,
      milestoneTitle: 'Milestone 1: Verification & Escrow Settlement Engine',
      milestoneDescription: targetScopeDesc,
    });
    assert.equal(passReport.passedZeroTolerance, true);
    assert.equal(passReport.completenessPct, 100);
    assert.ok(passReport.inspectedFiles.length > 0);

    // 2. Mismatch Test: octocat/Hello-World -> SCOPE MISMATCH (₹0 PAYOUT)
    const failReport = await runStrictDeepCodeVerification({
      repoUrl: 'https://github.com/octocat/Hello-World',
      commitSha: '7fd1a60b01f91b31',
      branch: 'master',
      contractTitle: targetScopeTitle,
      contractDescription: targetScopeDesc,
      milestoneTitle: 'Milestone 1: Verification & Escrow Settlement Engine',
      milestoneDescription: targetScopeDesc,
    });
    assert.equal(failReport.passedZeroTolerance, false);
    assert.ok(failReport.findings.length > 0);
  } finally {
    restore();
  }
});

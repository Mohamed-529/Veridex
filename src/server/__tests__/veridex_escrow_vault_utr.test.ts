import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VERIDEX_ESCROW_VAULT_NAME,
  VERIDEX_ESCROW_VAULT_UPI,
  UTR_REGEX,
  buildDeveloperReleaseUpiUri,
  buildVaultHoldUpiUri,
  generateSimulatedUtr,
  isValidUpiVpa,
  normalizeUtrInput,
  validateUtrNumber,
} from '../../utils/escrowVault.ts';

test('Fixed Platform Escrow Vault constants are immutable and exact', () => {
  assert.equal(VERIDEX_ESCROW_VAULT_UPI, 'yusuff.a968-1@okhdfcbank');
  assert.equal(VERIDEX_ESCROW_VAULT_NAME, 'Veridex Escrow Vault');
  assert.equal(isValidUpiVpa(VERIDEX_ESCROW_VAULT_UPI), true);
});

test('Step 1 Hold UPI URI targets Fixed Veridex Escrow Vault with exact NPCI 2-decimal parameters', () => {
  const uri1 = buildVaultHoldUpiUri(1);
  assert.equal(
    uri1,
    'upi://pay?pa=yusuff.a968-1@okhdfcbank&pn=Veridex%20Escrow%20Vault&am=1.00&cu=INR&tn=VeridexEscrowHold'
  );

  const uriFractional = buildVaultHoldUpiUri(5200.5);
  assert.equal(
    uriFractional,
    'upi://pay?pa=yusuff.a968-1@okhdfcbank&pn=Veridex%20Escrow%20Vault&am=5200.50&cu=INR&tn=VeridexEscrowHold'
  );
});

test('Step 3 Release UPI URI targets dynamic Developer registered UPI ID', () => {
  const releaseUri = buildDeveloperReleaseUpiUri('yusuff.a968-1@okhdfcbank', 'Yusuf', 1);
  assert.equal(
    releaseUri,
    'upi://pay?pa=yusuff.a968-1@okhdfcbank&pn=Yusuf&am=1.00&cu=INR&tn=VeridexEscrowRelease'
  );

  const otherDevUri = buildDeveloperReleaseUpiUri('arjun@okaxis', 'Arjun Karthik', 2500);
  assert.equal(
    otherDevUri,
    'upi://pay?pa=arjun@okaxis&pn=Arjun%20Karthik&am=2500.00&cu=INR&tn=VeridexEscrowRelease'
  );

  // Rejects invalid/injected VPA schemes by falling back safely
  const unsafeAttempt = buildDeveloperReleaseUpiUri('javascript:alert(1)', 'Attacker', 100);
  assert.ok(unsafeAttempt.startsWith('upi://pay?pa=yusuff.a968-1@okhdfcbank'));
});

test('Strict 12-digit UTR validation rejects malformed inputs and accepts valid 12-digit numeric UTRs', () => {
  assert.equal(validateUtrNumber('429810374512'), null);
  assert.equal(validateUtrNumber('500123456789'), null);

  assert.notEqual(validateUtrNumber(''), null);
  assert.notEqual(validateUtrNumber('12345678901'), null); // 11 digits
  assert.notEqual(validateUtrNumber('1234567890123'), null); // 13 digits
  assert.notEqual(validateUtrNumber('42981037451A'), null); // alpha
  assert.notEqual(validateUtrNumber('4298 1037 4512'), null); // spaces

  assert.equal(normalizeUtrInput('UTR-4298 1037 451299'), '429810374512');
});

test('Simulated UTR generator produces strictly valid 12-digit numeric UTRs', () => {
  for (let i = 0; i < 10; i++) {
    const holdUtr = generateSimulatedUtr('4');
    const relUtr = generateSimulatedUtr('5');
    assert.match(holdUtr, UTR_REGEX);
    assert.match(relUtr, UTR_REGEX);
    assert.equal(validateUtrNumber(holdUtr), null);
    assert.equal(validateUtrNumber(relUtr), null);
  }
});

test('Zero-dependency Native SVG UPI QR, Bilateral Receipt Blur Toggle, and Full-Screen Jury Speed Demo are wired cleanly', () => {
  const nativeQrSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/payments/NativeUpiQrSvg.tsx'),
    'utf8'
  );
  assert.ok(nativeQrSrc.includes('QRCode.create('), 'NativeUpiQrSvg must generate synchronous inline SVG modules');
  assert.ok(!nativeQrSrc.includes('qrserver.com'), 'Must not depend on external QR image CDN');
  assert.ok(!nativeQrSrc.includes('dangerouslySetInnerHTML'), 'Must not use raw HTML injection');

  const receiptSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/reviews/SettlementReceiptPrinter.tsx'),
    'utf8'
  );
  assert.ok(receiptSrc.includes('receipt-blur-video-toggle'), 'SettlementReceiptPrinter must provide Blur for Video toggle');
  assert.ok(receiptSrc.includes('PAYER (CLIENT)'), 'SettlementReceiptPrinter must display bilateral Client Payer row');
  assert.ok(receiptSrc.includes('VAULT UPI'), 'SettlementReceiptPrinter must display Veridex Vault row');

  const sandboxSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/landing/ZeroLoginProofSandbox.tsx'),
    'utf8'
  );
  assert.ok(sandboxSrc.includes('NativeUpiQrSvg'), 'Jury Speed Demo must render native inline SVG UPI QR');
  assert.ok(sandboxSrc.includes('SettlementReceiptPrinter'), 'Jury Speed Demo must reuse SettlementReceiptPrinter');
  assert.ok(sandboxSrc.includes('runJuryRequirementAudit'), 'Jury Speed Demo must run per-requirement live GitHub audit');
  assert.ok(sandboxSrc.includes('sandbox-chip-valid'), 'Must include 100% Working Match preset');
  assert.ok(sandboxSrc.includes('sandbox-chip-partial'), 'Must include 2/3 Partial Match preset');
  assert.ok(sandboxSrc.includes('sandbox-chip-mismatch'), 'Must include Scope Mismatch preset');

  const landingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/landing/PublicLandingPage.tsx'),
    'utf8'
  );
  assert.ok(landingSrc.includes('launch-jury-speed-demo-btn'), 'PublicLandingPage must expose 45-Sec Jury Live Test button');
  assert.ok(landingSrc.includes('<ZeroLoginProofSandbox'), 'PublicLandingPage must open full-screen ZeroLoginProofSandbox');
});

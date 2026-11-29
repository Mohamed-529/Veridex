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

test('Fixed Platform Sandbox Vault constants are neutral and valid', () => {
  assert.equal(VERIDEX_ESCROW_VAULT_UPI, 'veridex.sandbox@razorpay');
  assert.equal(VERIDEX_ESCROW_VAULT_NAME, 'Veridex Test Mode Payment Hold');
  assert.equal(isValidUpiVpa(VERIDEX_ESCROW_VAULT_UPI), true);
});

test('Step 1 Hold UPI URI targets Sandbox Vault with exact NPCI 2-decimal parameters', () => {
  const uri1 = buildVaultHoldUpiUri(1);
  assert.equal(
    uri1,
    'upi://pay?pa=veridex.sandbox@razorpay&pn=Veridex%20Test%20Mode%20Payment%20Hold&am=1.00&cu=INR&tn=VeridexEscrowHold'
  );

  const uriFractional = buildVaultHoldUpiUri(5200.5);
  assert.equal(
    uriFractional,
    'upi://pay?pa=veridex.sandbox@razorpay&pn=Veridex%20Test%20Mode%20Payment%20Hold&am=5200.50&cu=INR&tn=VeridexEscrowHold'
  );
});

test('Step 3 Release UPI URI targets dynamic Developer registered UPI ID', () => {
  const releaseUri = buildDeveloperReleaseUpiUri('dev.demo@razorpay', 'Demo Dev', 1);
  assert.equal(
    releaseUri,
    'upi://pay?pa=dev.demo@razorpay&pn=Demo%20Dev&am=1.00&cu=INR&tn=VeridexEscrowRelease'
  );

  const otherDevUri = buildDeveloperReleaseUpiUri('arjun@okaxis', 'Arjun Karthik', 2500);
  assert.equal(
    otherDevUri,
    'upi://pay?pa=arjun@okaxis&pn=Arjun%20Karthik&am=2500.00&cu=INR&tn=VeridexEscrowRelease'
  );

  // Rejects invalid/injected VPA schemes by falling back safely
  const unsafeAttempt = buildDeveloperReleaseUpiUri('javascript:alert(1)', 'Attacker', 100);
  assert.ok(unsafeAttempt.startsWith('upi://pay?pa=veridex.sandbox@razorpay'));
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

import {
  tokenizeTextForCode,
  runJuryRequirementAudit,
  runStrictDeepCodeVerification,
} from '../../utils/deepCodeVerifier.ts';

function installMockWindowForVerifier() {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  };
  return () => {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  };
}

test('tokenizeTextForCode isolates camelCase/word boundaries so "car" never matches "CreditCard" or "AirlineCarrier"', () => {
  const flightTokens = tokenizeTextForCode(
    'PassengerFormScreen.tsx CreditCardInput airlineCarrier boardingCard ShoppingCart discardCargo'
  );
  assert.equal(flightTokens.has('car'), false);
  assert.equal(flightTokens.has('cars'), false);
  assert.equal(flightTokens.has('card'), true);
  assert.equal(flightTokens.has('carrier'), true);
  assert.equal(flightTokens.has('passenger'), true);

  const carTokens = tokenizeTextForCode('CarBookingScreen.tsx car_rental rent-a-car CarModel');
  assert.equal(carTokens.has('car'), true);
  assert.equal(carTokens.has('booking'), true);
  assert.equal(carTokens.has('rental'), true);
});

test('Strict requirement & domain verifier rejects "build a car booking system" against a flight booking repo while approving flight requirements', async () => {
  const restoreWindow = installMockWindowForVerifier();
  const originalFetch = globalThis.fetch;

  const mockFlightFiles: Record<string, string> = {
    'src/screens/SearchScreen.tsx': `
      import React, { useState } from 'react';
      export function SearchScreen() {
        const [origin, setOrigin] = useState('DEL');
        return <button onClick={() => fetch('/api/flights')}>Search Flights &amp; Booking</button>;
      }
    `,
    'src/screens/PassengerFormScreen.tsx': `
      import React, { useState } from 'react';
      export function PassengerFormScreen() {
        const [creditCard, setCreditCard] = useState('');
        const airlineCarrier = 'IndiGo';
        return <form onSubmit={() => {}}><input value={creditCard} onChange={(e) => setCreditCard(e.target.value)} />{airlineCarrier}</form>;
      }
    `,
    'src/screens/ConfirmationScreen.tsx': `
      import React from 'react';
      export function ConfirmationScreen() {
        return <div>Airport Departure Gate &amp; Boarding Ticket Booking Confirmed</div>;
      }
    `,
    'src/screens/MyTripsScreen.tsx': `
      import React from 'react';
      export function MyTripsScreen() {
        return <div>Passenger Flight Itinerary &amp; PNR</div>;
      }
    `,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === 'https://api.github.com/repos/Mohamed-529/Morfikos-flight-booking') {
      return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
    }
    if (url.includes('/git/trees/')) {
      return new Response(
        JSON.stringify({
          tree: Object.keys(mockFlightFiles).map((p) => ({ type: 'blob', path: p })),
        }),
        { status: 200 }
      );
    }
    for (const [filePath, body] of Object.entries(mockFlightFiles)) {
      if (url.endsWith(`/${filePath}`)) {
        return new Response(body, { status: 200 });
      }
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  try {
    // 1. Cross-domain mismatch: "build a car booking system" MUST FAIL on Morfikos-flight-booking
    const carAudit = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/Morfikos-flight-booking',
      requirements: ['build a car booking system'],
    });
    assert.equal(carAudit.allPassed, false);
    assert.equal(carAudit.passedCount, 0);
    assert.equal(carAudit.totalRequirements, 1);
    assert.equal(carAudit.requirements[0].passed, false);
    assert.match(carAudit.requirements[0].failureReason ?? '', /Domain Mismatch/i);
    assert.equal(carAudit.report.passedZeroTolerance, false);
    assert.equal(carAudit.report.completenessPct, 0);

    // 2. Stage 2 runStrictDeepCodeVerification MUST ALSO FAIL for car vs flight
    const carStrict = await runStrictDeepCodeVerification({
      repoUrl: 'https://github.com/Mohamed-529/Morfikos-flight-booking',
      commitSha: 'deadbeef1234',
      branch: 'main',
      contractTitle: 'Build a car booking system',
      contractDescription: 'Car rental search, vehicle booking, and checkout',
      milestoneTitle: 'Milestone 1',
      milestoneDescription: 'Car booking UI & backend',
    });
    assert.equal(carStrict.passedZeroTolerance, false);
    assert.equal(carStrict.completenessPct, 0);
    assert.ok(carStrict.findings.some((f) => f.category === 'SCOPE_MISMATCH' || f.category === 'MISSING_FEATURE'));

    // 3. Cross-domain mismatch: hotel vs flight MUST ALSO FAIL
    const hotelAudit = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/Morfikos-flight-booking',
      requirements: ['build a hotel room booking system'],
    });
    assert.equal(hotelAudit.allPassed, false);
    assert.equal(hotelAudit.passedCount, 0);

    // 4. Legitimate domain match: "build a flight booking system" MUST PASS on Morfikos-flight-booking
    const flightAudit = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/Morfikos-flight-booking',
      requirements: ['build a flight booking system'],
    });
    assert.equal(flightAudit.allPassed, true);
    assert.equal(flightAudit.passedCount, 1);
    assert.equal(flightAudit.requirements[0].passed, true);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('Nested monorepo apps match preparation + checking + skillwise accurately while rejecting genuinely absent MCQ feature', async () => {
  const restoreWindow = installMockWindowForVerifier();
  const originalFetch = globalThis.fetch;

  const mockPrepRepo: Record<string, string> = {
    'postcss.config.js': 'module.exports = { plugins: {} };',
    'prepai/frontend/src/pages/InterviewPage.jsx': `
      import React, { useState } from 'react';
      export function InterviewPage() {
        const [category, setCategory] = useState('JavaScript');
        return <div onClick={() => fetch('/api/questions')}>AI Interview Preparation ({category})</div>;
      }
    `,
    'prepai/backend/services/evaluationService.js': `
      export async function evaluateAnswer(answer, options) {
        return { score: 85, feedback: 'Good answer' };
      }
    `,
    'prepai/backend/services/questionService.js': `
      export function getQuestionsByCategory(topic) {
        return [{ category: topic, question: 'Explain closures' }];
      }
    `,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === 'https://api.github.com/repos/Mohamed-529/prepwith-mock') {
      return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
    }
    if (url.includes('/git/trees/')) {
      return new Response(
        JSON.stringify({
          tree: Object.keys(mockPrepRepo).map((p) => ({ type: 'blob', path: p })),
        }),
        { status: 200 }
      );
    }
    for (const [filePath, body] of Object.entries(mockPrepRepo)) {
      if (url.endsWith(`/${filePath}`)) {
        return new Response(body, { status: 200 });
      }
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  try {
    const withMcq = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/prepwith-mock',
      requirements: ['Build a preparation app with ai checking mcq features by skillwise'],
    });
    assert.equal(withMcq.allPassed, false);
    assert.deepEqual(withMcq.requirements[0].matchedConcepts.sort(), ['checking', 'preparation', 'skillwise']);
    assert.deepEqual(withMcq.requirements[0].missingConcepts, ['mcq']);

    const interviewPrompt = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/prepwith-mock',
      requirements: ['Build a preparation app with ai checking interview features by skillwise'],
    });
    assert.equal(interviewPrompt.allPassed, true);
    assert.equal(interviewPrompt.passedCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

import zlib from 'node:zlib';
import { extractReadableTextFromPdfBytes } from '../../utils/pdfTextExtractor.ts';

test('PDF specification extractor cleanly decodes both uncompressed and FlateDecode compressed PDFs without binary noise', async () => {
  const plainPdf = `%PDF-1.4
1 0 obj
<< /Length 96 >>
stream
BT
/F1 12 Tf
72 720 Td
(Build a preparation app with AI checking) Tj
0 -18 Td
[(Skillwise ) -150 (interview evaluation)] TJ
ET
endstream
endobj
%%EOF`;

  const plainRes = await extractReadableTextFromPdfBytes(Buffer.from(plainPdf, 'latin1'));
  assert.equal(plainRes.fileType, 'PDF');
  assert.match(plainRes.text, /Build a preparation app with AI checking/i);
  assert.match(plainRes.text, /Skillwise interview evaluation/i);
  assert.ok(!plainRes.text.includes('%PDF-1.4'));
  assert.ok(!plainRes.text.includes('endstream'));

  const innerContent = `BT\n/F1 12 Tf\n72 720 Td\n(Car booking system with driver tracking) Tj\nET`;
  const deflated = zlib.deflateSync(Buffer.from(innerContent, 'latin1'));
  const flatePdfBuffer = Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length ${deflated.length} >>\nstream\n`, 'latin1'),
    deflated,
    Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1'),
  ]);

  const flateRes = await extractReadableTextFromPdfBytes(new Uint8Array(flatePdfBuffer));
  assert.equal(flateRes.fileType, 'PDF');
  assert.match(flateRes.text, /Car booking system with driver tracking/i);
  assert.ok(flateRes.extractedWordCount >= 6);
});

test('Tri-Agent audits Specification Text Box / uploaded PDF words accurately even when Feature 1-3 inputs are blank', async () => {
  const restoreWindow = installMockWindowForVerifier();
  const originalFetch = globalThis.fetch;

  const mockFlightFiles: Record<string, string> = {
    'src/screens/SearchScreen.tsx': `
      import React, { useState } from 'react';
      export function SearchScreen() {
        const [query, setQuery] = useState('');
        return <button onClick={() => fetch('/api/flights')}>Search Flights &amp; Booking</button>;
      }
    `,
    'src/screens/PassengerFormScreen.tsx': `
      import React from 'react';
      export function PassengerFormScreen() {
        return <form onSubmit={() => {}}>Passenger Boarding Confirmation</form>;
      }
    `,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === 'https://api.github.com/repos/Mohamed-529/spec-flight-repo') {
      return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
    }
    if (url.includes('/git/trees/')) {
      return new Response(
        JSON.stringify({
          tree: Object.keys(mockFlightFiles).map((p) => ({ type: 'blob', path: p })),
        }),
        { status: 200 }
      );
    }
    for (const [filePath, body] of Object.entries(mockFlightFiles)) {
      if (url.endsWith(`/${filePath}`)) {
        return new Response(body, { status: 200 });
      }
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  try {
    // 1. Text box / PDF only with mismatched words -> MUST FAIL
    const mismatchedSpecOnly = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/spec-flight-repo',
      requirements: [],
      specText: 'Build a car booking system.\nInclude driver license plate tracking.',
    });
    assert.equal(mismatchedSpecOnly.allPassed, false);
    assert.equal(mismatchedSpecOnly.passedCount, 0);
    assert.equal(mismatchedSpecOnly.totalRequirements, 2);

    // 2. Text box / PDF only with matching words -> MUST PASS
    const matchingSpecOnly = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/spec-flight-repo',
      requirements: [],
      specText: 'Search flights and passenger boarding confirmation',
    });
    assert.equal(matchingSpecOnly.allPassed, true);
    assert.equal(matchingSpecOnly.passedCount, 1);

    // 3. Feature 1 matches + uploaded PDF spec contains missing feature -> MUST FAIL on spec check
    const extraPdfMismatch = await runJuryRequirementAudit({
      repoUrl: 'https://github.com/Mohamed-529/spec-flight-repo',
      requirements: ['Flight search & booking'],
      specText: 'Also requires real-time WebRTC video conferencing.',
    });
    assert.equal(extraPdfMismatch.allPassed, false);
    assert.ok(extraPdfMismatch.requirements.some((r) => !r.passed && r.missingConcepts.includes('webrtc')));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

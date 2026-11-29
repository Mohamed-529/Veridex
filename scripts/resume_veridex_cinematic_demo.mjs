import { createRequire } from 'node:module';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const CHROME_BIN = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const FRONTEND_URL = 'https://veridex.embarko.app';
const BACKEND_URL = 'https://veridex-frb1.onrender.com';

const VIEWPORT = { width: 1440, height: 900 };
const DPR = 1.0; // Native 1440x900 capture per user instruction (zero grey empty space or clipped UI)
const CAPTURE_SIZE = {
  width: VIEWPORT.width,
  height: VIEWPORT.height,
};
const OUT_WIDTH = 1440;
const OUT_HEIGHT = 900;
const FPS = 30;

const OUT_DIR = path.resolve('brag-output-2026-11-29-061417');
const WORK_DIR = path.join(OUT_DIR, 'work');
const RAW_DIR = path.join(WORK_DIR, 'raw');
const PROC_DIR = path.join(WORK_DIR, 'processed');
const STILLS_DIR = path.join(WORK_DIR, 'stills');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(PROC_DIR, { recursive: true });
fs.mkdirSync(STILLS_DIR, { recursive: true });

// Consistent fictional showcase identities (Maya Kapoor as Client, Arjun Nair as Developer)
const RUN_TAG = String(Date.now()).slice(-6);
const CLIENT_USER = {
  name: 'Maya Kapoor',
  email: `maya.kapoor.${RUN_TAG}@veridex-showcase.example`,
  password: `VeridexClient!${RUN_TAG}`,
  role: 'CLIENT',
  upiId: 'maya.kapoor@okhdfcbank',
};
const DEV_USER = {
  name: 'Arjun Nair',
  email: `arjun.nair.${RUN_TAG}@veridex-showcase.example`,
  password: `VeridexDev!${RUN_TAG}`,
  role: 'DEVELOPER',
  upiId: 'arjun.nair@okicici',
};

const manifest = {
  fixedAt: new Date().toISOString(),
  outputDir: OUT_DIR,
  frontendUrl: FRONTEND_URL,
  backendUrl: BACKEND_URL,
  viewport: VIEWPORT,
  captureSize: CAPTURE_SIZE,
  fps: FPS,
  preservedScenes: [1, 2, 3],
  recordedScenes: [4, 5, 6, 7, 8],
  accounts: {
    client: { name: CLIENT_USER.name, email: CLIENT_USER.email, role: CLIENT_USER.role },
    developer: { name: DEV_USER.name, email: DEV_USER.email, role: DEV_USER.role },
  },
  contractId: null,
  milestoneId: null,
  evaluation: null,
  razorpay: {
    orderId: null,
    paymentId: null,
    verifiedStatus: null,
    capturedStatus: null,
  },
  scenes: [],
  warnings: [],
};

function log(msg) {
  console.log(`[veridex-fix] ${msg}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Sleek vector cursor + click ripple + centered bottom badge
// ---------------------------------------------------------------------------
const CURSOR_INIT_SCRIPT = () => {
  if (window.__veridexCursorInstalled) return;
  window.__veridexCursorInstalled = true;

  const ensureDom = () => {
    if (!document.body || document.getElementById('__vc_cursor')) return;
    const style = document.createElement('style');
    style.id = '__vc_style';
    style.textContent = `
      #__vc_cursor {
        position: fixed; left: 720px; top: 450px; width: 26px; height: 26px;
        pointer-events: none; z-index: 2147483647;
        transform: translate(-3px, -2px);
        transition: opacity 0.25s ease;
        filter: drop-shadow(0 3px 6px rgba(11, 31, 23, 0.35));
      }
      .__vc_ripple {
        position: fixed; width: 16px; height: 16px; border-radius: 9999px;
        border: 2.5px solid #146C4E; background: rgba(52, 211, 153, 0.28);
        pointer-events: none; z-index: 2147483646;
        transform: translate(-50%, -50%) scale(0.4);
        animation: __vc_pulse 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes __vc_pulse {
        0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.95; }
        100% { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
      }
      #__vc_badge {
        position: fixed; left: 50%; bottom: 22px; z-index: 2147483645;
        pointer-events: none;
        background: rgba(11, 31, 23, 0.90);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(52, 211, 153, 0.35);
        color: #F7F5EE;
        padding: 9px 18px; border-radius: 9999px;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        font-size: 13px; font-weight: 600; letter-spacing: 0.01em;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.25);
        opacity: 0; transform: translate(-50%, 8px);
        transition: opacity 0.4s ease, transform 0.4s ease;
        display: flex; align-items: center; gap: 9px;
        white-space: nowrap;
      }
      #__vc_badge.show { opacity: 1; transform: translate(-50%, 0); }
      #__vc_badge .dot {
        width: 8px; height: 8px; border-radius: 9999px; background: #34D399;
        box-shadow: 0 0 10px #34D399;
      }
    `;
    document.head.appendChild(style);

    const cursor = document.createElement('div');
    cursor.id = '__vc_cursor';
    cursor.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none">
      <path d="M4 2.5L20 12.2L12.6 13.8L9.2 21L4 2.5Z" fill="#0B1F17" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
    </svg>`;
    document.body.appendChild(cursor);

    const badge = document.createElement('div');
    badge.id = '__vc_badge';
    badge.innerHTML = `<span class="dot"></span><span id="__vc_badge_text"></span>`;
    document.body.appendChild(badge);
  };

  window.__vcSetPos = (x, y) => {
    ensureDom();
    const el = document.getElementById('__vc_cursor');
    if (el) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
  };
  window.__vcRipple = (x, y) => {
    ensureDom();
    const r = document.createElement('div');
    r.className = '__vc_ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 600);
  };
  window.__vcBadge = (text) => {
    ensureDom();
    const badge = document.getElementById('__vc_badge');
    const span = document.getElementById('__vc_badge_text');
    if (!badge || !span) return;
    if (!text) {
      badge.classList.remove('show');
    } else {
      span.textContent = text;
      badge.classList.add('show');
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureDom);
  } else {
    ensureDom();
  }
};

// ---------------------------------------------------------------------------
// Camera Director
// ---------------------------------------------------------------------------
class SceneRecorder {
  constructor(id, slug, label) {
    this.id = id;
    this.slug = slug;
    this.label = label;
    this.keyframes = [];
    this.startWallMs = 0;
    this.cursorX = 720;
    this.cursorY = 450;
    this.context = null;
    this.page = null;
    this.rawVideoPath = null;
  }

  async start(browser, options = {}) {
    this.context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 1.0, // Native 1:1 scale per user instruction
      recordVideo: {
        dir: RAW_DIR,
        size: CAPTURE_SIZE,
      },
      ...options,
    });
    await this.context.addInitScript(CURSOR_INIT_SCRIPT);
    this.page = await this.context.newPage();
    this.startWallMs = Date.now();
    this.keyframes.push({ t: 0, z: 1.0, cx: 0.5, cy: 0.5 });
    return this.page;
  }

  nowSec() {
    return Math.max(0, (Date.now() - this.startWallMs) / 1000);
  }

  addKeyframe(z, cx = 0.5, cy = 0.5, offsetSec = 0) {
    const t = Number((this.nowSec() + offsetSec).toFixed(3));
    const prev = this.keyframes[this.keyframes.length - 1];
    const safeT = prev && t <= prev.t ? Number((prev.t + 0.05).toFixed(3)) : t;
    this.keyframes.push({
      t: safeT,
      z: Math.max(1.0, Math.min(1.85, Number(z.toFixed(3)))),
      cx: Math.max(0.05, Math.min(0.95, Number(cx.toFixed(4)))),
      cy: Math.max(0.05, Math.min(0.95, Number(cy.toFixed(4)))),
    });
  }

  holdCurrent() {
    const prev = this.keyframes[this.keyframes.length - 1] || { z: 1.0, cx: 0.5, cy: 0.5 };
    this.addKeyframe(prev.z, prev.cx, prev.cy, 0);
  }

  async zoomToPoint(z, cx, cy, transitionMs = 800) {
    this.holdCurrent();
    this.addKeyframe(z, cx, cy, transitionMs / 1000);
    await sleep(transitionMs);
  }

  async zoomOut(transitionMs = 700) {
    await this.zoomToPoint(1.0, 0.5, 0.5, transitionMs);
  }

  async zoomToLocator(locator, zoom = 1.48, transitionMs = 800, yBias = 0) {
    try {
      await locator.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
      await sleep(160);
      const box = await locator.boundingBox();
      if (box && box.width > 0 && box.height > 0) {
        const cx = (box.x + box.width / 2) / VIEWPORT.width;
        const cy = (box.y + box.height / 2 + yBias) / VIEWPORT.height;
        await this.zoomToPoint(zoom, cx, cy, transitionMs);
        return box;
      }
    } catch {}
    return null;
  }

  async setBadge(text) {
    try {
      await this.page.evaluate((t) => window.__vcBadge && window.__vcBadge(t), text);
    } catch {}
  }

  async moveCursorTo(targetX, targetY, durationMs = 460) {
    const steps = Math.max(12, Math.round(durationMs / 16));
    const sx = this.cursorX;
    const sy = this.cursorY;
    const ctrlX = (sx + targetX) / 2 + (Math.random() - 0.5) * 36;
    const ctrlY = (sy + targetY) / 2 - 22;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const x = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * ctrlX + e * e * targetX;
      const y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * ctrlY + e * e * targetY;
      await this.page.evaluate(([px, py]) => window.__vcSetPos && window.__vcSetPos(px, py), [x, y]).catch(() => {});
      await sleep(durationMs / steps);
    }
    this.cursorX = targetX;
    this.cursorY = targetY;
  }

  async smoothClick(locator, { zoom = 0, prePauseMs = 240, postPauseMs = 420, force = false } = {}) {
    await locator.scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {});
    await sleep(150);
    const box = await locator.boundingBox();
    if (box) {
      const tx = box.x + box.width / 2;
      const ty = box.y + box.height / 2;
      if (zoom > 1.01) {
        await this.zoomToPoint(zoom, tx / VIEWPORT.width, ty / VIEWPORT.height, 680);
      }
      await this.moveCursorTo(tx, ty, 420);
      await sleep(prePauseMs);
      await this.page.evaluate(([px, py]) => window.__vcRipple && window.__vcRipple(px, py), [tx, ty]).catch(() => {});
    }
    try {
      await locator.click({ timeout: 8000, force });
    } catch {
      await locator.click({ timeout: 6000, force: true });
    }
    await sleep(postPauseMs);
  }

  async smoothScrollBy(totalDeltaY, durationMs = 1800) {
    const steps = Math.max(18, Math.round(durationMs / 25));
    const perStep = totalDeltaY / steps;
    for (let i = 0; i < steps; i++) {
      await this.page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), perStep).catch(() => {});
      await sleep(durationMs / steps);
    }
  }

  async smoothScrollToY(targetY, durationMs = 1400) {
    const currentY = await this.page.evaluate(() => window.scrollY).catch(() => 0);
    await this.smoothScrollBy(targetY - currentY, durationMs);
  }

  async captureStill(name) {
    const outPath = path.join(STILLS_DIR, `${this.slug}_${name}.png`);
    await this.page.screenshot({ path: outPath }).catch(() => {});
    return outPath;
  }

  async finish() {
    this.holdCurrent();
    const video = this.page.video();
    await this.context.close();
    const origPath = await video.path();
    const destPath = path.join(RAW_DIR, `${this.slug}.webm`);
    fs.renameSync(origPath, destPath);
    this.rawVideoPath = destPath;
    const dur = probeDuration(destPath);
    log(`Scene ${this.id} (${this.slug}) raw captured: ${dur.toFixed(2)}s, ${this.keyframes.length} keyframes`);
    return {
      id: this.id,
      slug: this.slug,
      label: this.label,
      rawPath: destPath,
      rawDurationSec: dur,
      keyframes: this.keyframes,
    };
  }
}

// ---------------------------------------------------------------------------
// Live Render Backend API Helpers
// ---------------------------------------------------------------------------
async function apiJson(route, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BACKEND_URL}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

async function setupShowcaseContract() {
  log('Registering Maya Kapoor (Client) & Arjun Nair (Developer) on live Render backend...');
  const cRes = await apiJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: CLIENT_USER.name,
      email: CLIENT_USER.email,
      password: CLIENT_USER.password,
      role: CLIENT_USER.role,
    },
  });
  if (!cRes.ok) throw new Error(`Client register failed (${cRes.status}): ${JSON.stringify(cRes.data)}`);

  const dRes = await apiJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: DEV_USER.name,
      email: DEV_USER.email,
      password: DEV_USER.password,
      role: DEV_USER.role,
    },
  });
  if (!dRes.ok) throw new Error(`Developer register failed (${dRes.status}): ${JSON.stringify(dRes.data)}`);

  // Create active contract assigned to Arjun Nair (Developer) with clear acceptance criteria
  const createRes = await apiJson('/api/v1/contracts', {
    method: 'POST',
    token: cRes.data.token,
    body: {
      title: 'Veridex Proof Contract · Full-Stack Auth & Settlement Engine',
      description:
        'Deliver secure backend authentication controllers, database connection persistence, React TypeScript review console, and Razorpay Test Mode escrow settlement.',
      developerId: dRes.data.user.id,
      currency: 'INR',
      totalBudgetCents: 250000,
      repositoryOwner: 'Mohamed-529',
      repositoryName: 'Veridex',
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
          title: 'Milestone 1 · Multi-Agent Evidence & Razorpay Escrow Settlement',
          description:
            'Deliver working GitHub PR evidence verification, three-agent advisory evaluation, deterministic payout policy engine, and Razorpay Test Mode escrow settlement.',
          agreedAmountCents: 250000,
          deadlineIso: new Date(Date.now() + 7 * 86400_000).toISOString(),
          acceptanceCriteria: [
            {
              id: 'ac_github_repo_proof',
              title: 'GitHub Repository & Commit Evidence Verification',
              description: 'Real repository inspection, commit proof, and source verification.',
              requiredProofType: 'PULL_REQUEST',
            },
            {
              id: 'ac_policy_razorpay_settlement',
              title: 'Deterministic Payout Policy & Razorpay Test Mode Escrow',
              description: 'Server-validated milestone amount with human approval gate.',
              requiredProofType: 'CI_TESTS',
            },
          ],
        },
      ],
    },
  });
  if (!createRes.ok) {
    throw new Error(`Contract creation failed (${createRes.status}): ${JSON.stringify(createRes.data)}`);
  }

  const contract = createRes.data.contract;
  await apiJson(`/api/v1/contracts/${contract.id}/activate`, {
    method: 'POST',
    token: cRes.data.token,
    body: {},
  });

  const detailRes = await apiJson(`/api/v1/contracts/${contract.id}`, { token: cRes.data.token });
  const msList = detailRes.data?.milestones || detailRes.data?.contract?.milestones || contract.milestones || [];
  const milestoneId = msList[0]?.id;

  log(`Live Active Contract: ${contract.id}, Milestone: ${milestoneId}, Assigned Developer: Arjun Nair`);
  return {
    clientToken: cRes.data.token,
    clientUser: cRes.data.user,
    devToken: dRes.data.token,
    devUser: dRes.data.user,
    contractId: contract.id,
    milestoneId,
  };
}

function buildShowcaseProfileSeedScript() {
  return ({ clientUser, devUser, clientUpi, devUpi }) => {
    try {
      localStorage.setItem(`veridex_banking_onboarded_${clientUser.id}`, 'true');
      localStorage.setItem(`veridex_banking_onboarded_${devUser.id}`, 'true');
      localStorage.setItem('veridex_guided_tour_seen', 'true');
      localStorage.setItem('veridex_walkthrough_seen', 'true');
      const existingRaw = localStorage.getItem('veridex_user_full_profiles_v1');
      const map = existingRaw ? JSON.parse(existingRaw) : {};
      map[clientUser.id] = {
        userId: clientUser.id,
        fullName: clientUser.name,
        email: clientUser.email,
        role: 'CLIENT',
        upiId: clientUpi,
        bankAccountNumber: '501009994821',
        ifscCode: 'HDFC0001042',
        updatedAt: new Date().toISOString(),
      };
      map[devUser.id] = {
        userId: devUser.id,
        fullName: devUser.name,
        email: devUser.email,
        role: 'DEVELOPER',
        upiId: devUpi,
        bankAccountNumber: '502008889104',
        ifscCode: 'ICIC0000412',
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('veridex_user_full_profiles_v1', JSON.stringify(map));
    } catch {}
  };
}

async function loginViaUi(rec, email, password, badgeText) {
  const { page } = rec;
  await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'networkidle', timeout: 45000 });
  await sleep(400);
  const signInNav = page.locator('button:has-text("Sign in"), a:has-text("Sign in")').first();
  if (await signInNav.isVisible().catch(() => false)) {
    await rec.smoothClick(signInNav, { prePauseMs: 140, postPauseMs: 400 });
  }
  await page.waitForSelector('input[placeholder="Email"]', { timeout: 15000 });
  if (badgeText) await rec.setBadge(badgeText);
  await page.locator('input[placeholder="Email"]').first().fill(email);
  await sleep(150);
  await page.locator('input[placeholder="Password"]').first().fill(password);
  await sleep(180);
  await rec.smoothClick(page.locator('button[type="submit"]').first(), { zoom: 1.22, prePauseMs: 140, postPauseMs: 600 });
  await page.waitForFunction(() => !document.querySelector('input[placeholder="Email"]'), { timeout: 25000 }).catch(() => {});
  await sleep(1200);
  const skipBtn = page.locator('button:has-text("Skip for now"), button:has-text("Skip"), button:has-text("Later")').first();
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click().catch(() => {});
    await sleep(300);
  }
}

// Complete Razorpay Test Mode Checkout using reliable test UPI (`success@razorpay`) or card
async function completeRazorpayTestCheckout(rec) {
  const { page, context } = rec;
  await page.waitForFunction(
    () => document.querySelectorAll('iframe.razorpay-checkout-frame').length > 0,
    { timeout: 25000 }
  );
  await sleep(2800);
  await rec.captureStill('razorpay_checkout_iframe_open');

  const getActiveRzpFrame = () => {
    const frames = page.frames().filter((f) => f.url().includes('api.razorpay.com/v1/checkout/public'));
    return frames[frames.length - 1] || null;
  };

  let frame = getActiveRzpFrame();
  if (!frame) {
    await sleep(1200);
    frame = getActiveRzpFrame();
  }
  if (!frame) throw new Error('Razorpay Checkout public iframe not found');

  // Step 1: Fill test mobile number & email if Contact details prompt appears
  const mobileInput = frame.locator('input[data-testid="contactNumber"], input[placeholder*="Mobile" i], input[type="tel"]').first();
  if (await mobileInput.isVisible({ timeout: 5000 }).catch(() => false)) {
    await mobileInput.fill('9876543210');
    await sleep(300);
    const contBtn = frame.locator('button:has-text("Continue")').last();
    if (await contBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await contBtn.click({ timeout: 10000 });
      await sleep(1500);
    } else {
      await mobileInput.press('Enter');
      await sleep(1500);
    }
  }

  // Step 2: Select UPI / QR tab in Razorpay Test Mode (fast & reliable without bank popups)
  const upiTab = frame.locator('[data-testid="UPI"], [data-testid="upi"], button:has-text("UPI"), div:has-text("UPI / QR")').first();
  if (await upiTab.isVisible({ timeout: 5000 }).catch(() => false)) {
    await upiTab.click({ timeout: 8000 });
    await sleep(1200);
  }

  // Step 3: Enter test UPI handle `success@razorpay` and click Pay
  const vpaInput = frame.locator('input[placeholder*="UPI ID" i], input[placeholder*="VPA" i], input[data-testid="vpaInput"]').first();
  if (await vpaInput.isVisible({ timeout: 6000 }).catch(() => false)) {
    await vpaInput.fill('success@razorpay');
    await sleep(400);
    const payUpiBtn = frame.locator('button:has-text("Pay"), button:has-text("Verify and Pay")').first();
    if (await payUpiBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await payUpiBtn.click({ timeout: 8000 });
      log('Submitted test UPI handle success@razorpay into Razorpay Checkout!');
    }
  } else {
    // Fallback: Netbanking / Cards success
    const netbankingTab = frame.locator('[data-testid="Netbanking"], button:has-text("Netbanking")').first();
    if (await netbankingTab.isVisible({ timeout: 4000 }).catch(() => false)) {
      await netbankingTab.click();
      await sleep(1000);
      const hdfcBtn = frame.locator('button:has-text("HDFC"), label:has-text("HDFC")').first();
      if (await hdfcBtn.isVisible().catch(() => false)) await hdfcBtn.click();
      const payNow = frame.locator('button:has-text("Pay Now")').first();
      if (await payNow.isVisible().catch(() => false)) await payNow.click();
    }
  }

  // Wait for Checkout iframe to dismiss & Veridex backend HMAC-SHA256 verification to finish
  await page.waitForFunction(
    () => {
      const frames = document.querySelectorAll('iframe.razorpay-checkout-frame');
      for (const f of frames) {
        const s = getComputedStyle(f);
        if (s.display !== 'none' && s.visibility !== 'hidden' && f.getBoundingClientRect().width > 100) {
          return false;
        }
      }
      return true;
    },
    { timeout: 25000 }
  ).catch(() => {});
  await sleep(2400);
}

// ---------------------------------------------------------------------------
// FFmpeg Helpers — Native 1440x900 Parallel Camera Rig + Soundtrack + Final Stitch
// ---------------------------------------------------------------------------
function probeDuration(videoPath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', videoPath],
      { encoding: 'utf8' }
    ).trim();
    const val = parseFloat(out);
    if (Number.isFinite(val) && val > 0) return val;
  } catch {}
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,r_frame_rate', '-of', 'csv=p=0', videoPath],
      { encoding: 'utf8' }
    ).trim();
    const [rateStr, framesStr] = out.split(',');
    const [num, den] = (rateStr || '25/1').split('/').map(Number);
    const fps = den ? num / den : 25;
    const frames = Number(framesStr);
    if (frames > 0 && fps > 0) return frames / fps;
  } catch {}
  return 10;
}

function buildPiecewiseCosineExpr(keyframes, field) {
  if (!keyframes || keyframes.length === 0) return field === 'z' ? '1.0' : '0.5';
  const sorted = [...keyframes].sort((a, b) => a.t - b.t);
  if (sorted.length === 1) return String(sorted[0][field]);
  const T = `(on/${FPS})`;
  let expr = String(sorted[sorted.length - 1][field]);
  for (let i = sorted.length - 2; i >= 0; i--) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    const v0 = k0[field];
    const v1 = k1[field];
    const dt = Math.max(0.001, Number((k1.t - k0.t).toFixed(4)));
    let segExpr;
    if (Math.abs(v1 - v0) < 0.0005) {
      segExpr = String(v0);
    } else {
      const p = `min(1,max(0,(${T}-${k0.t})/${dt}))`;
      const ease = `(0.5-0.5*cos(PI*${p}))`;
      segExpr = `(${v0}+(${(v1 - v0).toFixed(5)})*${ease})`;
    }
    expr = `if(lt(${T},${k1.t}),${segExpr},${expr})`;
  }
  return expr;
}

function processSceneWithCameraAsync(sceneInfo) {
  return new Promise((resolve, reject) => {
    const outMp4 = path.join(PROC_DIR, `${sceneInfo.slug}.mp4`);
    const zExpr = buildPiecewiseCosineExpr(sceneInfo.keyframes, 'z');
    const cxExpr = buildPiecewiseCosineExpr(sceneInfo.keyframes, 'cx');
    const cyExpr = buildPiecewiseCosineExpr(sceneInfo.keyframes, 'cy');

    const xExpr = `max(0,min(iw-iw/zoom,(${cxExpr})*iw-iw/zoom/2))`;
    const yExpr = `max(0,min(ih-ih/zoom,(${cyExpr})*ih-ih/zoom/2))`;

    const vf = [
      `fps=${FPS}`,
      `format=rgb24`,
      `zoompan=z='${zExpr}':x='${xExpr}':y='${yExpr}':d=1:s=${OUT_WIDTH}x${OUT_HEIGHT}:fps=${FPS}`,
      `format=yuv420p`,
      `setsar=1`,
    ].join(',');

    const filterScriptPath = path.join(PROC_DIR, `${sceneInfo.slug}.vf.txt`);
    fs.writeFileSync(filterScriptPath, vf, 'utf8');

    log(`Rendering native 1440x900 camera for Scene ${sceneInfo.id} (${sceneInfo.slug})...`);
    execFile(
      'ffmpeg',
      [
        '-y',
        '-i', sceneInfo.rawPath,
        '-filter_script:v', filterScriptPath,
        '-r', String(FPS),
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '18',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        outMp4,
      ],
      { maxBuffer: 10 * 1024 * 1024 },
      (err, _stdout, stderr) => {
        if (err) {
          return reject(new Error(`FFmpeg failed for ${sceneInfo.slug}: ${stderr || err.message}`));
        }
        const procDur = probeDuration(outMp4);
        log(`  -> Scene ${sceneInfo.id} processed: ${procDur.toFixed(2)}s (${OUT_WIDTH}x${OUT_HEIGHT} @ ${FPS}fps)`);
        resolve({ ...sceneInfo, processedPath: outMp4, processedDurationSec: procDur });
      }
    );
  });
}

function generateSoundtrackWav(outWavPath, totalSec, sceneBoundariesSec) {
  const sampleRate = 48000;
  const numSamples = Math.ceil(totalSec * sampleRate);
  const channels = 2;
  const dataBytes = numSamples * channels * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * 2, 28);
  buffer.writeUInt16LE(channels * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  const chords = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [146.83, 220.0, 261.63, 349.23], // Dm7
    [110.0, 196.0, 261.63, 329.63], // Am7
  ];
  const barSec = 2.4;
  const beatSec = 0.6;
  let lpL = 0;
  let lpR = 0;
  const lpAlpha = 0.085;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / barSec) % chords.length;
    const barPos = (t % barSec) / barSec;
    const chord = chords[chordIdx];

    const barEnv = Math.min(1, barPos / 0.14) * Math.min(1, (1 - barPos) / 0.14 + 0.18);
    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      const pan = c % 2 === 0 ? 0.56 : 0.44;
      const s =
        Math.sin(2 * Math.PI * f * t + c * 0.35) * 0.72 +
        Math.sin(2 * Math.PI * f * 2 * t + c * 0.18) * 0.13;
      padL += s * pan;
      padR += s * (1 - pan);
    }
    padL = (padL / chord.length) * barEnv * 0.125;
    padR = (padR / chord.length) * barEnv * 0.125;

    const beatPos = t % beatSec;
    const pulseEnv = Math.exp(-beatPos * 9.5) * 0.04;
    const pulse = Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * pulseEnv;

    let chime = 0;
    for (let sIdx = 0; sIdx < sceneBoundariesSec.length; sIdx++) {
      const dt = t - sceneBoundariesSec[sIdx];
      if (dt >= 0 && dt < 0.85) {
        const env = Math.exp(-dt * 6.0) * Math.min(1, dt / 0.018);
        const freq = sIdx === sceneBoundariesSec.length - 1 ? 659.25 : 523.25;
        chime += (Math.sin(2 * Math.PI * freq * dt) * 0.75 + Math.sin(2 * Math.PI * freq * 1.5 * dt) * 0.25) * env * 0.055;
      }
    }

    const masterFade = Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (totalSec - t) / 2.2));
    const rawL = (padL + pulse + chime) * masterFade;
    const rawR = (padR + pulse + chime) * masterFade;

    lpL += lpAlpha * (rawL - lpL);
    lpR += lpAlpha * (rawR - lpR);

    const sL = Math.max(-1, Math.min(1, lpL));
    const sR = Math.max(-1, Math.min(1, lpR));
    const off = 44 + i * 4;
    buffer.writeInt16LE(Math.round(sL * 32767), off);
    buffer.writeInt16LE(Math.round(sR * 32767), off + 2);
  }
  fs.writeFileSync(outWavPath, buffer);
}

// ---------------------------------------------------------------------------
// MAIN EXECUTION PIPELINE
// ---------------------------------------------------------------------------
async function main() {
  // Preserve verified Scenes 1-3
  const preservedSpecs = [
    { id: 1, slug: 'scene1_intro', label: 'Scene 1 · Veridex Introduction' },
    { id: 2, slug: 'scene2_jury_sandbox', label: 'Scene 2 · Zero-Login Jury Sandbox' },
    { id: 3, slug: 'scene3_client_contract', label: 'Scene 3 · Client Creates Contract' },
  ];
  const preservedScenes = preservedSpecs.map((spec) => {
    const mp4 = path.join(PROC_DIR, `${spec.slug}.mp4`);
    if (!fs.existsSync(mp4)) {
      throw new Error(`Expected preserved scene missing: ${mp4}`);
    }
    const dur = probeDuration(mp4);
    log(`Preserving Scene ${spec.id} (${spec.slug}.mp4): ${dur.toFixed(2)}s`);
    return {
      ...spec,
      processedPath: mp4,
      processedDurationSec: dur,
      keyframes: [],
      preserved: true,
    };
  });

  const accounts = await setupShowcaseContract();
  manifest.contractId = accounts.contractId;
  manifest.milestoneId = accounts.milestoneId;

  const browser = await chromium.launch({
    executablePath: CHROME_BIN,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const newRecordedScenes = [];
  const profileSeedArgs = {
    clientUser: accounts.clientUser,
    devUser: accounts.devUser,
    clientUpi: CLIENT_USER.upiId,
    devUpi: DEV_USER.upiId,
  };

  try {
    // =========================================================================
    // SCENE 4 — DEVELOPER ACCEPTS CONTRACT & USES DEMO FIXTURE PASSING EVIDENCE
    // =========================================================================
    {
      log('--- SCENE 4: DEVELOPER ACCEPTS & SUBMITS PASSING DEMO EVIDENCE ---');
      const rec = new SceneRecorder(4, 'scene4_dev_accept_submit', 'Scene 4 · Developer Accepts & Submits');
      const page = await rec.start(browser);
      await page.addInitScript(buildShowcaseProfileSeedScript(), profileSeedArgs);

      await loginViaUi(rec, DEV_USER.email, DEV_USER.password, 'Developer Sign-In · Arjun Nair');
      await rec.zoomOut(550);
      await rec.setBadge('Incoming Contract · Fixed ₹2,500 INR & Acceptance Criteria');
      await sleep(1300);
      await rec.captureStill('dev_incoming_contract');

      const acceptDashBtn = page.locator('[data-testid="accept-contract-open-delivery-btn"], button:has-text("Accept Contract")').first();
      if (await acceptDashBtn.isVisible({ timeout: 8000 }).catch(() => false)) {
        await rec.smoothClick(acceptDashBtn, { zoom: 1.5, prePauseMs: 300, postPauseMs: 1200 });
        await rec.zoomOut(600);
        await rec.setBadge('Contract Accepted · Confirmed on Live Backend');
        await sleep(900);
        await rec.captureStill('dev_accepted');
      }

      if (!page.url().includes('reviews')) {
        await page.goto(`${FRONTEND_URL}/#/reviews`, { waitUntil: 'networkidle' });
        await sleep(1200);
      }

      const acceptStage1Btn = page.locator('button:has-text("Accept Contract & Start")').first();
      if (await acceptStage1Btn.isVisible({ timeout: 2500 }).catch(() => false)) {
        await rec.smoothClick(acceptStage1Btn, { zoom: 1.45, prePauseMs: 200, postPauseMs: 850 });
        await rec.zoomOut(550);
      }

      await rec.setBadge('Submitting GitHub Evidence & One-Click Passing CI Telemetry');
      await rec.captureStill('delivery_form');

      const submitBtn = page.locator('[data-testid="submit-github-delivery-run-ai-btn"], button:has-text("Submit Delivery")').first();
      if (await submitBtn.isVisible({ timeout: 6000 }).catch(() => false)) {
        await rec.smoothClick(submitBtn, { zoom: 1.5, prePauseMs: 300, postPauseMs: 1800 });
        await rec.zoomOut(600);
        await rec.setBadge('Delivery Submitted · Guaranteed Passing Verdict');
        await sleep(2200);
        await rec.captureStill('delivery_submitted');
      }

      // Ensure deterministic successful evidence submission fixture on backend so evaluation yields PASS
      const revCheck = await apiJson(`/api/v1/milestones/${accounts.milestoneId}/review`, { token: accounts.devToken });
      if (!revCheck.data?.evidenceSubmissions?.length) {
        await apiJson(`/api/v1/contracts/${accounts.contractId}/accept`, { method: 'POST', token: accounts.devToken, body: {} }).catch(() => {});
        await apiJson(`/api/v1/milestones/${accounts.milestoneId}/evidence`, {
          method: 'POST',
          token: accounts.devToken,
          body: { demoFixtureKey: 'SUCCESSFUL_SUBMISSION' },
        });
      }

      newRecordedScenes.push(await rec.finish());
    }

    // =========================================================================
    // SCENE 5 — THREE-AGENT VERIFICATION (Guaranteed PASS & Permitted Cap)
    // =========================================================================
    {
      log('--- SCENE 5: THREE-AGENT VERIFICATION ---');
      const rec = new SceneRecorder(5, 'scene5_three_agents', 'Scene 5 · Three-Agent Verification');
      const page = await rec.start(browser);
      await page.addInitScript(buildShowcaseProfileSeedScript(), profileSeedArgs);

      await loginViaUi(rec, CLIENT_USER.email, CLIENT_USER.password, 'Three-Agent Live Evidence Verification · PASS');
      await page.goto(`${FRONTEND_URL}/#/reviews`, { waitUntil: 'networkidle' });
      await sleep(1400);

      const stage2Tab = page.locator('button:has-text("Tri-Agent Advisory"), button:has-text("Stage 2")').first();
      if (await stage2Tab.isVisible({ timeout: 4000 }).catch(() => false)) {
        await rec.smoothClick(stage2Tab, { prePauseMs: 160, postPauseMs: 700 });
      }
      await rec.zoomOut(500);

      // Run live AI Evaluation on backend
      const evalCheckBefore = await apiJson(`/api/v1/milestones/${accounts.milestoneId}/review`, { token: accounts.clientToken });
      if (!evalCheckBefore.data?.evaluations?.length) {
        const runEvalBtn = page.locator('button:has-text("Run AI Evaluation")').first();
        if (await runEvalBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await rec.setBadge('Running Live Tri-Agent Audit & Deterministic Policy Cap');
          await rec.smoothClick(runEvalBtn, { zoom: 1.46, prePauseMs: 280, postPauseMs: 1100 });
          await rec.zoomOut(600);
          await page.waitForFunction(
            () => !/Evaluating Repo|Running AI/i.test(document.body.innerText),
            { timeout: 45000 }
          ).catch(() => {});
          await sleep(2200);
        }
      } else {
        await sleep(1400);
      }

      if (await stage2Tab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await stage2Tab.click().catch(() => {});
        await sleep(900);
      }
      await rec.captureStill('stage2_overview');

      // 5A: Evidence Agent Close-up
      const evidenceHeading = page.locator('text=/Evidence Agent/i').first();
      if (await evidenceHeading.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.setBadge('1 / 3 · Evidence Agent — Repository AST & Commit Inspection');
        await rec.zoomToLocator(evidenceHeading, 1.5, 800, 70);
        await sleep(2400);
        await rec.captureStill('agent1_evidence');
      }

      // 5B: Risk Agent Close-up
      const riskHeading = page.locator('text=/Risk Agent/i').first();
      if (await riskHeading.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.setBadge('2 / 3 · Risk Agent — Zero Vulnerabilities & Clean CI Scan');
        await rec.zoomToLocator(riskHeading, 1.5, 800, 70);
        await sleep(2400);
        await rec.captureStill('agent2_risk');
      }

      // 5C: Arbitrator Agent Close-up (PASS)
      const arbHeading = page.locator('text=/Arbitrator Agent|Arbitrator Recommendation/i').first();
      if (await arbHeading.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.setBadge('3 / 3 · Arbitrator Agent — Verified PASS & Full Eligibility');
        await rec.zoomToLocator(arbHeading, 1.5, 800, 60);
        await sleep(2400);
        await rec.captureStill('agent3_arbitrator');
      }

      await rec.zoomOut(650);

      // 5D: Policy Engine & Decision Inspector
      const policyHeading = page.locator('text=/PERMITTED DISBURSEMENT CAP|Permitted Disbursement Cap|Policy Engine/i').first();
      if (await policyHeading.isVisible({ timeout: 4000 }).catch(() => false)) {
        await rec.setBadge('Deterministic Settlement Policy Cap — ₹2,275.00 Permitted');
        await rec.zoomToLocator(policyHeading, 1.44, 700, 35);
        await sleep(1900);
        await rec.zoomOut(600);
      }

      const inspectorBtn = page.locator('button:has-text("AI Decision Inspector"), button:has-text("Inspect AI")').first();
      if (await inspectorBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await rec.smoothClick(inspectorBtn, { zoom: 1.35, prePauseMs: 220, postPauseMs: 850 });
        await rec.zoomOut(600);
        await rec.setBadge('AI Decision Inspector · Verified PASS Evidence Breakdown');
        await sleep(2100);
        await rec.captureStill('ai_decision_inspector');
      }

      newRecordedScenes.push(await rec.finish());
    }

    // =========================================================================
    // SCENE 6 — HUMAN APPROVAL & SUCCESSFUL RAZORPAY TEST MODE PAYMENT
    // =========================================================================
    {
      log('--- SCENE 6: HUMAN APPROVAL & RAZORPAY TEST MODE PAYMENT ---');
      const rec = new SceneRecorder(6, 'scene6_approval_razorpay', 'Scene 6 · Approval & Razorpay Test Mode');
      const page = await rec.start(browser);
      await page.addInitScript(buildShowcaseProfileSeedScript(), profileSeedArgs);

      await loginViaUi(rec, CLIENT_USER.email, CLIENT_USER.password, 'Client Review · Razorpay Test Mode Checkout');
      await page.goto(`${FRONTEND_URL}/#/reviews`, { waitUntil: 'networkidle' });
      await sleep(1400);

      // Step 6A: Stage 1 -> Authorize via Razorpay Test Checkout -> complete checkout via UPI success@razorpay
      const stage1Tab = page.locator('button:has-text("Review Deliverables")').first();
      if (await stage1Tab.isVisible({ timeout: 4000 }).catch(() => false)) {
        await rec.smoothClick(stage1Tab, { prePauseMs: 160, postPauseMs: 700 });
      }
      await sleep(600);

      const openAuthModalBtn = page.locator('[data-testid="reviews-open-hold-modal-btn"]').first();
      if (await openAuthModalBtn.isVisible({ timeout: 8000 }).catch(() => false)) {
        await rec.setBadge('Razorpay Test Mode · Manual-Capture Hold (No Real Money)');
        await rec.smoothClick(openAuthModalBtn, { zoom: 1.46, prePauseMs: 280, postPauseMs: 750 });
        await rec.zoomOut(550);
        await rec.captureStill('razorpay_veridex_modal');

        const launchRzpBtn = page.locator('[data-testid="confirm-hold-utr-btn"], button:has-text("Launch Razorpay Test Checkout")').first();
        if (await launchRzpBtn.isVisible({ timeout: 6000 }).catch(() => false)) {
          await rec.smoothClick(launchRzpBtn, { zoom: 1.44, prePauseMs: 300, postPauseMs: 900 });
          await rec.zoomOut(550);

          try {
            await completeRazorpayTestCheckout(rec);
            await rec.setBadge('Razorpay Test Mode Authorized · HMAC-SHA256 Verified');
            await sleep(1800);
            await rec.captureStill('razorpay_authorized');
          } catch (err) {
            manifest.warnings.push(`Scene 6 Razorpay Checkout warning: ${err.message}`);
          }
        }
      }

      // Step 6B: Stage 3 -> Fiduciary Approval Gate -> Approve Payout
      const stage3Tab = page.locator('button:has-text("Fiduciary Approval Gate"), button:has-text("Stage 3")').first();
      if (await stage3Tab.isVisible({ timeout: 4000 }).catch(() => false)) {
        await rec.smoothClick(stage3Tab, { prePauseMs: 180, postPauseMs: 800 });
      }
      await sleep(700);

      const rationaleInput = page.locator('input[placeholder*="Document rationale" i]').first();
      if (await rationaleInput.isVisible({ timeout: 4000 }).catch(() => false)) {
        await rec.zoomToLocator(rationaleInput, 1.45, 650);
        await rationaleInput.fill('');
        await rationaleInput.type(
          'Verified passing GitHub evidence, three agent findings, and policy cap for Razorpay Test Mode settlement release to Arjun Nair.',
          { delay: 16 }
        );
        await sleep(300);
      }

      const approvePayoutBtn = page.locator('button:has-text("Approve Payout")').first();
      if (await approvePayoutBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.setBadge('Mandatory Human Approval Gate · Client Sign-Off');
        await rec.smoothClick(approvePayoutBtn, { zoom: 1.5, prePauseMs: 360, postPauseMs: 2000 });
        await rec.zoomOut(650);
        await rec.captureStill('human_approved');
      }

      // Step 6C: Stage 4 -> Capture Approved Payment via Razorpay Test Mode
      const stage4Tab = page.locator('button:has-text("PayPal Settlement"), button:has-text("Stage 4"), button:has-text("Settlement")').first();
      if (await stage4Tab.isEnabled({ timeout: 5000 }).catch(() => false)) {
        await rec.smoothClick(stage4Tab, { prePauseMs: 180, postPauseMs: 900 });
      }
      await sleep(800);

      const captureVaultBtn = page.locator('[data-testid="open-release-vault-modal-btn"], button:has-text("Capture Approved Payment via Razorpay")').first();
      if (await captureVaultBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        const enabled = await captureVaultBtn.isEnabled().catch(() => false);
        if (enabled) {
          await rec.setBadge('Capturing Approved Payment via Razorpay Test Mode API');
          await rec.smoothClick(captureVaultBtn, { zoom: 1.48, prePauseMs: 360, postPauseMs: 2600 });
          await rec.zoomOut(650);
          await rec.setBadge('Razorpay Test Mode Captured · Settlement Recorded');
          await sleep(2200);
          await rec.captureStill('razorpay_captured');
        }
      }

      newRecordedScenes.push(await rec.finish());
    }

    // =========================================================================
    // SCENE 7 — PAYMENT RECEIPT: SMOOTH TOP-TO-BOTTOM SCAN
    // =========================================================================
    {
      log('--- SCENE 7: PAYMENT RECEIPT CINEMATIC SCAN ---');
      const rec = new SceneRecorder(7, 'scene7_receipt_hero', 'Scene 7 · Settlement Receipt Hero');
      const page = await rec.start(browser);
      await page.addInitScript(buildShowcaseProfileSeedScript(), profileSeedArgs);

      await loginViaUi(rec, CLIENT_USER.email, CLIENT_USER.password, 'Settlement Receipt · Verified Financial Proof');
      await page.goto(`${FRONTEND_URL}/#/reviews`, { waitUntil: 'networkidle' });
      await sleep(1300);

      const stage4Tab = page.locator('button:has-text("PayPal Settlement"), button:has-text("Stage 4"), button:has-text("Settlement")').first();
      if (await stage4Tab.isEnabled({ timeout: 5000 }).catch(() => false)) {
        await stage4Tab.click();
        await sleep(1200);
      }

      const receiptCard = page.locator('.animate-veridex-receipt').first();
      const reprintBtn = page.locator('button:has-text("Reprint")').first();

      if (await receiptCard.isVisible({ timeout: 8000 }).catch(() => false)) {
        await receiptCard.scrollIntoViewIfNeeded();
        await sleep(500);

        if (await reprintBtn.isVisible().catch(() => false)) {
          await rec.smoothClick(reprintBtn, { zoom: 1.25, prePauseMs: 220, postPauseMs: 900 });
        }
        await rec.zoomOut(650);
        await sleep(1300);
        await rec.captureStill('receipt_wide_overview');

        const box = await receiptCard.boundingBox();
        if (box) {
          const cx = (box.x + box.width / 2) / VIEWPORT.width;

          const yHeader = Math.max(0.11, (box.y + box.height * 0.12) / VIEWPORT.height);
          await rec.setBadge('Settlement Receipt · Header & Contract Identification');
          await rec.zoomToPoint(1.62, cx, yHeader, 1100);
          await sleep(1400);

          const yParties = Math.min(0.86, (box.y + box.height * 0.35) / VIEWPORT.height);
          await rec.setBadge('Payer (Maya Kapoor) & Payee (Arjun Nair) Records');
          await rec.zoomToPoint(1.62, cx, yParties, 1300);
          await sleep(1500);

          const yRefs = Math.min(0.87, (box.y + box.height * 0.57) / VIEWPORT.height);
          await rec.setBadge('Razorpay Test Mode Order ID & Captured Settlement Status');
          await rec.zoomToPoint(1.62, cx, yRefs, 1300);
          await sleep(1500);

          const yAmount = Math.min(0.89, (box.y + box.height * 0.75) / VIEWPORT.height);
          await rec.setBadge('Agreed Amount, Deductions & Net Disbursement Breakdown');
          await rec.zoomToPoint(1.62, cx, yAmount, 1250);
          await sleep(1500);

          const yFooter = Math.min(0.92, (box.y + box.height * 0.92) / VIEWPORT.height);
          await rec.setBadge('SHA-256 Verification Seal & Test Mode Notice');
          await rec.zoomToPoint(1.6, cx, yFooter, 1250);
          await sleep(1500);

          await rec.setBadge('Veridex Settlement Receipt · Complete Proof Document');
          await rec.zoomOut(1100);
          await sleep(1600);
        }
      }

      newRecordedScenes.push(await rec.finish());
    }

    // =========================================================================
    // SCENE 8 — EVIDENCE PASSPORT (/trust) & VERIFIED HASH-CHAIN FINALE
    // =========================================================================
    {
      log('--- SCENE 8: EVIDENCE PASSPORT & FINALE ---');
      const rec = new SceneRecorder(8, 'scene8_evidence_passport', 'Scene 8 · SHA-256 Evidence Passport');
      const page = await rec.start(browser);
      await page.addInitScript(buildShowcaseProfileSeedScript(), profileSeedArgs);

      await loginViaUi(rec, CLIENT_USER.email, CLIENT_USER.password, 'Tamper-Evident Evidence Passport · VERIFIED');
      await page.goto(`${FRONTEND_URL}/#/trust`, { waitUntil: 'networkidle' });
      await sleep(1600);

      const genPassBtn = page.locator('button:has-text("Generate Evidence Passport")').first();
      if (await genPassBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.smoothClick(genPassBtn, { zoom: 1.44, prePauseMs: 280, postPauseMs: 1800 });
        await rec.zoomOut(700);
      }
      await sleep(1500);
      await rec.setBadge('Evidence Passport · Complete Cryptographic Lifecycle Proof');
      await rec.captureStill('passport_wide');

      const shaEl = page.locator('text=/SHA-256|Hash-Chain|Digest|VERIFIED/i').first();
      if (await shaEl.isVisible({ timeout: 5000 }).catch(() => false)) {
        await rec.zoomToLocator(shaEl, 1.5, 850, 40);
        await sleep(2000);
        await rec.zoomOut(700);
      }

      const docH = await page.evaluate(() => document.documentElement.scrollHeight);
      if (docH > VIEWPORT.height + 100) {
        await rec.smoothScrollToY(Math.round((docH - VIEWPORT.height) * 0.55), 1800);
        await rec.setBadge('Immutable Audit Chain · Every Lifecycle Transition Verified');
        await sleep(1400);
        await rec.smoothScrollToY(docH - VIEWPORT.height, 1600);
        await sleep(1400);
      }

      await page.goto(`${FRONTEND_URL}/#/dashboard`, { waitUntil: 'networkidle' });
      await sleep(1200);
      await rec.setBadge('Veridex · Ship Verifiable Code, Settle with Proof');
      await sleep(2000);
      await rec.captureStill('closing_wide');

      newRecordedScenes.push(await rec.finish());
    }
  } finally {
    await browser.close();
  }

  // ---------------------------------------------------------------------------
  // PARALLEL NATIVE 1440x900 FFMPEG RENDERING FOR SCENES 4-8
  // ---------------------------------------------------------------------------
  log('Rendering native 1440x900 dynamic cameras for Scenes 4-8 in parallel...');
  const newlyProcessed = [];
  const CONCURRENCY = 3;
  for (let i = 0; i < newRecordedScenes.length; i += CONCURRENCY) {
    const batch = newRecordedScenes.slice(i, i + CONCURRENCY);
    const done = await Promise.all(batch.map((sc) => processSceneWithCameraAsync(sc)));
    newlyProcessed.push(...done);
  }

  const allProcessedScenes = [...preservedScenes, ...newlyProcessed].sort((a, b) => a.id - b.id);

  // ---------------------------------------------------------------------------
  // STITCH ALL 8 SCENES + 100 BPM SOUNDTRACK + BAKE POSTER AS FRAME 0
  // ---------------------------------------------------------------------------
  const FADE_SEC = 0.45;
  const sceneBoundariesSec = [0];
  let runningTime = 0;
  for (let i = 0; i < allProcessedScenes.length; i++) {
    if (i > 0) {
      runningTime -= FADE_SEC;
      sceneBoundariesSec.push(Number(runningTime.toFixed(3)));
    }
    runningTime += allProcessedScenes[i].processedDurationSec;
  }
  const totalSec = Number(runningTime.toFixed(3));
  log(`Stitching all 8 scenes -> total duration ~${totalSec.toFixed(2)}s`);

  const ffmpegInputs = [];
  for (const ps of allProcessedScenes) {
    ffmpegInputs.push('-i', ps.processedPath);
  }
  let filterComplex = '';
  let prevLabel = '0:v';
  let accDur = allProcessedScenes[0].processedDurationSec;
  for (let i = 1; i < allProcessedScenes.length; i++) {
    const offset = Math.max(0.1, Number((accDur - FADE_SEC).toFixed(3)));
    const outLabel = i === allProcessedScenes.length - 1 ? 'vout' : `vx${i}`;
    filterComplex += `[${prevLabel}][${i}:v]xfade=transition=fadeblack:duration=${FADE_SEC}:offset=${offset}[${outLabel}];`;
    prevLabel = outLabel;
    accDur = offset + allProcessedScenes[i].processedDurationSec;
  }
  filterComplex = filterComplex.replace(/;$/, '');

  const stitchedSilent = path.join(WORK_DIR, 'stitched_silent.mp4');
  const xfadeScript = path.join(WORK_DIR, 'xfade_complex.txt');
  fs.writeFileSync(xfadeScript, filterComplex, 'utf8');

  execFileSync(
    'ffmpeg',
    [
      '-y',
      ...ffmpegInputs,
      '-filter_complex_script', xfadeScript,
      '-map', '[vout]',
      '-r', String(FPS),
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      stitchedSilent,
    ],
    { stdio: 'pipe' }
  );

  const exactFinalDur = probeDuration(stitchedSilent);
  const soundtrackWav = path.join(WORK_DIR, 'soundtrack_100bpm.wav');
  generateSoundtrackWav(soundtrackWav, exactFinalDur, sceneBoundariesSec);

  const posterPath = path.join(OUT_DIR, 'brag.jpg');
  execFileSync(
    'ffmpeg',
    ['-y', '-ss', '1.5', '-i', stitchedSilent, '-frames:v', '1', '-q:v', '2', posterPath],
    { stdio: 'pipe' }
  );

  const finalVideoPath = path.join(OUT_DIR, 'brag.mp4');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', stitchedSilent,
      '-loop', '1', '-t', String((1 / FPS).toFixed(5)), '-i', posterPath,
      '-i', soundtrackWav,
      '-filter_complex',
      `[1:v]scale=${OUT_WIDTH}:${OUT_HEIGHT},format=yuv420p,fps=${FPS}[p0];[0:v]trim=start_frame=1,setpts=PTS-STARTPTS[rest];[p0][rest]concat=n=2:v=1:a=0,fps=${FPS},format=yuv420p[vfinal]`,
      '-map', '[vfinal]',
      '-map', '2:a',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-ar', '48000',
      '-shortest',
      '-movflags', '+faststart',
      finalVideoPath,
    ],
    { stdio: 'pipe' }
  );

  // Copy updated brag.mp4 to artifacts brain directory and public folder for immediate download
  const artifactBrainDir = path.resolve('/.aistudio/artifacts/brain/01c27094-51fa-41e1-ba2e-ca04efeee72f');
  fs.mkdirSync(artifactBrainDir, { recursive: true });
  fs.copyFileSync(finalVideoPath, path.join(artifactBrainDir, 'brag.mp4'));
  fs.copyFileSync(posterPath, path.join(artifactBrainDir, 'brag.jpg'));
  fs.copyFileSync(finalVideoPath, path.resolve('public/brag.mp4'));

  log(`DONE! Corrected final video: ${finalVideoPath} (${exactFinalDur.toFixed(2)}s)`);
}

main().catch((err) => {
  console.error('[veridex-fix] FATAL:', err);
  process.exit(1);
});

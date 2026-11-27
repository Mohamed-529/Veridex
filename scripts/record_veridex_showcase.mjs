import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_BIN = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9231;
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const FRAMES_DIR = '/tmp/veridex-brag-frames';
const PROFILE_DIR = '/tmp/veridex-brag-profile';
const OUT_BRAG = path.resolve('brag-output/veridex-2min-full-flow.mp4');
const OUT_PUBLIC = path.resolve('public/veridex-2min-full-flow.mp4');
const SAMPLE_SCREENSHOT_PATH = path.resolve('public/assets/aistudio/image_ff5cac07.png');

// Exact 8-scene storyboard target durations (Total = 120.00s)
const SCENE_TARGETS = [
  { id: 1, start: 0, end: 14, label: 'SCENE 1 / 8 · 0:00 – 0:14' },
  { id: 2, start: 14, end: 30, label: 'SCENE 2 / 8 · 0:14 – 0:30' },
  { id: 3, start: 30, end: 44, label: 'SCENE 3 / 8 · 0:30 – 0:44' },
  { id: 4, start: 44, end: 60, label: 'SCENE 4 / 8 · 0:44 – 1:00' },
  { id: 5, start: 60, end: 78, label: 'SCENE 5 / 8 · 1:00 – 1:18' },
  { id: 6, start: 78, end: 96, label: 'SCENE 6 / 8 · 1:18 – 1:36' },
  { id: 7, start: 96, end: 110, label: 'SCENE 7 / 8 · 1:36 – 1:50' },
  { id: 8, start: 110, end: 120, label: 'SCENE 8 / 8 · 1:50 – 2:00' },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

// Persistent overlay injected on every document load: animated cursor + emerald click ripple + bottom caption pill
const OVERLAY_INIT_SCRIPT = `
(() => {
  if (window.__bragOverlayInstalled) return;
  window.__bragOverlayInstalled = true;

  window.__bragState = window.__bragState || {
    x: 960,
    y: 540,
    sceneTag: 'SCENE 1 / 8 · 0:00 – 0:14',
    caption: 'Veridex — Autonomous Software Escrow & Deep Code Verification',
  };

  function ensureOverlay() {
    if (!document.body) return;
    if (!document.getElementById('brag-style')) {
      const style = document.createElement('style');
      style.id = 'brag-style';
      style.textContent = \`
        #brag-cursor {
          position: fixed;
          top: 0;
          left: 0;
          width: 28px;
          height: 28px;
          pointer-events: none;
          z-index: 2147483647;
          transform: translate3d(960px, 540px, 0);
          transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
          filter: drop-shadow(0 4px 10px rgba(15, 23, 42, 0.35));
          will-change: transform;
        }
        #brag-cursor.clicking svg {
          transform: scale(0.84);
        }
        #brag-cursor svg {
          transition: transform 120ms ease;
        }
        .brag-ripple {
          position: fixed;
          width: 18px;
          height: 18px;
          margin-left: -9px;
          margin-top: -9px;
          border-radius: 9999px;
          border: 3px solid rgba(5, 150, 105, 0.85);
          background: rgba(16, 185, 129, 0.28);
          pointer-events: none;
          z-index: 2147483646;
          animation: bragRippleAnim 580ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes bragRippleAnim {
          0% { transform: scale(0.5); opacity: 0.95; }
          100% { transform: scale(3.4); opacity: 0; }
        }
        #brag-caption {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 2147483645;
          pointer-events: none;
          display: flex;
          align-items: center;
          gap: 14px;
          max-width: 1220px;
          padding: 12px 22px;
          border-radius: 9999px;
          background: rgba(15, 23, 42, 0.90);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 14px 36px rgba(15, 23, 42, 0.30);
          color: #FFFFFF;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          transition: opacity 220ms ease;
        }
        #brag-caption-dot {
          width: 9px;
          height: 9px;
          border-radius: 9999px;
          background: #10B981;
          box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.25);
          flex-shrink: 0;
        }
        #brag-caption-tag {
          font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          color: #6EE7B7;
          white-space: nowrap;
          padding-right: 12px;
          border-right: 1px solid rgba(255, 255, 255, 0.22);
        }
        #brag-caption-text {
          font-size: 15px;
          font-weight: 600;
          letter-spacing: -0.01em;
          color: #F8FAFC;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      \`;
      document.head.appendChild(style);
    }

    if (!document.getElementById('brag-cursor')) {
      const cur = document.createElement('div');
      cur.id = 'brag-cursor';
      cur.innerHTML = \`
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M4.5 3.5L11.8 23.2L15.1 15.6L22.8 12.4L4.5 3.5Z" fill="#0F172A" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      \`;
      document.body.appendChild(cur);
    }

    if (!document.getElementById('brag-caption')) {
      const cap = document.createElement('div');
      cap.id = 'brag-caption';
      cap.innerHTML = \`
        <span id="brag-caption-dot"></span>
        <span id="brag-caption-tag"></span>
        <span id="brag-caption-text"></span>
      \`;
      document.body.appendChild(cap);
    }

    const cur = document.getElementById('brag-cursor');
    if (cur) {
      cur.style.transform = \`translate3d(\${window.__bragState.x}px, \${window.__bragState.y}px, 0)\`;
    }
    const tag = document.getElementById('brag-caption-tag');
    const txt = document.getElementById('brag-caption-text');
    if (tag) tag.textContent = window.__bragState.sceneTag;
    if (txt) txt.textContent = window.__bragState.caption;
  }

  window.__bragMove = (x, y) => {
    ensureOverlay();
    window.__bragState.x = x;
    window.__bragState.y = y;
    const cur = document.getElementById('brag-cursor');
    if (cur) {
      cur.style.transform = \`translate3d(\${x}px, \${y}px, 0)\`;
    }
  };

  window.__bragClickRipple = (x, y) => {
    ensureOverlay();
    const cur = document.getElementById('brag-cursor');
    if (cur) {
      cur.classList.add('clicking');
      setTimeout(() => cur.classList.remove('clicking'), 160);
    }
    const r = document.createElement('div');
    r.className = 'brag-ripple';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 620);
  };

  window.__bragCaption = (sceneTag, caption) => {
    ensureOverlay();
    window.__bragState.sceneTag = sceneTag;
    window.__bragState.caption = caption;
    const tag = document.getElementById('brag-caption-tag');
    const txt = document.getElementById('brag-caption-text');
    if (tag) tag.textContent = sceneTag;
    if (txt) txt.textContent = caption;
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureOverlay);
  } else {
    ensureOverlay();
  }
  setInterval(ensureOverlay, 400);
})();
`;

async function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) {
        fn(msg.params);
      }
    }
  };

  const send = (method, params = {}) => {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  };

  const on = (method, handler) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(handler);
  };

  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `JS Eval error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`
      );
    }
    return res.result?.value;
  };

  return { ws, send, on, evalJs };
}

async function main() {
  console.log('=== VERIDEX 2-MINUTE (120s) SHOWCASE VIDEO GENERATOR ===');
  cleanDir(FRAMES_DIR);
  cleanDir(PROFILE_DIR);
  fs.mkdirSync(path.dirname(OUT_BRAG), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_PUBLIC), { recursive: true });

  const chrome = spawn(
    CHROME_BIN,
    [
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      `--window-size=${WIDTH},${HEIGHT}`,
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      `--user-data-dir=${PROFILE_DIR}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let recording = false;
  const frames = []; // { file, timeMs, sceneId }
  const sceneBounds = {}; // sceneId -> { startMs, endMs }
  let currentSceneId = 1;
  let captureStartMs = 0;
  let frameIndex = 0;

  try {
    // Wait for CDP endpoint
    let targetWs = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
        if (res.ok) {
          const pages = await res.json();
          const page = pages.find((p) => p.type === 'page') || pages[0];
          if (page?.webSocketDebuggerUrl) {
            targetWs = page.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {
        // retry
      }
      await sleep(200);
    }
    if (!targetWs) throw new Error('Chrome headless shell failed to start CDP');

    const cdp = await createCdpClient(targetWs);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: OVERLAY_INIT_SCRIPT,
    });

    // Helper: save screencast frames with exact wall-clock timestamps
    cdp.on('Page.screencastFrame', async (params) => {
      try {
        await cdp.send('Page.screencastFrameAck', { sessionId: params.sessionId });
        if (!recording) return;
        const now = Date.now() - captureStartMs;
        const filename = path.join(FRAMES_DIR, `frame_${String(frameIndex++).padStart(6, '0')}.jpg`);
        fs.writeFileSync(filename, Buffer.from(params.data, 'base64'));
        frames.push({ file: filename, timeMs: now, sceneId: currentSceneId });
      } catch {
        // ignore ack errors on shutdown
      }
    });

    // Periodic heartbeat capture so static screens still emit fresh timestamps smoothly
    const heartbeatCapture = async () => {
      if (!recording) return;
      try {
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 92,
        });
        if (!recording) return;
        const now = Date.now() - captureStartMs;
        const filename = path.join(FRAMES_DIR, `frame_${String(frameIndex++).padStart(6, '0')}.jpg`);
        fs.writeFileSync(filename, Buffer.from(data, 'base64'));
        frames.push({ file: filename, timeMs: now, sceneId: currentSceneId });
      } catch {
        // ignore transient screenshot error
      }
    };

    let heartbeatTimer = null;

    // UI Automation Helpers
    const setCaption = async (sceneNum, text) => {
      const tag = SCENE_TARGETS[sceneNum - 1]?.label || `SCENE ${sceneNum} / 8`;
      await cdp.evalJs(`window.__bragCaption(${JSON.stringify(tag)}, ${JSON.stringify(text)})`);
    };

    const startScene = async (sceneNum, captionText) => {
      const now = Date.now() - captureStartMs;
      if (sceneNum > 1 && sceneBounds[sceneNum - 1] && sceneBounds[sceneNum - 1].endMs == null) {
        sceneBounds[sceneNum - 1].endMs = now;
      }
      currentSceneId = sceneNum;
      sceneBounds[sceneNum] = { startMs: now, endMs: null };
      console.log(`>>> [Scene ${sceneNum}] ${captionText} (@ ${(now / 1000).toFixed(1)}s)`);
      await setCaption(sceneNum, captionText);
    };

    const moveTo = async (x, y, waitMs = 380) => {
      await cdp.evalJs(`window.__bragMove(${Math.round(x)}, ${Math.round(y)})`);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: Math.round(x),
        y: Math.round(y),
      });
      if (waitMs > 0) await sleep(waitMs);
    };

    const clickAt = async (x, y, pauseAfterMs = 420) => {
      await moveTo(x, y, 360);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(x)}, ${Math.round(y)})`);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: Math.round(x),
        y: Math.round(y),
        button: 'left',
        clickCount: 1,
      });
      await sleep(70);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: Math.round(x),
        y: Math.round(y),
        button: 'left',
        clickCount: 1,
      });
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
    };

    const findElementRect = async (finderFnSource) => {
      const scrolled = await cdp.evalJs(`new Promise((resolve) => {
        const el = (${finderFnSource})();
        if (!el) return resolve(false);
        const r = el.getBoundingClientRect();
        const targetY = Math.max(0, window.scrollY + r.top - (window.innerHeight / 2) + (r.height / 2));
        const startY = window.scrollY;
        if (Math.abs(targetY - startY) < 8) return resolve(true);
        const duration = 380;
        const t0 = performance.now();
        function step(t) {
          const p = Math.min(1, (t - t0) / duration);
          const ease = 1 - Math.pow(1 - p, 3);
          window.scrollTo(0, startY + (targetY - startY) * ease);
          if (p < 1) requestAnimationFrame(step);
          else resolve(true);
        }
        requestAnimationFrame(step);
      })`);
      if (!scrolled) return null;
      await sleep(90);
      return cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height };
      })()`);
    };

    const waitForElement = async (finderFnSource, timeoutMs = 8000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const rect = await findElementRect(finderFnSource);
        if (rect) return rect;
        await sleep(250);
      }
      return null;
    };

    const clickByText = async (textSubstr, opts = {}) => {
      const { selector = 'button, a, [role="button"]', exact = false, index = 0, pauseAfterMs = 500, optional = false } = opts;
      const finder = `() => {
        const els = Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
          .filter((el) => {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') return false;
            const r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) return false;
            const txt = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
            return ${exact} ? txt === ${JSON.stringify(textSubstr)} : txt.toLowerCase().includes(${JSON.stringify(textSubstr.toLowerCase())});
          });
        return els[${index}] || null;
      }`;
      const rect = await waitForElement(finder, optional ? 2200 : 8000);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find clickable element matching "${textSubstr}"`);
      }
      await moveTo(rect.x, rect.y, 340);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(rect.x)}, ${Math.round(rect.y)})`);
      const clickInfo = await cdp.evalJs(`(() => {
        const el = (${finder})();
        if (!el) return { clicked: false };
        const info = {
          clicked: true,
          tag: el.tagName,
          disabled: Boolean(el.disabled),
          text: (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60),
        };
        el.focus?.();
        el.click();
        return info;
      })()`);
      console.log(`  [click] "${textSubstr}" -> <${clickInfo.tag}> "${clickInfo.text}" (disabled=${clickInfo.disabled})`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const clickBySelector = async (cssSelector, pauseAfterMs = 500, optional = false) => {
      const finder = `() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? el : null;
      }`;
      const rect = await waitForElement(finder, optional ? 2200 : 8000);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find selector "${cssSelector}"`);
      }
      await moveTo(rect.x, rect.y, 340);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(rect.x)}, ${Math.round(rect.y)})`);
      await cdp.evalJs(`(() => {
        const el = (${finder})();
        if (el) { el.focus?.(); el.click(); }
      })()`);
      console.log(`  [click] selector "${cssSelector}"`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    // React-safe controlled input filler with smooth visual typing
    const fillInput = async (finderFnSource, value, opts = {}) => {
      const { pauseAfterMs = 200, fast = false, timeoutMs = 6000, optional = false } = opts;
      const rect = await waitForElement(finderFnSource, optional ? 1800 : timeoutMs);
      if (!rect) {
        if (!optional) {
          console.warn('Warning: fillInput target not found:', finderFnSource.slice(0, 80));
        }
        return false;
      }
      await clickAt(rect.x, rect.y, 120);
      await cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (!el) return;
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, '');
        else el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);

      if (fast || value.length > 35) {
        const chunks = value.match(/.{1,8}/g) || [value];
        let acc = '';
        for (const chunk of chunks) {
          acc += chunk;
          await cdp.evalJs(`(() => {
            const el = (${finderFnSource})();
            if (!el) return;
            const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
            if (setter) setter.call(el, ${JSON.stringify(acc)});
            else el.value = ${JSON.stringify(acc)};
            el.dispatchEvent(new Event('input', { bubbles: true }));
          })()`);
          await sleep(18);
        }
      } else {
        let acc = '';
        for (const ch of value) {
          acc += ch;
          await cdp.evalJs(`(() => {
            const el = (${finderFnSource})();
            if (!el) return;
            const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
            if (setter) setter.call(el, ${JSON.stringify(acc)});
            else el.value = ${JSON.stringify(acc)};
            el.dispatchEvent(new Event('input', { bubbles: true }));
          })()`);
          await sleep(15);
        }
      }
      await cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (el) el.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const byPlaceholder = (substr) => `() => {
      const els = Array.from(document.querySelectorAll('input, textarea'));
      return els.find((el) => (el.getAttribute('placeholder') || '').toLowerCase().includes(${JSON.stringify(substr.toLowerCase())})) || null;
    }`;

    const smoothScroll = async (deltaY, durationMs = 650) => {
      await cdp.evalJs(`new Promise((resolve) => {
        const startY = window.scrollY;
        const targetY = Math.max(0, startY + ${deltaY});
        const t0 = performance.now();
        function step(t) {
          const p = Math.min(1, (t - t0) / ${durationMs});
          const ease = 1 - Math.pow(1 - p, 3);
          window.scrollTo(0, startY + (targetY - startY) * ease);
          if (p < 1) requestAnimationFrame(step);
          else resolve(true);
        }
        requestAnimationFrame(step);
      })`);
    };

    const scrollTop = async () => {
      await cdp.evalJs('window.scrollTo({ top: 0, behavior: "smooth" })');
      await sleep(420);
    };

    const waitTransition = async (ms = 1450) => {
      await sleep(ms);
    };

    const waitForCondition = async (jsPredicate, timeoutMs = 18000, pollMs = 300) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const ok = await cdp.evalJs(`Boolean((${jsPredicate})())`).catch(() => false);
        if (ok) return true;
        await sleep(pollMs);
      }
      return false;
    };

    const registerAndSignIn = async ({ roleButtonText, email, password, name, phone, upi, bank, ifsc }) => {
      await clickByText(roleButtonText, { optional: true, pauseAfterMs: 320 });
      await fillInput('#veridex-email' ? `() => document.getElementById('veridex-email')` : byPlaceholder('Email'), email, { fast: true, pauseAfterMs: 100 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 100 });
      await fillInput(byPlaceholder('Username or Full Name'), name, { fast: true, pauseAfterMs: 100 });
      await fillInput(byPlaceholder('9876543210'), phone, { fast: true, pauseAfterMs: 100 });
      await fillInput(byPlaceholder('yourname@okaxis'), upi, { fast: true, pauseAfterMs: 100 });
      await fillInput(byPlaceholder('9–18 digits'), bank, { fast: true, pauseAfterMs: 100 });
      await fillInput(byPlaceholder('HDFC0001234'), ifsc, { fast: true, pauseAfterMs: 300 });
      await clickBySelector('button[type="submit"]', 900);
      await sleep(600);

      // Registration switches to SIGN_IN mode and clears password; sign in now
      const stillOnCreate = await cdp.evalJs(`document.body.innerText.includes('already exists')`);
      if (stillOnCreate) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 450 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 100, optional: true });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 250 });
      await clickBySelector('button[type="submit"]', 700);
      await waitTransition(1550);
    };

    const signInExisting = async (email, password) => {
      // From Landing page click "Sign in" or on Auth page click "Sign in"
      await clickByText('Sign in', { selector: 'header button, button', optional: true, pauseAfterMs: 500 });
      // Ensure we are in SIGN_IN mode (not CREATE_ACCOUNT)
      const isCreateMode = await cdp.evalJs(`Boolean(document.querySelector('input[placeholder="Username or Full Name"]'))`);
      if (isCreateMode) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 450 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 120 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 250 });
      await clickBySelector('button[type="submit"]', 700);
      await waitTransition(1550);
    };

    // Unique clean emails for this showcase run so SQLite registration always succeeds cleanly
    const runTag = String(Date.now()).slice(-4);
    const DEV_EMAIL = `arjun.karthik.${runTag}@veridex.in`;
    const DEV_PASS = 'VeridexDev!2026';
    const CLIENT_EMAIL = `vikram.sundar.${runTag}@fintech.in`;
    const CLIENT_PASS = 'VeridexClient!2026';

    // Navigate to clean home page first and clear localStorage so zero demo/seed data exists
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(1400);
    await cdp.evalJs(`localStorage.clear(); sessionStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1600);

    // Start recording!
    captureStartMs = Date.now();
    recording = true;
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: WIDTH,
      maxHeight: HEIGHT,
      everyNthFrame: 1,
    });
    heartbeatTimer = setInterval(() => {
      void heartbeatCapture();
    }, 180);

    // =========================================================================
    // SCENE 1 (0:00 – 0:14) | Public Landing & Developer Onboarding + UPI/Bank Setup
    // =========================================================================
    await startScene(1, 'Public Landing Hero — Interactive 3D Software Escrow Pipeline');
    await heartbeatCapture();
    await sleep(1200);

    // Drag-rotate the 3D Escrow Pipeline canvas smoothly to showcase real 3D interactivity
    const canvasRect = await findElementRect(`() => document.querySelector('canvas')`);
    if (canvasRect) {
      await moveTo(canvasRect.x - 40, canvasRect.y, 400);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: Math.round(canvasRect.x - 40),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
      for (let step = 1; step <= 14; step++) {
        const nx = Math.round(canvasRect.x - 40 + step * 11);
        const ny = Math.round(canvasRect.y - Math.sin(step / 5) * 18);
        await cdp.evalJs(`window.__bragMove(${nx}, ${ny})`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nx, y: ny });
        await sleep(50);
      }
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: Math.round(canvasRect.x + 114),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
    }
    await sleep(1400);

    await setCaption(1, 'Developer Onboarding — Registering Arjun Karthik with Mandatory UPI & Bank Payout Details');
    await clickByText('Start Escrow', { pauseAfterMs: 700 });
    await registerAndSignIn({
      roleButtonText: 'Developer (Building)',
      email: DEV_EMAIL,
      password: DEV_PASS,
      name: 'Arjun Karthik',
      phone: '9876543210',
      upi: 'arjun@okaxis',
      bank: '91827364504821',
      ifsc: 'HDFC0001234',
    });

    // Open /#/profile briefly to showcase saved UPI & Bank Account
    await setCaption(1, 'Developer Profile (/profile) — Verified UPI (arjun@okaxis) & Bank Account (••••4821)');
    await cdp.evalJs(`window.location.hash = '#/profile'`);
    await waitTransition(1450);
    await smoothScroll(380, 650);
    await sleep(1400);

    // Return to Developer Workspace (/) and publish Developer Portfolio to Developer Directory
    await setCaption(1, 'Developer Workspace — Publishing Portfolio & Skills to the Developer Directory');
    await cdp.evalJs(`window.location.hash = '#/'`);
    await waitTransition(1450);

    await fillInput(byPlaceholder('Full-Stack React Native'), 'Principal Full-Stack & Escrow Systems Engineer', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('₹950/hr'), '₹1,200/hr', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('4+ Years'), '6+ Years', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('Chennai, India'), 'Bengaluru, India', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('https://github.com/your-username'), 'https://github.com/Mohamed-529', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('React Native, TypeScript'), 'React, TypeScript, Node.js, Razorpay, SQLite, AI Agents', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('Summarize your engineering'), 'Architecting autonomous escrow ledgers, GitHub PR verification engines, and INR settlement workflows.', { fast: true, pauseAfterMs: 250 });

    await clickByText('Save & Publish Profile', { selector: 'button[type="submit"], button', pauseAfterMs: 900 });
    await sleep(1600);

    // =========================================================================
    // SCENE 2 (0:14 – 0:30) | Client Onboarding, AI Scope Confirmation & Pre-Work ₹ Escrow Freeze
    // =========================================================================
    await startScene(2, 'Client Onboarding — Registering Vikram Sundar with UPI & Bank Funding Details');
    await scrollTop();
    // Sign out Arjun via persona menu
    await clickByText('Arjun', { selector: 'header button', pauseAfterMs: 450 });
    await clickByText('Sign Out', { pauseAfterMs: 800 });

    // On landing or auth screen: click Start Escrow
    await clickByText('Start Escrow', { optional: true, pauseAfterMs: 600 });
    await registerAndSignIn({
      roleButtonText: 'Client (Hiring)',
      email: CLIENT_EMAIL,
      password: CLIENT_PASS,
      name: 'Vikram Sundar',
      phone: '9840123456',
      upi: 'vikram@okhdfcbank',
      bank: '55001122334499',
      ifsc: 'ICIC0000412',
    });

    // Client Tab 1: Developer Directory
    await setCaption(2, 'Client Tab 1: Developer Directory — AI Project Scope & Link Detection');
    await clickByText('Developer Directory', { selector: 'header nav a', pauseAfterMs: 450 });
    await waitTransition(1450);

    // Select Full-Stack App (Mode 2) so Live Embarko Deployment URL is also required
    await clickByText('Full-Stack App', { pauseAfterMs: 400 });

    await fillInput(
      byPlaceholder('Describe the application or feature'),
      'Build an Escrow Payment Verification & Payout Ledger Dashboard',
      { fast: true, pauseAfterMs: 400 }
    );
    await clickByText('Generate Milestones & Budget', { pauseAfterMs: 800 });

    // Pause so viewers can clearly read the Client Scope Confirmation Card
    await setCaption(2, 'Client Scope Confirmation — Reviewing Recommended Engineering Layers Before Locking Budget');
    await sleep(2200);
    await clickByText('Confirm with Recommended Default Layers', { pauseAfterMs: 800 });

    // Show ₹ Budget Slider & click Set ₹1 Live Test
    await setCaption(2, 'INR Budget & Live ₹1 Hold Test Mode — Selecting Arjun Karthik from Directory');
    await sleep(1600);
    await clickByText('Set ₹1 Live Test', { pauseAfterMs: 800 });
    await sleep(1000);

    // Select Arjun Karthik in Developer Directory (click his card button / Matched button)
    const clickedArjunBtn = await clickByText('Arjun Karthik', { selector: 'button', pauseAfterMs: 650, optional: true });
    if (!clickedArjunBtn) {
      await clickByText('Matched', { selector: 'button', pauseAfterMs: 550, optional: true });
    }
    await sleep(700);

    // Finalize contract (opens Final Contract Lock confirmation modal)
    await clickByText('Confirm & Finalize Contract', { selector: 'button', pauseAfterMs: 900 });
    await sleep(800);
    await clickByText('Yes, Finalize & Lock Contract', { selector: 'button', pauseAfterMs: 1100 });
    await sleep(1200);

    // Freeze Milestone 1 ₹ Escrow Hold immediately!
    await setCaption(2, 'Pre-Work Escrow Freeze — Locking Milestone 1 Funds (Order Created + 29-Day Auth Hold)');
    const frozeMain = await clickByText('Freeze ₹1 in Escrow Now', { optional: true, pauseAfterMs: 900 });
    if (!frozeMain) {
      const frozeTest = await clickByText('Freeze ₹1.00 Live Hold Test', { optional: true, pauseAfterMs: 900 });
      if (!frozeTest) {
        await clickByText('Freeze', { selector: 'button', optional: true, pauseAfterMs: 900 });
      }
    }
    await sleep(2200);

    // =========================================================================
    // SCENE 3 (0:30 – 0:44) | Client Navbar Tab 2 (Contracts) + Ledger & Timeline
    // =========================================================================
    await startScene(3, 'Client Tab 2: Contracts (/dashboard) — KPI Cards & Source Code Lock Until Settled');
    await scrollTop();
    await clickByText('Contracts', { selector: 'header nav a', pauseAfterMs: 400 });
    await waitTransition(1550);
    await sleep(2800);
    await smoothScroll(320, 700);
    await sleep(1800);

    await setCaption(3, 'Financial Decision Intelligence Ledger (/intelligence) — Clean Light AG Grid');
    await cdp.evalJs(`window.location.hash = '#/intelligence'`);
    await waitTransition(1600);
    await sleep(2800);

    await setCaption(3, 'Delivery Schedule & Dependencies (/timeline) — Interactive Light Bryntum Gantt');
    await cdp.evalJs(`window.location.hash = '#/timeline'`);
    await waitTransition(1650);
    await sleep(2800);

    // =========================================================================
    // SCENE 4 (0:44 – 1:00) | Developer Accepts Contract & Full-Page Live Project Chat
    // =========================================================================
    await startScene(4, 'Developer Login — Arjun Karthik Reviews Pre-Authorized Escrow Hold');
    await scrollTop();
    await clickByText('Vikram', { selector: 'header button', pauseAfterMs: 450 });
    await clickByText('Sign Out', { pauseAfterMs: 700 });

    await signInExisting(DEV_EMAIL, DEV_PASS);

    // Click Accept Contract & Start on Developer Workspace
    await setCaption(4, 'Developer Workspace — Accepting Assigned Contract with Pre-Frozen INR Escrow');
    await sleep(1400);
    const acceptedHome = await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 800 });
    if (!acceptedHome) {
      await clickByText('Submit Delivery', { selector: 'header nav a', pauseAfterMs: 450 });
      await waitTransition(1450);
      await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 800 });
    }
    await sleep(1600);

    // Click Floating Live Project Chat button at bottom-right
    await setCaption(4, 'Full-Page Live Project Chat — Split-Screen Thread with Image Drag-and-Drop');
    await clickBySelector('button[aria-label="Open Full-Page Live Project Chat"]', 900);
    await sleep(1200);

    // Drag-and-drop a real PNG UI screenshot into the chat via file input / DataTransfer
    const screenshotB64 = fs.existsSync(SAMPLE_SCREENSHOT_PATH)
      ? fs.readFileSync(SAMPLE_SCREENSHOT_PATH).toString('base64')
      : '';
    if (screenshotB64) {
      await cdp.evalJs(`(async () => {
        const b64 = ${JSON.stringify(screenshotB64)};
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const file = new File([bytes], 'escrow-dashboard-ui-preview.png', { type: 'image/png' });
        const dt = new DataTransfer();
        dt.items.add(file);
        const input = document.querySelector('input[type="file"]');
        if (input) {
          input.files = dt.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      })()`);
      await sleep(900);
    }

    await fillInput(
      `() => Array.from(document.querySelectorAll('textarea, input')).find((el) => (el.getAttribute('placeholder') || '').toLowerCase().includes('send delivery') || (el.getAttribute('placeholder') || '').toLowerCase().includes('share ui screenshots'))`,
      'Escrow payment verification UI & PR #1 ready for audit — live screenshot attached!',
      { fast: true, pauseAfterMs: 450 }
    );
    await clickByText('Send Message', { selector: 'button[type="submit"], button', pauseAfterMs: 900 });

    await setCaption(4, 'Live Sync & Offline Email Alert — Unseen Client Email Notification Triggered');
    await sleep(2800);

    // Close the Live Project Chat modal cleanly
    await clickByText('Close Chat', { selector: 'button', optional: true, pauseAfterMs: 600 });
    await sleep(600);

    // =========================================================================
    // SCENE 5 (1:00 – 1:18) | Developer Stage 1 & Zero-Tolerance Deep Code FAIL Test
    // =========================================================================
    await startScene(5, 'Developer Tab 2: Submit Delivery (/reviews) — Auto-Verified Read-Only CI Telemetry');
    await clickByText('Submit Delivery', { selector: 'header nav a', pauseAfterMs: 450 });
    await waitTransition(1550);

    // Ensure contract accepted if needed
    await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 600 });
    await sleep(1200);

    await setCaption(5, 'Zero-Tolerance Audit Test — Submitting Unrelated GitHub Repo (octocat/Hello-World)');
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, 'https://github.com/octocat/Hello-World', { fast: true, pauseAfterMs: 120 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, 'https://github.com/octocat/Hello-World/pull/1', { fast: true, pauseAfterMs: 120 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, '7fd1a60b01f91b314f59955a4e4d4e80d8edf11d', { fast: true, pauseAfterMs: 120 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'master', { fast: true, pauseAfterMs: 120 });
    await fillInput(`() => document.querySelector('input[placeholder="https://veridex.embarko.app"]')`, 'https://veridex.embarko.app', { fast: true, pauseAfterMs: 120, optional: true });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Submitting test repository to verify zero-tolerance scope mismatch enforcement.',
      { fast: true, pauseAfterMs: 350 }
    );

    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 1000 });
    await sleep(1200);

    await setCaption(5, 'Stage 2 Tri-Agent Audit — Deep Source Code & Diff Verifier Scanning Live GitHub Repo');
    await clickByText('Run AI Evaluation', { pauseAfterMs: 800 });
    // Wait actively until live GitHub deep audit finishes and verdict appears
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('VERDICT: FAIL') || document.body.innerText.includes('MISMATCH DETECTED') || document.body.innerText.includes('Show Raw Agent Logs'))`,
      18000
    );
    await sleep(1600);

    await setCaption(5, 'VERDICT: FAIL · ₹0.00 PERMITTED — Zero-Tolerance Verifier Caught Repository Scope Mismatch');
    await smoothScroll(240, 600);
    await sleep(2600);

    // Open Raw Agent Logs accordion to show line-by-line mismatch findings
    await clickByText('Show Raw Agent Logs', { optional: true, pauseAfterMs: 800 });
    await smoothScroll(240, 600);
    await sleep(2800);

    // =========================================================================
    // SCENE 6 (1:18 – 1:36) | Matching GitHub PR & Stage 2 Visual Agent Cards PASS
    // =========================================================================
    await startScene(6, 'Resubmitting Matching Repository (Mohamed-529/TrustChain) + Live Embarko Deployment');
    await scrollTop();
    // Click Stage 1 stepper button ("Submit Code & Proof")
    await clickByText('Submit Code & Proof', { optional: true, pauseAfterMs: 550 });
    await sleep(450);

    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, 'https://github.com/Mohamed-529/TrustChain', { fast: true, pauseAfterMs: 100 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, 'https://github.com/Mohamed-529/TrustChain/pull/1', { fast: true, pauseAfterMs: 100 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, 'bce4cc5fcf34521e184186f45bc09b6ef23313b7', { fast: true, pauseAfterMs: 100 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'main', { fast: true, pauseAfterMs: 100 });
    await fillInput(`() => document.querySelector('input[placeholder="https://veridex.embarko.app"]')`, 'https://veridex.embarko.app', { fast: true, pauseAfterMs: 100, optional: true });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Delivered complete Escrow Payment Verification & Payout Ledger Dashboard with CI tests and Embarko deployment.',
      { fast: true, pauseAfterMs: 300 }
    );

    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 900 });
    await sleep(800);

    await setCaption(6, 'Running Tri-Agent Evaluation — Inspecting Live Source Files, AST, Diffs & Security');
    const clickedReRun = await clickByText('Re-Run AI Evaluation', { optional: true, pauseAfterMs: 700 });
    if (!clickedReRun) {
      await clickByText('Run AI Evaluation', { pauseAfterMs: 700 });
    }
    // Wait actively until TrustChain deep verification finishes and 3 Visual Agent Cards render!
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && document.body.innerText.includes('Show Raw Agent Logs') && !document.body.innerText.includes('VERDICT: FAIL')`,
      22000
    );
    await sleep(1200);

    await setCaption(6, 'Stage 2 PASS — Evidence Agent ✓ · Risk & Security ✓ · Policy & Payout Cap 100% Eligible');
    await smoothScroll(240, 600);
    await sleep(3600);

    await clickByText('Show Raw Agent Logs', { optional: true, pauseAfterMs: 700 });
    await smoothScroll(220, 600);
    await sleep(2800);

    // =========================================================================
    // SCENE 7 (1:36 – 1:50) | Developer Navbar Tab 3 (Evidence Passport — /#/trust)
    // =========================================================================
    await startScene(7, 'Developer Tab 3: Evidence Passport (/trust) — SHA-256 Delivery Receipt & Source Provenance');
    await scrollTop();
    await clickByText('Evidence Passport', { selector: 'header nav a', pauseAfterMs: 450 });
    await waitTransition(1600);
    await sleep(2800);

    await setCaption(7, 'Cryptographic Evidence Passport — Verified GitHub Commit, Auto-Verified CI Tests & Hash Chain');
    await smoothScroll(440, 750);
    await sleep(2800);
    await smoothScroll(440, 750);
    await sleep(2400);

    // Switch back to Client Vikram Sundar smoothly right before Scene 8 starts so Scene 8 is 100% Stage 3 & Stage 4 Thermal Receipt!
    await setCaption(7, 'Switching to Client Fiduciary Account (Vikram Sundar) for Final Escrow Settlement');
    await scrollTop();
    await clickByText('Arjun', { selector: 'header button', pauseAfterMs: 380 });
    await clickByText('Sign Out', { pauseAfterMs: 550 });
    await signInExisting(CLIENT_EMAIL, CLIENT_PASS);
    await clickByText('Escrow & Payouts', { selector: 'header nav a', pauseAfterMs: 400 });
    await waitTransition(1550);

    // =========================================================================
    // SCENE 8 (1:50 – 2:00) | Client Approval, Instant Release, Thermal Receipt & Source Unlock
    // =========================================================================
    await startScene(8, 'Client Tab 3: Escrow & Payouts — Stage 3 Human Fiduciary Gate Approval');
    await clickByText('Fiduciary Approval Gate', { optional: true, pauseAfterMs: 650 });
    await sleep(1100);

    // Fill Stage 3 justification & approve payout (or 1-click approve & release)
    const hasJustInput = await fillInput(
      `() => document.querySelector('textarea[placeholder*="rationale"], input[placeholder*="rationale"]')`,
      'Verified TrustChain GitHub PR, zero vulnerabilities, and live Embarko build. Approving INR payout.',
      { fast: true, pauseAfterMs: 300, optional: true }
    );
    if (hasJustInput) {
      const clickedApprove = await clickByText('Approve Payout', { optional: true, pauseAfterMs: 900 });
      if (!clickedApprove) {
        await clickByText('One-Click Approve & Release', { optional: true, pauseAfterMs: 900 });
      }
    } else {
      await clickByText('Approve & Release', { optional: true, pauseAfterMs: 900 });
    }
    await sleep(1200);

    // Move to Stage 4 ("PayPal Settlement") & Release Hold to arjun@okaxis
    await setCaption(8, 'Stage 4 Settlement — Capturing Authorized Escrow Hold to arjun@okaxis (••••4821)');
    await clickByText('PayPal Settlement', { optional: true, pauseAfterMs: 650 });
    await sleep(900);
    await clickByText('Release Hold to', { optional: true, pauseAfterMs: 1200 });
    await waitForCondition(
      `() => document.body.innerText.includes('45-Day Support Active') || document.body.innerText.includes('Unlocked Source Code') || document.body.innerText.includes('Milestone Settled')`,
      8000
    );

    await setCaption(8, 'SETTLED · Thermal Receipt Printed · Unlocked Source Code (.ZIP) · 45-Day Warranty Active');
    await smoothScroll(260, 650);
    await sleep(4500);

    // Finalize Scene 8 end timestamp
    sceneBounds[8].endMs = Date.now() - captureStartMs;
    await heartbeatCapture();

    // Stop recording
    recording = false;
    clearInterval(heartbeatTimer);
    await cdp.send('Page.stopScreencast');
    cdp.ws.close();

    console.log(`Captured ${frames.length} raw frames across 8 scenes in ${((sceneBounds[8].endMs) / 1000).toFixed(1)}s.`);
    for (const s of SCENE_TARGETS) {
      const b = sceneBounds[s.id];
      const dur = b ? ((b.endMs - b.startMs) / 1000).toFixed(2) : '0';
      const count = frames.filter((f) => f.sceneId === s.id).length;
      console.log(`  Scene ${s.id}: raw=${dur}s -> target=${s.end - s.start}s (${count} frames)`);
    }

    // Build ZERO-DRIFT precision FFmpeg concat file: each scene sums to EXACTLY its target duration (total = 120.000s)
    const concatLines = ['ffconcat version 1.0'];
    for (const s of SCENE_TARGETS) {
      const targetDurSec = s.end - s.start;
      const sFrames = frames.filter((f) => f.sceneId === s.id);
      if (sFrames.length === 0) continue;
      const b = sceneBounds[s.id];
      const rawEnd = Math.max(b.endMs, sFrames[sFrames.length - 1].timeMs + 50);

      const rawDeltas = sFrames.map((f, i) => {
        const nextT = i + 1 < sFrames.length ? sFrames[i + 1].timeMs : rawEnd;
        return Math.max(10, nextT - f.timeMs);
      });
      const sumRawMs = rawDeltas.reduce((acc, d) => acc + d, 0);
      const scale = (targetDurSec * 1000) / Math.max(1, sumRawMs);

      for (let i = 0; i < sFrames.length; i++) {
        const mappedDurSec = (rawDeltas[i] * scale) / 1000;
        concatLines.push(`file '${sFrames[i].file}'`);
        concatLines.push(`duration ${mappedDurSec.toFixed(6)}`);
      }
    }
    // Repeat final frame per FFmpeg concat demuxer spec
    if (frames.length > 0) {
      concatLines.push(`file '${frames[frames.length - 1].file}'`);
    }

    const concatFile = path.join(FRAMES_DIR, 'timeline.ffconcat');
    fs.writeFileSync(concatFile, concatLines.join('\n') + '\n');

    console.log('Encoding 1920x1080 @ 30fps H.264 MP4 (120.00s) with FFmpeg...');
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${concatFile}" -vf "scale=${WIDTH}:${HEIGHT}:flags=lanczos,fps=${FPS}" -t 120 -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -movflags +faststart "${OUT_BRAG}"`,
      { stdio: 'inherit' }
    );

    fs.copyFileSync(OUT_BRAG, OUT_PUBLIC);
    console.log(`\n✓ Video exported to:\n  - ${OUT_BRAG}\n  - ${OUT_PUBLIC}`);

    const probe = execSync(
      `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of default=noprint_wrappers=1 "${OUT_BRAG}"`
    ).toString();
    console.log('\nFFprobe verification:\n' + probe);
  } finally {
    try {
      chrome.kill('SIGTERM');
    } catch {
      // ignore
    }
    fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
    fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Recording failed:', err);
  process.exit(1);
});

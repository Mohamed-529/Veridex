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
const OUT_BRAG = path.resolve('brag-output/brag.mp4');
const OUT_PUBLIC = path.resolve('public/brag.mp4');
const SAMPLE_SCREENSHOT_PATH = path.resolve('public/assets/aistudio/image_ff5cac07.png');

// Exact 7-chapter 120-second storyboard (Total = 120.00s)
const SCENE_TARGETS = [
  { id: 1, start: 0, end: 15, label: '0:00 – 0:15 · MINIMAL KINETIC HERO' },
  { id: 2, start: 15, end: 35, label: '0:15 – 0:35 · 3-STEP INTAKE & MATCH' },
  { id: 3, start: 35, end: 52, label: '0:35 – 0:52 · VERIDEX VAULT ESCROW FREEZE' },
  { id: 4, start: 52, end: 65, label: '0:52 – 1:05 · LIVE CHAT & CODE DELIVERY' },
  { id: 5, start: 65, end: 88, label: '1:05 – 1:28 · TRI-AGENT DEEP CODE AUDIT' },
  { id: 6, start: 88, end: 110, label: '1:28 – 1:50 · CLIENT RELEASE & RECEIPT' },
  { id: 7, start: 110, end: 120, label: '1:50 – 2:00 · VERIDEX · EMBARKO' },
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
    sceneTag: '0:00 – 0:15 · MINIMAL KINETIC HERO',
    caption: 'Veridex — Autonomous Software Escrow & Deep Code Verification',
    hideOverlay: false,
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
          transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease;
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
          max-width: 1320px;
          padding: 12px 22px;
          border-radius: 9999px;
          background: rgba(15, 23, 42, 0.92);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 14px 36px rgba(15, 23, 42, 0.30);
          color: #FFFFFF;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          transition: opacity 260ms ease;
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
        #root {
          transition: transform 950ms cubic-bezier(0.22, 1, 0.36, 1);
          transform-origin: center center;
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
    const cap = document.getElementById('brag-caption');
    if (cur) {
      cur.style.transform = \`translate3d(\${window.__bragState.x}px, \${window.__bragState.y}px, 0)\`;
      cur.style.opacity = window.__bragState.hideOverlay ? '0' : '1';
    }
    if (cap) {
      cap.style.opacity = window.__bragState.hideOverlay ? '0' : '1';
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

  window.__bragSetCamera = (transformCss) => {
    const root = document.getElementById('root');
    if (root) {
      root.style.transform = transformCss || 'none';
    }
  };

  window.__bragHideOverlay = (hidden) => {
    window.__bragState.hideOverlay = Boolean(hidden);
    ensureOverlay();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureOverlay);
  } else {
    ensureOverlay();
  }
  setInterval(ensureOverlay, 350);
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
  console.log('=== VERIDEX 120s /BRAG AUTOMATED ESCROW VAULT SHOWCASE ===');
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
  const frames = [];
  const sceneBounds = {};
  let currentSceneId = 1;
  let captureStartMs = 0;
  let frameIndex = 0;

  try {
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
        // ignore transient error
      }
    };

    let heartbeatTimer = null;

    const setCaption = async (sceneNum, text) => {
      const tag = SCENE_TARGETS[sceneNum - 1]?.label || `SCENE ${sceneNum} / 7`;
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

    const moveTo = async (x, y, waitMs = 360) => {
      await cdp.evalJs(`window.__bragMove(${Math.round(x)}, ${Math.round(y)})`);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: Math.round(x),
        y: Math.round(y),
      });
      if (waitMs > 0) await sleep(waitMs);
    };

    const clickAt = async (x, y, pauseAfterMs = 380) => {
      await moveTo(x, y, 320);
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
        const duration = 360;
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
        await sleep(220);
      }
      return null;
    };

    const clickByText = async (textSubstr, opts = {}) => {
      const { selector = 'button, a, [role="button"]', exact = false, index = 0, pauseAfterMs = 480, optional = false } = opts;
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
      const rect = await waitForElement(finder, optional ? 2200 : 8500);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find clickable element matching "${textSubstr}"`);
      }
      await moveTo(rect.x, rect.y, 320);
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

    const clickBySelector = async (cssSelector, pauseAfterMs = 480, optional = false) => {
      const finder = `() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? el : null;
      }`;
      const rect = await waitForElement(finder, optional ? 2400 : 8500);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find selector "${cssSelector}"`);
      }
      await moveTo(rect.x, rect.y, 320);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(rect.x)}, ${Math.round(rect.y)})`);
      await cdp.evalJs(`(() => {
        const el = (${finder})();
        if (el) { el.focus?.(); el.click(); }
      })()`);
      console.log(`  [click] selector "${cssSelector}"`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const fillInput = async (finderFnSource, value, opts = {}) => {
      const { pauseAfterMs = 180, fast = false, timeoutMs = 6000, optional = false } = opts;
      const rect = await waitForElement(finderFnSource, optional ? 1800 : timeoutMs);
      if (!rect) {
        if (!optional) {
          console.warn('Warning: fillInput target not found:', finderFnSource.slice(0, 80));
        }
        return false;
      }
      await clickAt(rect.x, rect.y, 100);
      await cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (!el) return;
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, '');
        else el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);

      const chunks = fast || value.length > 30 ? value.match(/.{1,8}/g) || [value] : value.split('');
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
        await sleep(16);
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

    const smoothScroll = async (deltaY, durationMs = 600) => {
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
      await sleep(380);
    };

    const waitTransition = async (ms = 1300) => {
      await sleep(ms);
    };

    const waitForCondition = async (jsPredicate, timeoutMs = 20000, pollMs = 250) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const ok = await cdp.evalJs(`Boolean((${jsPredicate})())`).catch(() => false);
        if (ok) return true;
        await sleep(pollMs);
      }
      return false;
    };

    const registerAndSignIn = async ({ roleButtonText, email, password, name, phone, upi, bank, ifsc }) => {
      await clickByText(roleButtonText, { optional: true, pauseAfterMs: 280 });
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 80 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 80 });
      await fillInput(byPlaceholder('Username or Full Name'), name, { fast: true, pauseAfterMs: 80 });
      await fillInput(byPlaceholder('9876543210'), phone, { fast: true, pauseAfterMs: 80 });
      await fillInput(byPlaceholder('yourname@okaxis'), upi, { fast: true, pauseAfterMs: 80 });
      await fillInput(byPlaceholder('9–18 digits'), bank, { fast: true, pauseAfterMs: 80 });
      await fillInput(byPlaceholder('HDFC0001234'), ifsc, { fast: true, pauseAfterMs: 200 });
      await clickBySelector('button[type="submit"]', 750);
      await sleep(500);

      const stillOnCreate = await cdp.evalJs(`document.body.innerText.includes('already exists')`);
      if (stillOnCreate) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 380 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 80, optional: true });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 180 });
      await clickBySelector('button[type="submit"]', 650);
      await waitTransition(1350);
    };

    const signInExisting = async (email, password) => {
      await clickByText('Sign in', { selector: 'header button, button', optional: true, pauseAfterMs: 420 });
      const isCreateMode = await cdp.evalJs(`Boolean(document.querySelector('input[placeholder="Username or Full Name"]'))`);
      if (isCreateMode) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 380 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 100 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 220 });
      await clickBySelector('button[type="submit"]', 650);
      await waitTransition(1350);
    };

    // Real Identities & UPI IDs specified for the Automated /brag Run
    const runTag = String(Date.now()).slice(-4);
    const DEV_EMAIL = `yusuf.${runTag}@veridex.in`;
    const DEV_PASS = 'VeridexYusuf!2026';
    const DEV_NAME = 'Yusuf';
    const DEV_UPI = 'yusuff.a968-1@okhdfcbank';
    const DEV_GITHUB = 'https://github.com';

    const CLIENT_EMAIL = `aabitha.${runTag}@veridex.in`;
    const CLIENT_PASS = 'VeridexAabitha!2026';
    const CLIENT_NAME = 'Aabitha';
    const CLIENT_UPI = 'aabithaansari2007@okhdfcbank';

    // =========================================================================
    // PRE-FLIGHT SETUP (OFF-CAMERA): Register Yusuf (Dev) & Aabitha (Client)
    // so Yusuf is published in Developer Directory and 0:00 opens cleanly on Hero!
    // =========================================================================
    console.log('Pre-flight: Registering Developer (Yusuf) & Client (Aabitha) off-camera...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(1200);
    await cdp.evalJs(`localStorage.clear(); sessionStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1300);

    // 1. Register Yusuf & publish portfolio to Developer Directory
    await clickByText('Start Escrow', { pauseAfterMs: 500 });
    await registerAndSignIn({
      roleButtonText: 'Developer (Building)',
      email: DEV_EMAIL,
      password: DEV_PASS,
      name: DEV_NAME,
      phone: '9876543210',
      upi: DEV_UPI,
      bank: '91827364504821',
      ifsc: 'HDFC0001234',
    });

    await fillInput(byPlaceholder('Full-Stack React Native'), 'Principal Full-Stack & Veridex Escrow Engineer', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('₹950/hr'), '₹1,200/hr', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('4+ Years'), '6+ Years', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('Chennai, India'), 'Chennai, India', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('https://github.com/your-username'), DEV_GITHUB, { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('React Native, TypeScript'), 'React, TypeScript, Node.js, UPI Escrow, SQLite, AI Agents', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('Summarize your engineering'), 'Building auditable software escrow systems, GitHub PR verification engines, and INR UPI settlement flows.', { fast: true, pauseAfterMs: 180 });
    await clickByText('Save & Publish Profile', { selector: 'button[type="submit"], button', pauseAfterMs: 700 });
    await sleep(500);

    // Sign out Yusuf
    await scrollTop();
    await clickByText('Yusuf', { selector: 'header button', pauseAfterMs: 350 });
    await clickByText('Sign Out', { pauseAfterMs: 600 });

    // 2. Register Aabitha (Client) off-camera, then sign out so 0:00 opens on fresh Hero!
    await clickByText('Start Escrow', { optional: true, pauseAfterMs: 450 });
    await registerAndSignIn({
      roleButtonText: 'Client (Hiring)',
      email: CLIENT_EMAIL,
      password: CLIENT_PASS,
      name: CLIENT_NAME,
      phone: '9840123456',
      upi: CLIENT_UPI,
      bank: '55001122334499',
      ifsc: 'HDFC0000412',
    });
    await scrollTop();
    await clickByText('Aabitha', { selector: 'header button', pauseAfterMs: 350 });
    await clickByText('Sign Out', { pauseAfterMs: 600 });

    // Reload clean Public Landing Hero so letter-by-letter animation plays fresh at 0:00!
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(320);

    // START RECORDING!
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
    }, 160);

    // =========================================================================
    // SCENE 1 (0:00 – 0:15) | Minimal Kinetic Hero & Client (Aabitha) Sign-In
    // =========================================================================
    await startScene(1, 'Minimal Kinetic Hero — Letter-by-Letter Tagline & 3D Verification Mesh (DRAG TO ROTATE)');
    await heartbeatCapture();
    // Let the 25ms-per-letter tagline animation play out completely (~2.2s)
    await sleep(2600);

    // Drag-rotate the 3D Interactive Verification Node Mesh cleanly
    const canvasRect = await findElementRect(`() => document.querySelector('canvas')`);
    if (canvasRect) {
      await moveTo(canvasRect.x - 50, canvasRect.y, 350);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: Math.round(canvasRect.x - 50),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
      for (let step = 1; step <= 18; step++) {
        const nx = Math.round(canvasRect.x - 50 + step * 11);
        const ny = Math.round(canvasRect.y - Math.sin(step / 5) * 20);
        await cdp.evalJs(`window.__bragMove(${nx}, ${ny})`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nx, y: ny });
        await sleep(50);
      }
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: Math.round(canvasRect.x + 148),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
    }
    await sleep(1400);

    await setCaption(1, 'Client Sign-In — Aabitha (aabithaansari2007@okhdfcbank) Enters Veridex Workspace');
    await signInExisting(CLIENT_EMAIL, CLIENT_PASS);
    await sleep(1000);

    // =========================================================================
    // SCENE 2 (0:15 – 0:35) | 3-Step Project Intake & Developer Match (Yusuf)
    // =========================================================================
    await startScene(2, 'Step 1: Project Scope Intake — Generating 5 Functional Milestones (Frontend, Backend, DB, AI, Security)');
    await clickByText('Developer Directory', { selector: 'header nav a', pauseAfterMs: 450 });
    await waitTransition(1300);

    await fillInput(
      byPlaceholder('Describe the application or feature'),
      'Build a full-stack Escrow Payment Verification & Payout Ledger Dashboard with Frontend UI, Backend API, Database schema, AI Audit Agent, and Security Deployment',
      { fast: true, pauseAfterMs: 350 }
    );
    await clickByText('Generate Milestones & Budget', { pauseAfterMs: 850 });

    // Confirm recommended engineering layers if prompt card appears
    const confirmedScope = await clickByText('Confirm with Recommended Default Layers', {
      optional: true,
      pauseAfterMs: 850,
    });
    if (!confirmedScope) {
      await sleep(700);
    }

    await setCaption(2, 'Budget & Milestones — Setting ₹1 Live Escrow Test Across Clean Functional Layers');
    await sleep(1600);
    await clickByText('Set ₹1 Live Test', { pauseAfterMs: 800 });
    await sleep(1200);

    await setCaption(2, 'Step 2: Developer Match — Selecting Yusuf (yusuff.a968-1@okhdfcbank) & Locking Contract');
    const clickedYusuf = await clickByText('Yusuf', { selector: 'button', pauseAfterMs: 650, optional: true });
    if (!clickedYusuf) {
      await clickByText('Select Developer', { selector: 'button', pauseAfterMs: 600, optional: true });
    }
    await sleep(800);

    await clickByText('Confirm & Finalize Contract', { selector: 'button', pauseAfterMs: 850 });
    await sleep(900);
    await clickByText('Yes, Finalize & Lock Contract', { selector: 'button', pauseAfterMs: 1100 });
    await sleep(1200);

    // =========================================================================
    // SCENE 3 (0:35 – 0:52) | Mandatory Pre-Work Escrow Freeze into Fixed Vault
    // =========================================================================
    await startScene(3, 'Mandatory Step 1: Freeze ₹1 into Fixed Veridex Escrow Vault (yusuff.a968-1@okhdfcbank)');
    await sleep(900);

    // Open Veridex Escrow Vault UPI QR Modal
    const openedHold = await clickBySelector('[data-testid="marketplace-open-hold-modal-btn"]', 900, true);
    if (!openedHold) {
      await clickBySelector('[data-testid="marketplace-open-1inr-hold-modal-btn"]', 900, true);
    }

    await setCaption(3, 'Live Scannable UPI QR (yusuff.a968-1@okhdfcbank) + GPay / PhonePe / Paytm Deep Link');
    // Pause comfortably so viewers can see the live QR code, Fixed Vault badge, and deep link!
    await sleep(3400);

    await setCaption(3, 'Verifying 12-Digit Hold UTR via Simulate Hold (Demo Mode) — Locking ₹1 in Vault');
    await clickBySelector('[data-testid="simulate-hold-demo-btn"]', 1200);
    await sleep(1400);
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 1100);

    await setCaption(3, 'ESCROW FROZEN (₹1 HELD IN VERIDEX VAULT) — Verified 12-Digit Hold UTR Recorded');
    await sleep(3200);

    // =========================================================================
    // SCENE 4 (0:52 – 1:05) | Live Project Chat & Developer Code Submission
    // =========================================================================
    await startScene(4, 'Full-Page Live Project Chat — Client & Developer Real-Time Screenshot Sync');
    await clickBySelector('button[aria-label="Open Full-Page Live Project Chat"]', 850);
    await sleep(900);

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
      await sleep(700);
    }

    await fillInput(
      `() => Array.from(document.querySelectorAll('textarea, input')).find((el) => (el.getAttribute('placeholder') || '').toLowerCase().includes('send delivery') || (el.getAttribute('placeholder') || '').toLowerCase().includes('share ui screenshots'))`,
      '₹1 frozen in Veridex Escrow Vault (yusuff.a968-1@okhdfcbank) — please push TrustChain PR #1!',
      { fast: true, pauseAfterMs: 300 }
    );
    await clickByText('Send Message', { selector: 'button[type="submit"], button', pauseAfterMs: 850 });
    await sleep(1600);
    await clickByText('Close Chat', { selector: 'button', optional: true, pauseAfterMs: 500 });

    // Switch to Developer (Yusuf) & submit GitHub Repo, PR #1, Commit SHA a6e9d99
    await setCaption(4, 'Switching to Developer (Yusuf) — Submitting Mohamed-529/TrustChain PR #1 · SHA a6e9d99');
    await scrollTop();
    await clickByText('Aabitha', { selector: 'header button', pauseAfterMs: 350 });
    await clickByText('Sign Out', { pauseAfterMs: 550 });
    await signInExisting(DEV_EMAIL, DEV_PASS);

    const acceptedHome = await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 650 });
    if (!acceptedHome) {
      await clickByText('Submit Delivery', { selector: 'header nav a', pauseAfterMs: 400 });
      await waitTransition(1100);
      await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 650 });
    } else {
      await clickByText('Submit Delivery', { selector: 'header nav a', pauseAfterMs: 400 });
      await waitTransition(1100);
    }

    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, 'https://github.com/Mohamed-529/TrustChain', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, 'https://github.com/Mohamed-529/TrustChain/pull/1', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, 'a6e9d99', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'main', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="https://veridex.embarko.app"]')`, 'https://veridex.embarko.app', { fast: true, pauseAfterMs: 90, optional: true });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Delivered complete Veridex Escrow Verification & Payout Ledger implementation on TrustChain PR #1 (commit a6e9d99).',
      { fast: true, pauseAfterMs: 250 }
    );
    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 900 });
    await sleep(700);

    // =========================================================================
    // SCENE 5 (1:05 – 1:28) | 3-Layer Parallel Tri-Agent Deep Code Audit (Camera Zoom/Tilt)
    // =========================================================================
    await startScene(5, 'Stage 2 Deep Source Code Verification — 3-Layer Parallel Tri-Agent Audit');
    const clickedRun = await clickByText('Run AI Evaluation', { optional: true, pauseAfterMs: 700 });
    if (!clickedRun) {
      await clickByText('Re-Run AI Evaluation', { optional: true, pauseAfterMs: 700 });
    }

    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('Show Raw Agent Logs') || document.body.innerText.includes('CODE VERIFIED') || document.body.innerText.includes('Evidence Agent'))`,
      22000
    );
    await sleep(1200);

    await setCaption(5, '✓ 100% CODE VERIFIED — Inspecting Evidence Agent, Risk Agent & Policy Engine (Source Still Locked)');
    await smoothScroll(230, 650);
    await sleep(1000);

    // Dynamic cinematic camera zoom & tilt across Evidence Agent -> Risk Agent -> Policy Engine!
    await cdp.evalJs(`window.__bragSetCamera('perspective(1600px) scale(1.07) translate3d(28px, -10px, 0) rotateY(2.2deg) rotateX(1deg)')`);
    await sleep(2800);

    await setCaption(5, 'Risk & Security Agent — Zero Critical CVEs · Dependency & Secret Hygiene Passed');
    await cdp.evalJs(`window.__bragSetCamera('perspective(1600px) scale(1.08) translate3d(0px, -16px, 0) rotateY(0deg) rotateX(1.6deg)')`);
    await sleep(2800);

    await setCaption(5, 'Deterministic Policy Engine — 100% Eligible · GitHub Source Code Still Locked Until Settled');
    await cdp.evalJs(`window.__bragSetCamera('perspective(1600px) scale(1.07) translate3d(-28px, -10px, 0) rotateY(-2.2deg) rotateX(1deg)')`);
    await sleep(2800);

    // Smoothly reset camera before opening raw logs & moving to Scene 6
    await cdp.evalJs(`window.__bragSetCamera('none')`);
    await sleep(1100);
    await clickByText('Show Raw Agent Logs', { optional: true, pauseAfterMs: 700 });
    await smoothScroll(210, 600);
    await sleep(2200);

    // =========================================================================
    // SCENE 6 (1:28 – 1:50) | Client-Controlled Release, Thermal Receipt & Source Unlock
    // =========================================================================
    await startScene(6, 'Switching to Client (Aabitha) — Human Sign-Off & Client-Controlled Release Gate');
    await scrollTop();
    await clickByText('Yusuf', { selector: 'header button', pauseAfterMs: 350 });
    await clickByText('Sign Out', { pauseAfterMs: 550 });
    await signInExisting(CLIENT_EMAIL, CLIENT_PASS);

    await clickByText('Escrow & Payouts', { selector: 'header nav a', pauseAfterMs: 450 });
    await waitTransition(1200);

    // Stage 3 Human Fiduciary Approval -> Opens Release UPI QR Modal!
    await clickByText('Fiduciary Approval Gate', { optional: true, pauseAfterMs: 550 });
    await fillInput(
      `() => document.querySelector('textarea[placeholder*="rationale"], input[placeholder*="rationale"]')`,
      'Deep AI audit passed 100% on TrustChain commit a6e9d99. Approving Client-Controlled ₹1 release to Yusuf.',
      { fast: true, pauseAfterMs: 250, optional: true }
    );

    const clickedApproveAndOpen = await clickBySelector(
      '[data-testid="stage3-approve-and-open-release-btn"]',
      900,
      true
    );
    if (!clickedApproveAndOpen) {
      await clickByText('Approve Payout', { optional: true, pauseAfterMs: 750 });
      await clickByText('PayPal Settlement', { optional: true, pauseAfterMs: 600 });
      await clickBySelector('[data-testid="open-release-vault-modal-btn"]', 900, true);
    }

    await setCaption(6, 'Client-Controlled Release QR — From yusuff.a968-1@okhdfcbank → Developer Yusuf (yusuff.a968-1@okhdfcbank)');
    await sleep(2600);

    // Trigger Simulate Release (Demo Mode) & Confirm Release UTR
    await clickBySelector('[data-testid="simulate-release-demo-btn"]', 1100);
    await sleep(1200);
    await clickBySelector('[data-testid="confirm-release-utr-btn"]', 1100);

    await waitForCondition(
      `() => document.body.innerText.includes('45-Day Support Active') || document.body.innerText.includes('Unlocked Source Code') || document.body.innerText.includes('RELEASE UTR')`,
      10000
    );

    await setCaption(6, 'SETTLED · Thermal Receipt Printed (Hold & Release UTRs) · GitHub Unlocked · 45-Day Support Active');
    await smoothScroll(260, 650);
    await sleep(4500);

    // =========================================================================
    // SCENE 7 (1:50 – 2:00) | Clean Editorial Final CTA Outro
    // =========================================================================
    await startScene(7, 'VERIDEX — Live on https://embarko.app · #DeployWithEmbarko');
    await cdp.evalJs(`window.__bragHideOverlay(true)`);
    await cdp.evalJs(`(() => {
      const outro = document.createElement('div');
      outro.id = 'veridex-brag-outro';
      outro.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:2147483640',
        'background:radial-gradient(circle at 50% 35%, #1E293B 0%, #0F172A 65%, #020617 100%)',
        'display:flex',
        'flex-direction:column',
        'align-items:center',
        'justify-content:center',
        'text-align:center',
        'padding:64px',
        'color:#FFFFFF',
        'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
        'opacity:0',
        'transition:opacity 750ms ease'
      ].join(';');
      outro.innerHTML = \`
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:28px;">
          <div style="width:14px;height:14px;border-radius:9999px;background:#10B981;box-shadow:0 0 24px rgba(16,185,129,0.75);"></div>
          <span style="font-family:'JetBrains Mono',monospace;font-size:15px;letter-spacing:0.24em;text-transform:uppercase;color:#6EE7B7;font-weight:700;">
            AUTONOMOUS SOFTWARE ESCROW
          </span>
        </div>
        <h1 style="font-size:92px;font-weight:800;letter-spacing:-0.04em;margin:0 0 18px 0;color:#FFFFFF;line-height:1;">
          VERIDEX
        </h1>
        <p style="font-size:24px;color:#CBD5E1;max-width:860px;margin:0 0 42px 0;line-height:1.5;font-weight:400;">
          Tri-Agent PR &amp; Commit SHA Audit &bull; Fixed Veridex ₹ Escrow Vault &bull; Client-Controlled UPI Release
        </p>
        <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;justify-content:center;">
          <div style="padding:16px 32px;border-radius:9999px;background:#10B981;color:#022C22;font-family:'JetBrains Mono',monospace;font-size:22px;font-weight:800;letter-spacing:-0.01em;box-shadow:0 16px 40px rgba(16,185,129,0.35);">
            Live on https://embarko.app
          </div>
          <div style="padding:16px 28px;border-radius:9999px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#F8FAFC;font-family:'JetBrains Mono',monospace;font-size:20px;font-weight:700;">
            #DeployWithEmbarko
          </div>
        </div>
      \`;
      document.body.appendChild(outro);
      requestAnimationFrame(() => {
        outro.style.opacity = '1';
      });
    })()`);
    await sleep(4800);

    // Finalize Scene 7 end timestamp
    sceneBounds[7].endMs = Date.now() - captureStartMs;
    await heartbeatCapture();

    // Stop recording
    recording = false;
    clearInterval(heartbeatTimer);
    await cdp.send('Page.stopScreencast');
    cdp.ws.close();

    console.log(`Captured ${frames.length} raw frames across 7 scenes in ${(sceneBounds[7].endMs / 1000).toFixed(1)}s.`);
    for (const s of SCENE_TARGETS) {
      const b = sceneBounds[s.id];
      const dur = b ? ((b.endMs - b.startMs) / 1000).toFixed(2) : '0';
      const count = frames.filter((f) => f.sceneId === s.id).length;
      console.log(`  Scene ${s.id}: raw=${dur}s -> target=${s.end - s.start}s (${count} frames)`);
    }

    // Build ZERO-DRIFT precision FFmpeg concat file: exact 120.000s total duration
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

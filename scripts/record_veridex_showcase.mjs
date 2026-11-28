import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_BIN = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9231;

// STRICT MOBILE-ONLY SMARTPHONE VIEWPORT: 390x844 @ 2x DPR -> 780x1688 Retina vertical MP4
const WIDTH = 390;
const HEIGHT = 844;
const DPR = 2;
const OUT_WIDTH = WIDTH * DPR;   // 780
const OUT_HEIGHT = HEIGHT * DPR; // 1688
const FPS = 30;
const TOTAL_SEC = 180;

const RUN_ID = Date.now();
const FRAMES_DIR = `/tmp/veridex-brag-frames-${RUN_ID}`;
const PROFILE_DIR = `/tmp/veridex-brag-profile-${RUN_ID}`;
const OUT_BRAG = path.resolve('brag-output/brag.mp4');
const OUT_PUBLIC = path.resolve('public/brag.mp4');

// Exact 12-scene / 4-part 180-second (3-minute) mobile storyboard (Total = 180.00s)
// Zero "Demo Mode" text anywhere in frames or captions.
const SCENE_TARGETS = [
  { id: 1,  start: 0,   end: 12,  label: 'PART 1 · S1 (0:00–0:12) · MOBILE HERO & 3D NODE MESH' },
  { id: 2,  start: 12,  end: 24,  label: 'PART 1 · S2 (0:12–0:24) · STEP 1 BLANK → 0/3 BLOCKED' },
  { id: 3,  start: 24,  end: 38,  label: 'PART 1 · S3 (0:24–0:38) · NEGATIVE: 2/3 PARTIAL BLOCKED' },
  { id: 4,  start: 38,  end: 55,  label: 'PART 1 · S4 (0:38–0:55) · POSITIVE: 3/3 UPI QR & RECEIPT' },
  { id: 5,  start: 55,  end: 70,  label: 'PART 2 · S5 (0:55–1:10) · SIGN-UP & POST-LOGIN BANK MODAL' },
  { id: 6,  start: 70,  end: 88,  label: 'PART 2 · S6 (1:10–1:28) · STEP 1 SCOPE → AI ENGINEER MATCH' },
  { id: 7,  start: 88,  end: 105, label: 'PART 2 · S7 (1:28–1:45) · SINGLE UPI QR SCAN VAULT FREEZE' },
  { id: 8,  start: 105, end: 120, label: 'PART 3 · S8 (1:45–2:00) · DEV PROFILE PHOTO & STAGE 1' },
  { id: 9,  start: 120, end: 132, label: 'PART 3 · S9 (2:00–2:12) · NEGATIVE STAGE 2 AI AUDIT' },
  { id: 10, start: 132, end: 145, label: 'PART 3 · S10 (2:12–2:25) · POSITIVE AI AUDIT & LIVE CHAT' },
  { id: 11, start: 145, end: 162, label: 'PART 4 · S11 (2:25–2:42) · 1-CLICK AUTO VAULT RELEASE' },
  { id: 12, start: 162, end: 180, label: 'PART 4 · S12 (2:42–3:00) · BILATERAL LEDGER, RECEIPT & BLUR' },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const OVERLAY_INIT_SCRIPT = `
(() => {
  if (window.__bragOverlayInstalled) return;
  window.__bragOverlayInstalled = true;

  window.__bragState = window.__bragState || {
    x: 195,
    y: 420,
    sceneTag: 'PART 1 · S1 (0:00–0:12) · MOBILE HERO & 3D NODE MESH',
    caption: 'Veridex 390×844 Mobile Walkthrough — 3-Step Jury Wizard & Live Bilateral UPI Escrow',
    tone: 'emerald',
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
          width: 22px;
          height: 22px;
          margin-left: -11px;
          margin-top: -11px;
          border-radius: 9999px;
          background: rgba(16, 185, 129, 0.22);
          border: 2.5px solid rgba(5, 150, 105, 0.95);
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.28), inset 0 0 0 2px rgba(255, 255, 255, 0.7);
          pointer-events: none;
          z-index: 2147483647;
          transform: translate3d(195px, 420px, 0);
          transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
          will-change: transform;
        }
        #brag-cursor.clicking {
          background: rgba(16, 185, 129, 0.55);
          box-shadow: 0 0 0 6px rgba(16, 185, 129, 0.22);
        }
        .brag-ripple {
          position: fixed;
          width: 16px;
          height: 16px;
          margin-left: -8px;
          margin-top: -8px;
          border-radius: 9999px;
          border: 2.5px solid rgba(5, 150, 105, 0.9);
          background: rgba(16, 185, 129, 0.30);
          pointer-events: none;
          z-index: 2147483646;
          animation: bragRippleAnim 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes bragRippleAnim {
          0% { transform: scale(0.5); opacity: 0.95; }
          100% { transform: scale(3.0); opacity: 0; }
        }
        #brag-caption {
          position: fixed;
          top: 6px;
          left: 8px;
          right: 8px;
          z-index: 2147483645;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 7px 11px;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.92);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
          color: #FFFFFF;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          transition: opacity 240ms ease;
        }
        #brag-caption-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        #brag-caption-dot {
          width: 7px;
          height: 7px;
          border-radius: 9999px;
          background: #10B981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25);
          flex-shrink: 0;
        }
        #brag-caption-tag {
          font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #6EE7B7;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #brag-caption-text {
          font-size: 11px;
          font-weight: 600;
          line-height: 1.28;
          letter-spacing: -0.01em;
          color: #F8FAFC;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      \`;
      document.head.appendChild(style);
    }

    if (!document.getElementById('brag-cursor')) {
      const cur = document.createElement('div');
      cur.id = 'brag-cursor';
      document.body.appendChild(cur);
    }

    if (!document.getElementById('brag-caption')) {
      const cap = document.createElement('div');
      cap.id = 'brag-caption';
      cap.innerHTML = \`
        <div id="brag-caption-row">
          <span id="brag-caption-dot"></span>
          <span id="brag-caption-tag"></span>
        </div>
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
    const dot = document.getElementById('brag-caption-dot');
    const tag = document.getElementById('brag-caption-tag');
    const txt = document.getElementById('brag-caption-text');
    const isNeg = window.__bragState.tone === 'negative';
    if (dot) {
      dot.style.background = isNeg ? '#F43F5E' : '#10B981';
      dot.style.boxShadow = isNeg ? '0 0 0 3px rgba(244, 63, 94, 0.28)' : '0 0 0 3px rgba(16, 185, 129, 0.25)';
    }
    if (tag) {
      tag.textContent = window.__bragState.sceneTag;
      tag.style.color = isNeg ? '#FDA4AF' : '#6EE7B7';
    }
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
    setTimeout(() => r.remove(), 560);
  };

  window.__bragCaption = (sceneTag, caption, tone = 'emerald') => {
    ensureOverlay();
    window.__bragState.sceneTag = sceneTag;
    window.__bragState.caption = caption;
    window.__bragState.tone = tone;
    ensureOverlay();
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
  console.log(`=== VERIDEX 180s (3-MINUTE) MOBILE-ONLY (${WIDTH}x${HEIGHT} @ ${DPR}x = ${OUT_WIDTH}x${OUT_HEIGHT}) /BRAG-SLIM SHOWCASE ===`);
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
      `--force-device-scale-factor=${DPR}`,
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
      deviceScaleFactor: DPR,
      mobile: true,
      screenWidth: WIDTH,
      screenHeight: HEIGHT,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 5,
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
          quality: 90,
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

    const setCaption = async (sceneNum, text, tone = 'emerald') => {
      const tag = SCENE_TARGETS[sceneNum - 1]?.label || `SCENE ${sceneNum} / 12`;
      await cdp.evalJs(`window.__bragCaption(${JSON.stringify(tag)}, ${JSON.stringify(text)}, ${JSON.stringify(tone)})`);
    };

    const startScene = async (sceneNum, captionText, tone = 'emerald') => {
      const now = Date.now() - captureStartMs;
      if (sceneNum > 1 && sceneBounds[sceneNum - 1] && sceneBounds[sceneNum - 1].endMs == null) {
        sceneBounds[sceneNum - 1].endMs = now;
      }
      currentSceneId = sceneNum;
      sceneBounds[sceneNum] = { startMs: now, endMs: null };
      console.log(`>>> [Scene ${sceneNum}/12] ${captionText} (@ ${(now / 1000).toFixed(1)}s)`);
      await setCaption(sceneNum, captionText, tone);
    };

    const moveTo = async (x, y, waitMs = 260) => {
      const cx = Math.max(12, Math.min(WIDTH - 12, Math.round(x)));
      const cy = Math.max(12, Math.min(HEIGHT - 12, Math.round(y)));
      await cdp.evalJs(`window.__bragMove(${cx}, ${cy})`);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: cx,
        y: cy,
      });
      if (waitMs > 0) await sleep(waitMs);
    };

    const clickAt = async (x, y, pauseAfterMs = 300) => {
      const cx = Math.max(12, Math.min(WIDTH - 12, Math.round(x)));
      const cy = Math.max(12, Math.min(HEIGHT - 12, Math.round(y)));
      await moveTo(cx, cy, 240);
      await cdp.evalJs(`window.__bragClickRipple(${cx}, ${cy})`);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: cx,
        y: cy,
        button: 'left',
        clickCount: 1,
      });
      await sleep(60);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: cx,
        y: cy,
        button: 'left',
        clickCount: 1,
      });
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
    };

    const findElementRect = async (finderFnSource) => {
      const found = await cdp.evalJs(`new Promise((resolve) => {
        const el = (${finderFnSource})();
        if (!el) return resolve(false);
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        setTimeout(() => resolve(true), 320);
      })`);
      if (!found) return null;
      await sleep(80);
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
        await sleep(200);
      }
      return null;
    };

    const clickByText = async (textSubstr, opts = {}) => {
      const { selector = 'button, a, [role="button"], summary', exact = false, index = 0, pauseAfterMs = 420, optional = false } = opts;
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
      await moveTo(rect.x, rect.y, 260);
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
      console.log(`  [tap] "${textSubstr}" -> <${clickInfo.tag}> "${clickInfo.text}" (disabled=${clickInfo.disabled})`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const clickBySelector = async (cssSelector, pauseAfterMs = 440, optional = false) => {
      const finder = `() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (!el) return null;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? el : null;
      }`;
      const rect = await waitForElement(finder, optional ? 2400 : 8500);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find selector "${cssSelector}"`);
      }
      await moveTo(rect.x, rect.y, 260);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(rect.x)}, ${Math.round(rect.y)})`);
      await cdp.evalJs(`(() => {
        const el = (${finder})();
        if (el) { el.focus?.(); el.click(); }
      })()`);
      console.log(`  [tap] selector "${cssSelector}"`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const fillInput = async (finderFnSource, value, opts = {}) => {
      const { pauseAfterMs = 150, fast = false, timeoutMs = 6000, optional = false } = opts;
      const rect = await waitForElement(finderFnSource, optional ? 1800 : timeoutMs);
      if (!rect) {
        if (!optional) {
          console.warn('Warning: fillInput target not found:', finderFnSource.slice(0, 80));
        }
        return false;
      }
      await clickAt(rect.x, rect.y, 80);
      await cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (!el) return;
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, '');
        else el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);

      const chunks = fast || value.length > 26 ? value.match(/.{1,10}/g) || [value] : value.split('');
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
        await sleep(14);
      }
      await cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (el) {
          el.dispatchEvent(new Event('change', { bubbles: true }));
          el.dispatchEvent(new Event('blur', { bubbles: true }));
        }
      })()`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const byPlaceholder = (substr) => `() => {
      const els = Array.from(document.querySelectorAll('input, textarea'));
      return els.find((el) => {
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return false;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        return (el.getAttribute('placeholder') || '').toLowerCase().includes(${JSON.stringify(substr.toLowerCase())});
      }) || null;
    }`;

    const smoothScroll = async (deltaY, durationMs = 520) => {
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

    const scrollToSelector = async (cssSelector, waitAfterMs = 500) => {
      await cdp.evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })()`);
      if (waitAfterMs > 0) await sleep(waitAfterMs);
    };

    const scrollTop = async () => {
      await cdp.evalJs('window.scrollTo({ top: 0, behavior: "smooth" })');
      await sleep(340);
    };

    const waitTransition = async (ms = 1200) => {
      await sleep(ms);
    };

    const waitForCondition = async (jsPredicate, timeoutMs = 24000, pollMs = 250) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const ok = await cdp.evalJs(`Boolean((${jsPredicate})())`).catch(() => false);
        if (ok) return true;
        await sleep(pollMs);
      }
      return false;
    };

    // Mobile-safe sign-out (clicks the compact avatar dropdown button in <header>)
    const signOutMobile = async () => {
      await scrollTop();
      const clickedDropdown = await clickByText('▾', { selector: 'header button', pauseAfterMs: 360, optional: true });
      if (!clickedDropdown) {
        await clickBySelector('header button', 360, true);
      }
      await clickByText('Sign Out', { selector: 'button', pauseAfterMs: 560 });
    };

    // Mobile-safe bottom navigation tab click (expands the bottom-center 2x2 grid button first if collapsed)
    const tapMobileNav = async (label) => {
      const isExpanded = await cdp.evalJs(`(() => {
        const pill = document.querySelector('[data-testid="mobile-morphing-nav-pill"]');
        return pill ? pill.getAttribute('aria-expanded') === 'true' : true;
      })()`);
      if (!isExpanded) {
        await clickBySelector('[data-testid="mobile-morphing-nav-pill"]', 360, true);
      }
      const clicked = await clickByText(label, {
        selector: 'nav[aria-label="Mobile Workflow Navigation"] a',
        pauseAfterMs: 420,
        optional: true,
      });
      if (!clicked) {
        // Fallback direct hash navigation if needed
        const routeMap = {
          Directory: '#/marketplace',
          Workspace: '#/marketplace',
          Contracts: '#/dashboard',
          Escrow: '#/reviews',
          Deliver: '#/reviews',
          Passport: '#/trust',
        };
        if (routeMap[label]) {
          await cdp.evalJs(`window.location.hash = ${JSON.stringify(routeMap[label])}`);
        }
      }
      await waitTransition(950);
    };

    // Frictionless Sign-Up + Post-Login Banking Setup Modal helper
    const registerFrictionless = async ({ roleButtonText, email, password, name, phone }) => {
      await clickByText(roleButtonText, { optional: true, pauseAfterMs: 260 });
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 60 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('Username or Full Name'), name, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('9876543210'), phone, { fast: true, pauseAfterMs: 160 });
      await clickBySelector('button[type="submit"]', 850);
      await waitForCondition(
        `() => !document.querySelector('input[placeholder="Username or Full Name"]') || Boolean(document.getElementById('post-login-banking-modal-title'))`,
        8000
      );

      // If switched to SIGN_IN view, submit credentials to complete login
      const stillOnAuth = await cdp.evalJs(`Boolean(document.getElementById('veridex-password'))`);
      if (stillOnAuth) {
        await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 60, optional: true });
        await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 160 });
        await clickBySelector('button[type="submit"]', 750);
      }
      await waitForCondition(
        `() => Boolean(document.getElementById('post-login-banking-modal-title')) || Boolean(document.querySelector('[data-testid="mobile-morphing-nav-pill"]'))`,
        10000
      );
      await waitTransition(600);
    };

    const signInExisting = async (email, password) => {
      const onLanding = await cdp.evalJs(`Boolean(document.querySelector('[data-testid="launch-jury-speed-demo-btn"]'))`);
      if (onLanding) {
        await clickByText('Sign in', { selector: 'header button, button', optional: true, pauseAfterMs: 420 });
      }
      const isCreateMode = await cdp.evalJs(`Boolean(document.querySelector('input[placeholder="Username or Full Name"]'))`);
      if (isCreateMode) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 360 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 80 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 180 });
      await clickBySelector('button[type="submit"]', 600);
      await waitTransition(1100);
    };

    // Real Identities & UPI IDs specified for the Automated /brag-slim Run
    const runTag = String(Date.now()).slice(-4);
    const DEV_EMAIL = `yusuf.${runTag}@veridex.in`;
    const DEV_PASS = 'VeridexYusuf!2026';
    const DEV_NAME = 'Yusuf';
    const DEV_UPI = 'yusuff.a968-1@okhdfcbank';
    const DEV_BANK = '309488776655';
    const DEV_IFSC = 'HDFC0000240';
    const DEV_GITHUB = 'https://github.com/Mohamed-529';

    const CLIENT_EMAIL = `aabitha.${runTag}@veridex.in`;
    const CLIENT_PASS = 'VeridexAabitha!2026';
    const CLIENT_NAME = 'Aabitha';
    const CLIENT_UPI = 'aabithaansari2007@okhdfcbank';
    const CLIENT_BANK = '501009876543';
    const CLIENT_IFSC = 'HDFC0000104';

    const REAL_REPO = 'https://github.com/Mohamed-529/Veridex';
    const REAL_PR = 'https://github.com/Mohamed-529/Veridex/pull/1';
    const REAL_SHA = 'b9555d2e90ce';
    const MISMATCH_REPO = 'https://github.com/octocat/Hello-World';
    const MISMATCH_PR = 'https://github.com/octocat/Hello-World/pull/1';
    const MISMATCH_SHA = '7fd1a60b01f9';

    // =========================================================================
    // PRE-FLIGHT SETUP (OFF-CAMERA): Register Developer (Yusuf), complete his
    // post-login banking modal + developer profile with realistic photo & skills
    // so Client (Aabitha) sees him as ⭐ AI Recommended in Scene 6!
    // =========================================================================
    console.log('Pre-flight: Registering Developer (Yusuf) off-camera on 390x844 mobile...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(1200);
    await cdp.evalJs(`localStorage.clear(); sessionStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1200);

    await clickByText('Start Escrow', { pauseAfterMs: 480 });
    await registerFrictionless({
      roleButtonText: 'Developer (Building)',
      email: DEV_EMAIL,
      password: DEV_PASS,
      name: DEV_NAME,
      phone: '9876543210',
    });

    // Complete Yusuf's Post-Login Banking Modal off-camera
    const hasDevBankModal = await cdp.evalJs(`Boolean(document.getElementById('post-login-banking-modal-title'))`);
    if (hasDevBankModal) {
      await fillInput(byPlaceholder('yourname@okaxis'), DEV_UPI, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('9 to 18 digits'), DEV_BANK, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('HDFC0001234'), DEV_IFSC, { fast: true, pauseAfterMs: 100 });
      await clickByText('Save Banking Details', { selector: 'button', pauseAfterMs: 500 });
    }

    // Complete Yusuf's Developer Profile on /#/profile
    await cdp.evalJs(`window.location.hash = '#/profile'`);
    await sleep(900);
    await fillInput(byPlaceholder('Full-Stack & AI Systems Engineer'), 'Principal Full-Stack & Veridex Escrow Engineer', { fast: true, pauseAfterMs: 60, optional: true });
    await fillInput(byPlaceholder('₹950/hr'), '₹1,200/hr', { fast: true, pauseAfterMs: 60, optional: true });
    await fillInput(byPlaceholder('https://github.com/your-username'), DEV_GITHUB, { fast: true, pauseAfterMs: 60, optional: true });
    await fillInput(byPlaceholder('React, TypeScript, FastAPI, Python, SQLite'), 'React, TypeScript, FastAPI, SQLite, Node.js, Python, AI Agents, UPI Escrow, Dashboard, Payment', { fast: true, pauseAfterMs: 120, optional: true });
    await clickByText('Save Only', { selector: 'button', pauseAfterMs: 600, optional: true });
    await sleep(400);

    // Sign out Yusuf and reload clean Mobile Landing Page so Scene 1 starts crisp at 0:00
    await signOutMobile();
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(500);

    // =========================================================================
    // START STRICT 390x844 MOBILE SCREENCAST RECORDING (780x1688 @ 2x DPR)
    // =========================================================================
    captureStartMs = Date.now();
    recording = true;
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 90,
      maxWidth: OUT_WIDTH,
      maxHeight: OUT_HEIGHT,
      everyNthFrame: 1,
    });
    heartbeatTimer = setInterval(() => {
      void heartbeatCapture();
    }, 170);

    // =========================================================================
    // PART 1 (0:00 – 0:55 | 55s): LANDING PAGE + 3-STEP 45-SEC JURY WIZARD
    // =========================================================================

    // SCENE 1 (0:00 – 0:12): Mobile Landing Page (390x844)
    await startScene(1, 'Mobile Landing Page (390×844) — Minimal Hero, 3D Node Mesh & Scroll-Morphing Stage');
    await heartbeatCapture();
    await sleep(1600);

    // Scroll to 3D Verification Node Mesh & rotate slightly
    await scrollToSelector('canvas', 400);
    const canvasRect = await findElementRect(`() => document.querySelector('canvas')`);
    if (canvasRect) {
      await moveTo(canvasRect.x - 40, canvasRect.y, 200);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: Math.round(canvasRect.x - 40),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
      for (let step = 1; step <= 10; step++) {
        const nx = Math.round(canvasRect.x - 40 + step * 8);
        const ny = Math.round(canvasRect.y - Math.sin(step / 3) * 12);
        await cdp.evalJs(`window.__bragMove(${nx}, ${ny})`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nx, y: ny });
        await sleep(40);
      }
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: Math.round(canvasRect.x + 40),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
    }
    await sleep(700);

    // Scroll briefly through Cursor-style Left/Right Scroll-Morphing Stage & Automatic 3-Scenario Visual Theater
    await setCaption(1, '4-Stage Scroll-Morphing Walkthrough (01 Freeze Vault → 02 Git PR → 03 AI AST → 04 UPI)');
    await smoothScroll(520, 650);
    await sleep(1100);
    await smoothScroll(560, 650);
    await sleep(1100);

    // Scroll back up and tap ⚡ 45-Sec Jury Live Test
    await scrollTop();
    await setCaption(1, 'Tapping ⚡ 45-Sec Jury Live Test — Opens Sequential 3-Step Guided Wizard');
    await clickBySelector('[data-testid="launch-jury-speed-demo-btn"]', 700);
    await waitForElement(`() => document.querySelector('[data-testid="zero-login-proof-sandbox"]')`, 6000);
    await sleep(700);

    // SCENE 2 (0:12 – 0:24) [STEP 1 BLANK -> NEGATIVE TEST 0/3 MISMATCH]
    await startScene(2, 'Step 1 Starts Completely BLANK — Jury Enters Custom Project Requirements First', 'emerald');
    await sleep(1400);

    await setCaption(2, 'NEGATIVE TEST (0/3 Scope Mismatch): Entering Requirements + octocat/Hello-World', 'negative');
    await fillInput(`() => document.getElementById('jury-req-1')`, 'Multi-agent GitHub PR & commit verification engine', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-2')`, 'Deterministic settlement policy & human approval gate', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-3')`, 'Non-custodial INR UPI escrow hold & thermal receipt', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.querySelector('[data-testid="sandbox-repo-input"]')`, MISMATCH_REPO, { fast: true, pauseAfterMs: 160 });
    await clickBySelector('[data-testid="sandbox-audit-btn"]', 550);

    await waitForCondition(
      `() => {
        const v = document.querySelector('[data-testid="sandbox-audit-verdict"]');
        return Boolean(v && v.innerText.includes('0/3'));
      }`,
      20000
    );
    await sleep(900);

    // Ensure Step 3 Rejection Notice is visible
    await clickByText('View Rejection & Escrow Lock Notice', { selector: 'button', optional: true, pauseAfterMs: 450 });
    await setCaption(2, 'Step 3 Rejection Notice: ✗ Payout Rejected — ₹0.00 Released · 🔒 ESCROW BLOCKED', 'negative');
    await scrollToSelector('[data-testid="sandbox-receipt-locked"]', 550);
    await sleep(1600);

    // SCENE 3 (0:24 – 0:38) [NEGATIVE TEST 2/3 HALF-FINISHED]
    await startScene(3, 'Returning to Blank Step 1 — Testing 2/3 Half-Finished Delivery (Missing WebRTC Req #3)', 'negative');
    await scrollTop();
    await clickByText('Step 1: Enter New Requirements & Repo', { selector: 'button', pauseAfterMs: 500 });
    await sleep(700);

    await fillInput(`() => document.getElementById('jury-req-1')`, 'Multi-agent GitHub PR & commit verification engine', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-2')`, 'Deterministic settlement policy & human approval gate', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-3')`, 'Real-time WebRTC video conferencing room with screen recording', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.querySelector('[data-testid="sandbox-repo-input"]')`, REAL_REPO, { fast: true, pauseAfterMs: 160 });
    await clickBySelector('[data-testid="sandbox-audit-btn"]', 550);

    await waitForCondition(
      `() => {
        const v = document.querySelector('[data-testid="sandbox-audit-verdict"]');
        return Boolean(v && v.innerText.includes('2/3'));
      }`,
      20000
    );
    await sleep(900);

    await setCaption(3, 'Req #1 & #2 ✓ VERIFIED (EvidencePassportService.ts 1793L) · Req #3 ✗ MISSING → ₹0.00 Blocked', 'negative');
    await scrollToSelector('[data-testid="requirement-result-0"]', 500);
    await sleep(1100);
    await scrollToSelector('[data-testid="requirement-result-2"]', 550);
    await sleep(1500);

    // SCENE 4 (0:38 – 0:55) [POSITIVE TEST 3/3 VERIFIED -> LIVE UPI QR & RECEIPT]
    await startScene(4, 'POSITIVE TEST (3/3 Verified): Entering All 3 Matching Requirements + Mohamed-529/Veridex', 'emerald');
    await scrollTop();
    await clickByText('Step 1: Enter New Requirements & Repo', { selector: 'button', pauseAfterMs: 500 });
    await sleep(600);

    await fillInput(`() => document.getElementById('jury-req-1')`, 'Multi-agent GitHub PR & commit verification engine', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-2')`, 'Deterministic settlement policy & human approval gate', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.getElementById('jury-req-3')`, 'Non-custodial INR UPI escrow hold & thermal receipt', { fast: true, pauseAfterMs: 80 });
    await fillInput(`() => document.querySelector('[data-testid="sandbox-repo-input"]')`, REAL_REPO, { fast: true, pauseAfterMs: 160 });
    await clickBySelector('[data-testid="sandbox-audit-btn"]', 550);

    await waitForCondition(
      `() => Boolean(document.querySelector('[data-testid="sandbox-thermal-receipt"]'))`,
      22000
    );
    await sleep(800);

    await setCaption(4, '✓ 3/3 VERIFIED — Live Scannable NPCI UPI QR (yusuff.a968-1@okhdfcbank ⇄ aabithaansari2007@okhdfcbank)', 'emerald');
    await scrollToSelector('[data-testid="vault-upi-id"]', 550);
    await sleep(1500);

    await scrollToSelector('[data-testid="receipt-blur-video-toggle"]', 550);
    await setCaption(4, 'Animated Thermal Receipt (HOLD & RELEASE UTRs) — Tapping 🔒 Blur for Video Privacy', 'emerald');
    await sleep(1200);
    await clickBySelector('[data-testid="receipt-blur-video-toggle"]', 600);
    await sleep(1300);

    // =========================================================================
    // PART 2 (0:55 – 1:45 | 50s): FRICTIONLESS SIGN-UP -> POST-LOGIN BANKING
    // MODAL -> AI ENGINEER MATCH -> SINGLE UPI QR SCAN FREEZE
    // =========================================================================

    // SCENE 5 (0:55 – 1:10): Frictionless Sign-Up + Post-Login Banking Setup Modal
    await startScene(5, 'Frictionless Client Sign-Up (Aabitha) — Fast Registration Without Upfront Bank Fields', 'emerald');
    await scrollTop();
    await clickByText('Start Full Client/Developer Contract', { selector: 'button', pauseAfterMs: 650 });
    await sleep(450);

    await registerFrictionless({
      roleButtonText: 'Client (Hiring)',
      email: CLIENT_EMAIL,
      password: CLIENT_PASS,
      name: CLIENT_NAME,
      phone: '9840123456',
    });

    // Post-Login "Complete Your Escrow & UPI Coordinates" Modal pops up automatically!
    await setCaption(5, 'Post-Login Banking Modal — Catching Malformed UPI & IFSC Inline Before Saving', 'negative');
    await fillInput(byPlaceholder('yourname@okaxis'), 'invalid-upi-id', { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('9 to 18 digits'), CLIENT_BANK, { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('HDFC0001234'), 'BADIFSC99', { fast: true, pauseAfterMs: 140 });
    await clickByText('Save Banking Details', { selector: 'button', pauseAfterMs: 550 });
    await sleep(1200);

    await setCaption(5, 'Saving Valid Client Coordinates (aabithaansari2007@okhdfcbank · 501009876543 · HDFC0000104)', 'emerald');
    await fillInput(byPlaceholder('yourname@okaxis'), CLIENT_UPI, { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('HDFC0001234'), CLIENT_IFSC, { fast: true, pauseAfterMs: 140 });
    await clickByText('Save Banking Details', { selector: 'button', pauseAfterMs: 700 });
    await sleep(900);

    // SCENE 6 (1:10 – 1:28): Sequential Step 1 Scope -> Step 2 AI Recommended Engineer with Real Photos
    await startScene(6, 'Marketplace Step 1 — Step 2 Developer Cards Locked Until Project Scope Is Confirmed', 'emerald');
    await tapMobileNav('Directory');

    await scrollToSelector('[data-testid="step2-locked-banner"]', 450);
    await sleep(1000);
    await scrollTop();

    await fillInput(
      byPlaceholder('Describe the application or feature'),
      'Build a full-stack React TypeScript & Node.js Escrow Payment Verification & UPI Payout Ledger Dashboard with AI Agents and SQLite persistence',
      { fast: true, pauseAfterMs: 240 }
    );
    await clickByText('Generate Milestones & Budget', { pauseAfterMs: 800 });
    await clickByText('Confirm with Recommended Default Layers', { optional: true, pauseAfterMs: 750 });
    await sleep(700);

    await setCaption(6, 'Step 2 Unlocks — ⭐ AI Recommended Engineer (Yusuf) With Real Photo & ₹1 Live Budget', 'emerald');
    await clickByText('Set ₹1 Live Test', { pauseAfterMs: 650 });
    await sleep(700);

    const clickedYusuf = await clickByText('Yusuf', { selector: 'button', pauseAfterMs: 550, optional: true });
    if (!clickedYusuf) {
      await clickByText('Select', { selector: 'button', pauseAfterMs: 550, optional: true });
    }
    await sleep(550);
    await clickByText('Confirm & Finalize Contract', { selector: 'button', pauseAfterMs: 700 });
    await sleep(600);
    await clickByText('Yes, Finalize & Lock Contract', { selector: 'button', pauseAfterMs: 900 });
    await sleep(800);

    // SCENE 7 (1:28 – 1:45): Step 1 Pre-Work Freeze — The ONLY UPI QR Scan
    await startScene(7, 'Step 1 Pre-Work Escrow Freeze — THE ONLY UPI QR SCAN (yusuff.a968-1@okhdfcbank · ₹1.00)', 'emerald');
    const openedHold = await clickBySelector('[data-testid="marketplace-open-hold-modal-btn"]', 800, true);
    if (!openedHold) {
      await clickBySelector('[data-testid="marketplace-open-1inr-hold-modal-btn"]', 800, true);
    }
    await sleep(1500);

    // Negative check: reject 6-digit UTR
    await setCaption(7, 'NEGATIVE CHECK: Rejecting 6-Digit UTR (123456) — Strict 12-Digit NPCI UTR Enforced', 'negative');
    await fillInput(`() => document.querySelector('[data-testid="hold-utr-input"]')`, '123456', { fast: true, pauseAfterMs: 320 });
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 550, true);
    await sleep(1300);

    // Positive check: verify 12-digit Live Bank UTR & Lock ₹1.00 in Vault
    await setCaption(7, '✓ Live 12-Digit Hold UTR Verified → ₹1.00 Frozen in Veridex Escrow Vault', 'emerald');
    await clickBySelector('[data-testid="simulate-hold-demo-btn"]', 800);
    await sleep(850);
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 950);
    await sleep(1400);

    // =========================================================================
    // PART 3 (1:45 – 2:25 | 40s): DEVELOPER PROFILE PHOTO & BANKING ->
    // STAGE 1 DELIVERY -> STAGE 2 AI AUDIT (NEGATIVE -> POSITIVE) + LIVE CHAT
    // =========================================================================

    // SCENE 8 (1:45 – 2:00): Developer Profile Photo & Banking -> Stage 1 Delivery
    await startScene(8, 'Developer (Yusuf) Profile — Photo Avatar, Skills & Saved Payout UPI (yusuff.a968-1@okhdfcbank)', 'emerald');
    await signOutMobile();
    await signInExisting(DEV_EMAIL, DEV_PASS);

    await cdp.evalJs(`window.location.hash = '#/profile'`);
    await sleep(1300);
    await smoothScroll(260, 500);
    await sleep(1100);

    await setCaption(8, 'Stage 1 Delivery — Escrow Frozen (₹1.00) · Catching Invalid URL Before Submitting Repo', 'negative');
    await tapMobileNav('Deliver');
    await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 600 });
    await sleep(500);

    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, 'not-a-valid-github-url', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, 'abc', { fast: true, pauseAfterMs: 220 });
    await sleep(1000);

    // Submit octocat/Hello-World first for Negative Stage 2 AI Audit
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, MISMATCH_REPO, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, MISMATCH_PR, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, MISMATCH_SHA, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'main', { fast: true, pauseAfterMs: 70 });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Initial test submission against octocat/Hello-World repository to test AI scope gate.',
      { fast: true, pauseAfterMs: 160 }
    );
    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 800 });
    await sleep(550);

    // SCENE 9 (2:00 – 2:12): Negative Stage 2 AI Audit
    await startScene(9, 'Stage 2 AI Deep Code Audit on octocat/Hello-World → VERDICT: FAIL · ₹0.00 PERMITTED', 'negative');
    await clickByText('Run AI Evaluation', { optional: true, pauseAfterMs: 650 });
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('FAIL') || document.body.innerText.includes('₹0.00'))`,
      22000
    );
    await sleep(1000);

    await setCaption(9, '✗ Scope Mismatch Flagged Across All 3 Visual Status Cards — Stage 3 Payout Locked', 'negative');
    await smoothScroll(260, 520);
    await sleep(1800);

    // SCENE 10 (2:12 – 2:25): Positive Stage 2 AI Audit + WhatsApp-Style Live Project Chat
    await startScene(10, 'Resubmitting Matching Repo (Mohamed-529/Veridex · commit b9555d2) & Re-Running AI Audit', 'emerald');
    await scrollTop();
    await clickByText('Deliver', { selector: 'div[aria-label="Mobile Stage Switcher"] button', optional: true, pauseAfterMs: 500 });
    await sleep(450);

    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, REAL_REPO, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, REAL_PR, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, REAL_SHA, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'main', { fast: true, pauseAfterMs: 70 });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Delivered complete Veridex Escrow Verification & Payout Ledger implementation on Mohamed-529/Veridex PR #1 (commit b9555d2).',
      { fast: true, pauseAfterMs: 150 }
    );
    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 800 });
    await sleep(550);

    const ranPos = await clickByText('Re-Run AI Evaluation', { optional: true, pauseAfterMs: 600 });
    if (!ranPos) {
      await clickByText('Run AI Evaluation', { optional: true, pauseAfterMs: 600 });
    }
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('PASS') || document.body.innerText.includes('100%'))`,
      24000
    );
    await sleep(1000);

    await setCaption(10, '✓ All 3 Status Cards Green (100% Eligible) + Opening Compact 48×48px Live Project Chat', 'emerald');
    await clickBySelector('[data-testid="live-chat-floating-launcher"]', 650, true);
    await sleep(700);
    await fillInput(
      byPlaceholder('Type a message'),
      'Stage 2 AI code audit passed 100% on commit b9555d2. Ready for your 1-click UPI release!',
      { fast: true, pauseAfterMs: 180, optional: true }
    );
    await clickBySelector('div[role="dialog"][aria-label="Project Live Chat"] button[type="submit"]', 650, true);
    await sleep(1100);
    await clickBySelector('div[role="dialog"][aria-label="Project Live Chat"] button[aria-label="Close chat"]', 550, true);
    await sleep(700);

    // =========================================================================
    // PART 4 (2:25 – 3:00 | 35s): STAGE 3 ONE-CLICK AUTO-RELEASE (NO 2ND QR!)
    // + BILATERAL EXCHANGE LEDGER, THERMAL RECEIPT & VIDEO BLUR TOGGLE
    // =========================================================================

    // SCENE 11 (2:25 – 2:42): Stage 3 One-Click Automatic Vault-to-Developer Disbursement (No 2nd QR Modal!)
    await startScene(11, 'Stage 3 Client Sign-Off (Aabitha) — Bilateral Payer & Payee Banking Summary Verified', 'emerald');
    await signOutMobile();
    await signInExisting(CLIENT_EMAIL, CLIENT_PASS);
    await tapMobileNav('Escrow');

    await clickByText('Sign-Off', { selector: 'div[aria-label="Mobile Stage Switcher"] button', optional: true, pauseAfterMs: 600 });
    await sleep(900);

    await fillInput(
      `() => document.querySelector('textarea[placeholder*="rationale"], input[placeholder*="rationale"]')`,
      'Stage 2 AI deep code audit passed 100% on Mohamed-529/Veridex commit b9555d2. Executing 1-click automatic vault release to Yusuf.',
      { fast: true, pauseAfterMs: 240, optional: true }
    );
    await sleep(900);

    await setCaption(11, 'Tapping ⚡ One-Click Approve & Release → Instant Vault-to-Developer UPI Credit (No 2nd QR!)', 'emerald');
    const clickedOneClickRelease = await clickBySelector('[data-testid="stage3-approve-and-open-release-btn"]', 1000, true);
    if (!clickedOneClickRelease) {
      await clickByText('One-Click Approve & Release', { selector: 'button', optional: true, pauseAfterMs: 1000 });
    }
    await waitForCondition(
      `() => document.body.innerText.includes('45-Day Support Active') || document.body.innerText.includes('PAYMENT EXCHANGED & CREDITED') || document.body.innerText.includes('Unlocked Source Code')`,
      12000
    );
    await sleep(1500);

    // SCENE 12 (2:42 – 3:00): Bilateral Exchange Ledger, Thermal Receipt, Video Blur Toggle & 45-Day Warranty
    await startScene(12, 'Stage 4 SETTLED — Bilateral UPI / IMPS Exchange Ledger (Client Debit → Vault → Dev Credit)', 'emerald');
    await scrollToSelector('[data-testid="bilateral-exchange-ledger"]', 600);
    await sleep(1600);

    await setCaption(12, 'Animated Thermal Receipt (Client & Dev UPI/Bank/IFSC + Hold & Release UTRs) & Video Blur', 'emerald');
    await scrollToSelector('[data-testid="receipt-blur-video-toggle"]', 600);
    await sleep(1300);
    await clickBySelector('[data-testid="receipt-blur-video-toggle"]', 700, true);
    await sleep(1800);

    await scrollToSelector('[data-testid="bilateral-exchange-ledger"]', 550);
    await setCaption(12, '✓ PAYMENT EXCHANGED & CREDITED · 🔓 Source Code (.ZIP) Unlocked · 🛡️ 45-Day Support Active', 'emerald');
    await sleep(1800);

    // Clean Mobile Vertical Outro Card (final 2.4 seconds of Scene 12)
    await cdp.evalJs(`window.__bragHideOverlay(true)`);
    await cdp.evalJs(`(() => {
      const outro = document.createElement('div');
      outro.id = 'veridex-brag-outro';
      outro.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:2147483640',
        'background:radial-gradient(circle at 50% 30%, #1E293B 0%, #0F172A 65%, #020617 100%)',
        'display:flex',
        'flex-direction:column',
        'align-items:center',
        'justify-content:center',
        'text-align:center',
        'padding:32px 24px',
        'color:#FFFFFF',
        'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
        'opacity:0',
        'transition:opacity 550ms ease'
      ].join(';');
      outro.innerHTML = \`
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:18px;">
          <div style="width:10px;height:10px;border-radius:9999px;background:#10B981;box-shadow:0 0 18px rgba(16,185,129,0.8);"></div>
          <span style="font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#6EE7B7;font-weight:700;">
            AUTONOMOUS SOFTWARE ESCROW
          </span>
        </div>
        <h1 style="font-size:52px;font-weight:800;letter-spacing:-0.04em;margin:0 0 14px 0;color:#FFFFFF;line-height:1;">
          VERIDEX
        </h1>
        <p style="font-size:15px;color:#CBD5E1;max-width:320px;margin:0 0 28px 0;line-height:1.5;font-weight:400;">
          3-Step Jury Live Wizard &bull; Single QR Vault Freeze &bull; 1-Click Auto Developer UPI Release
        </p>
        <div style="display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:300px;">
          <div style="width:100%;padding:13px 20px;border-radius:14px;background:#10B981;color:#022C22;font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:800;box-shadow:0 12px 30px rgba(16,185,129,0.35);">
            veridex.embarko.app
          </div>
          <div style="width:100%;padding:11px 20px;border-radius:14px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#F8FAFC;font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700;">
            390×844 Mobile-First &bull; #DeployWithEmbarko
          </div>
        </div>
      \`;
      document.body.appendChild(outro);
      requestAnimationFrame(() => {
        outro.style.opacity = '1';
      });
    })()`);
    await sleep(2400);

    // Finalize Scene 12 end timestamp
    sceneBounds[12].endMs = Date.now() - captureStartMs;
    await heartbeatCapture();

    // Stop recording
    recording = false;
    clearInterval(heartbeatTimer);
    await cdp.send('Page.stopScreencast');
    cdp.ws.close();

    console.log(`Captured ${frames.length} raw frames across 12 scenes in ${(sceneBounds[12].endMs / 1000).toFixed(1)}s.`);
    for (const s of SCENE_TARGETS) {
      const b = sceneBounds[s.id];
      const dur = b ? ((b.endMs - b.startMs) / 1000).toFixed(2) : '0';
      const count = frames.filter((f) => f.sceneId === s.id).length;
      console.log(`  Scene ${String(s.id).padStart(2, ' ')}: raw=${dur}s -> target=${s.end - s.start}s (${count} frames)`);
    }

    // Build ZERO-DRIFT precision FFmpeg concat file: exact 180.000s total duration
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

    console.log(`Encoding ${OUT_WIDTH}x${OUT_HEIGHT} (390x844 @ 2x) @ ${FPS}fps H.264 MP4 (${TOTAL_SEC}.00s) with FFmpeg...`);
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${concatFile}" -vf "scale=${OUT_WIDTH}:${OUT_HEIGHT}:flags=lanczos,fps=${FPS}" -t ${TOTAL_SEC} -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -movflags +faststart "${OUT_BRAG}"`,
      { stdio: 'inherit' }
    );

    fs.copyFileSync(OUT_BRAG, OUT_PUBLIC);
    const stat = fs.statSync(OUT_BRAG);
    console.log(`\n✓ Video exported (${(stat.size / (1024 * 1024)).toFixed(2)} MB):\n  - ${OUT_BRAG}\n  - ${OUT_PUBLIC}`);

    const probe = execSync(
      `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of default=noprint_wrappers=1 "${OUT_BRAG}"`
    ).toString();
    console.log('\nFFprobe verification:\n' + probe);
  } finally {
    try {
      chrome.kill('SIGKILL');
    } catch {
      // ignore
    }
    await sleep(300);
    try {
      fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
    } catch {
      // ignore
    }
    try {
      fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error('Recording failed:', err);
  process.exit(1);
});

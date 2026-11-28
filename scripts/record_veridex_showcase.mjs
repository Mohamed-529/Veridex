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

const FRAMES_DIR = '/tmp/veridex-brag-frames';
const PROFILE_DIR = '/tmp/veridex-brag-profile';
const OUT_BRAG = path.resolve('brag-output/brag.mp4');
const OUT_PUBLIC = path.resolve('public/brag.mp4');

// Exact 13-scene / 4-act 180-second (3-minute) mobile storyboard (Total = 180.00s)
const SCENE_TARGETS = [
  { id: 1,  start: 0,   end: 10,  label: 'ACT 1 · S1 (0:00–0:10) · MOBILE HERO & 3D MESH' },
  { id: 2,  start: 10,  end: 22,  label: 'ACT 1 · S2 (0:10–0:22) · NEGATIVE: 0/3 BLOCKED' },
  { id: 3,  start: 22,  end: 35,  label: 'ACT 1 · S3 (0:22–0:35) · NEGATIVE: 2/3 BLOCKED' },
  { id: 4,  start: 35,  end: 50,  label: 'ACT 1 · S4 (0:35–0:50) · POSITIVE: 3/3 RECEIPT' },
  { id: 5,  start: 50,  end: 65,  label: 'ACT 2 · S5 (0:50–1:05) · BANKING VALIDATION' },
  { id: 6,  start: 65,  end: 78,  label: 'ACT 2 · S6 (1:05–1:18) · SCOPE & MATCH' },
  { id: 7,  start: 78,  end: 90,  label: 'ACT 2 · S7 (1:18–1:30) · VAULT HOLD FREEZE' },
  { id: 8,  start: 90,  end: 102, label: 'ACT 3 · S8 (1:30–1:42) · DEV STAGE 1 DELIVERY' },
  { id: 9,  start: 102, end: 118, label: 'ACT 3 · S9 (1:42–1:58) · NEGATIVE AI AUDIT' },
  { id: 10, start: 118, end: 135, label: 'ACT 3 · S10 (1:58–2:15) · POSITIVE AI AUDIT' },
  { id: 11, start: 135, end: 148, label: 'ACT 4 · S11 (2:15–2:28) · STAGE 3 SIGN-OFF' },
  { id: 12, start: 148, end: 165, label: 'ACT 4 · S12 (2:28–2:45) · BILATERAL RELEASE' },
  { id: 13, start: 165, end: 180, label: 'ACT 4 · S13 (2:45–3:00) · UNLOCK & LEDGER' },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

// Persistent mobile-optimized overlay injected on every document load:
// - Tactile touch-dot indicator + emerald tap ripple
// - Compact top-pinned floating caption bar (never obscures mobile bottom-sheet modals or thumb-zone nav)
const OVERLAY_INIT_SCRIPT = `
(() => {
  if (window.__bragOverlayInstalled) return;
  window.__bragOverlayInstalled = true;

  window.__bragState = window.__bragState || {
    x: 195,
    y: 420,
    sceneTag: 'ACT 1 · S1 (0:00–0:10) · MOBILE HERO & 3D MESH',
    caption: 'Veridex 390×844 Mobile Walkthrough — Negative & Positive Escrow Proof',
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
      const tag = SCENE_TARGETS[sceneNum - 1]?.label || `SCENE ${sceneNum} / 13`;
      await cdp.evalJs(`window.__bragCaption(${JSON.stringify(tag)}, ${JSON.stringify(text)}, ${JSON.stringify(tone)})`);
    };

    const startScene = async (sceneNum, captionText, tone = 'emerald') => {
      const now = Date.now() - captureStartMs;
      if (sceneNum > 1 && sceneBounds[sceneNum - 1] && sceneBounds[sceneNum - 1].endMs == null) {
        sceneBounds[sceneNum - 1].endMs = now;
      }
      currentSceneId = sceneNum;
      sceneBounds[sceneNum] = { startMs: now, endMs: null };
      console.log(`>>> [Scene ${sceneNum}/13] ${captionText} (@ ${(now / 1000).toFixed(1)}s)`);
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

    // Scroll any ancestor scroll container OR window so mobile bottom-sheet modals also scroll cleanly!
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

    // Mobile-safe sign-out (clicks the compact avatar dropdown button containing "▾" in <header>)
    const signOutMobile = async () => {
      await scrollTop();
      const clickedDropdown = await clickByText('▾', { selector: 'header button', pauseAfterMs: 360, optional: true });
      if (!clickedDropdown) {
        await clickBySelector('header button', 360, true);
      }
      await clickByText('Sign Out', { selector: 'button', pauseAfterMs: 560 });
    };

    // Mobile-safe bottom navigation tab click
    const tapMobileNav = async (label) => {
      await clickByText(label, {
        selector: 'nav[aria-label="Mobile Workflow Navigation"] a',
        pauseAfterMs: 420,
      });
      await waitTransition(1100);
    };

    const registerAndSignIn = async ({ roleButtonText, email, password, name, phone, upi, bank, ifsc }) => {
      await clickByText(roleButtonText, { optional: true, pauseAfterMs: 260 });
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 60 });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('Username or Full Name'), name, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('9876543210'), phone, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('yourname@okaxis'), upi, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('9–18 digits'), bank, { fast: true, pauseAfterMs: 60 });
      await fillInput(byPlaceholder('HDFC0001234'), ifsc, { fast: true, pauseAfterMs: 180 });
      await clickBySelector('button[type="submit"]', 700);
      await sleep(450);

      const stillOnCreate = await cdp.evalJs(`document.body.innerText.includes('already exists')`);
      if (stillOnCreate) {
        await clickByText('Sign in', { selector: 'button', optional: true, pauseAfterMs: 340 });
      }
      await fillInput(`() => document.getElementById('veridex-email')`, email, { fast: true, pauseAfterMs: 60, optional: true });
      await fillInput(`() => document.getElementById('veridex-password')`, password, { fast: true, pauseAfterMs: 160 });
      await clickBySelector('button[type="submit"]', 600);
      await waitTransition(1250);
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
      await waitTransition(1250);
    };

    // Real Identities & UPI IDs specified for the Automated /brag-slim Run
    const runTag = String(Date.now()).slice(-4);
    const DEV_EMAIL = `yusuf.${runTag}@veridex.in`;
    const DEV_PASS = 'VeridexYusuf!2026';
    const DEV_NAME = 'Yusuf';
    const DEV_UPI = 'yusuff.a968-1@okhdfcbank';
    const DEV_GITHUB = 'https://github.com/Mohamed-529';

    const CLIENT_EMAIL = `aabitha.${runTag}@veridex.in`;
    const CLIENT_PASS = 'VeridexAabitha!2026';
    const CLIENT_NAME = 'Aabitha';
    const CLIENT_UPI = 'aabithaansari2007@okhdfcbank';

    const REAL_REPO = 'https://github.com/Mohamed-529/Veridex';
    const REAL_PR = 'https://github.com/Mohamed-529/Veridex/pull/1';
    const REAL_SHA = '3e4e90ce6cee';
    const MISMATCH_REPO = 'https://github.com/octocat/Hello-World';
    const MISMATCH_PR = 'https://github.com/octocat/Hello-World/pull/1';
    const MISMATCH_SHA = '7fd1a60b01f9';

    // =========================================================================
    // PRE-FLIGHT SETUP (OFF-CAMERA): Register Developer (Yusuf) & publish his
    // Developer Directory portfolio so Client (Aabitha) can hire him in Scene 6.
    // Client (Aabitha) is intentionally NOT registered yet so Scene 5 records
    // live Indian banking onboarding + negative IFSC/UPI validation on camera!
    // =========================================================================
    console.log('Pre-flight: Registering Developer (Yusuf) off-camera on 390x844 mobile...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(1200);
    await cdp.evalJs(`localStorage.clear(); sessionStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1200);

    await clickByText('Start Escrow', { pauseAfterMs: 480 });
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

    await fillInput(byPlaceholder('Full-Stack React Native'), 'Principal Full-Stack & Veridex Escrow Engineer', { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('₹950/hr'), '₹1,200/hr', { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('4+ Years'), '6+ Years', { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('Chennai, India'), 'Chennai, India', { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('https://github.com/your-username'), DEV_GITHUB, { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('React Native, TypeScript'), 'React, TypeScript, Node.js, UPI Escrow, SQLite, AI Agents', { fast: true, pauseAfterMs: 60 });
    await fillInput(byPlaceholder('Summarize your engineering'), 'Building auditable software escrow systems, GitHub PR verification engines, and INR UPI settlement flows.', { fast: true, pauseAfterMs: 160 });
    await clickByText('Save & Publish Profile', { selector: 'button[type="submit"], button', pauseAfterMs: 650 });
    await sleep(450);

    // Sign out Yusuf and reload clean Mobile Landing Page so Scene 1 starts crisp at 0:00
    await signOutMobile();
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(450);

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
    // ACT 1 (0:00 – 0:50 | 50s): THE 45-SECOND JURY SPEED DEMO
    // =========================================================================

    // SCENE 1 (0:00 – 0:10): Mobile Landing Page (390x844)
    await startScene(1, 'Mobile Landing Page (390×844) — Minimal Kinetic Hero & Interactive 3D Node Mesh');
    await heartbeatCapture();
    await sleep(2300);

    // Scroll gently to showcase 3D Verification Node Mesh & drag-rotate on mobile
    await scrollToSelector('canvas', 450);
    const canvasRect = await findElementRect(`() => document.querySelector('canvas')`);
    if (canvasRect) {
      await moveTo(canvasRect.x - 45, canvasRect.y, 240);
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: Math.round(canvasRect.x - 45),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
      for (let step = 1; step <= 14; step++) {
        const nx = Math.round(canvasRect.x - 45 + step * 7);
        const ny = Math.round(canvasRect.y - Math.sin(step / 4) * 14);
        await cdp.evalJs(`window.__bragMove(${nx}, ${ny})`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nx, y: ny });
        await sleep(45);
      }
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: Math.round(canvasRect.x + 53),
        y: Math.round(canvasRect.y),
        button: 'left',
        clickCount: 1,
      });
    }
    await sleep(900);

    await setCaption(1, 'Tapping ⚡ 45-Sec Jury Live Test — Zero-Login Live GitHub Audit & Instant Receipt');
    await clickBySelector('[data-testid="launch-jury-speed-demo-btn"]', 700);
    await waitForElement(`() => document.querySelector('[data-testid="zero-login-proof-sandbox"]')`, 6000);
    await sleep(700);

    // SCENE 2 (0:10 – 0:22) [NEGATIVE TEST 1 — 0/3 Complete Scope Mismatch]
    await startScene(2, 'NEGATIVE TEST 1 (0/3 Scope Mismatch): Testing octocat/Hello-World → Must Block ₹0.00', 'negative');
    await clickBySelector('[data-testid="sandbox-chip-mismatch"]', 550);
    await waitForCondition(
      `() => {
        const v = document.querySelector('[data-testid="sandbox-audit-verdict"]');
        return Boolean(v && v.innerText.includes('0/3'));
      }`,
      20000
    );
    await sleep(900);

    await setCaption(2, '✗ PAYOUT BLOCKED (₹0.00 PERMITTED) — 0/3 Requirements Verified · 0 Source Files', 'negative');
    await scrollToSelector('[data-testid="sandbox-audit-verdict"]', 650);
    await sleep(1600);
    await scrollToSelector('[data-testid="sandbox-failure-keypoints"]', 600);
    await sleep(1500);
    await scrollToSelector('[data-testid="sandbox-receipt-locked"]', 600);
    await setCaption(2, '🔒 Receipt Locked — ₹0.00 Released Until Every Requirement Is Verified In Code', 'negative');
    await sleep(1600);

    // SCENE 3 (0:22 – 0:35) [NEGATIVE TEST 2 — 2/3 Half-Finished / Partial Match]
    await startScene(3, 'NEGATIVE TEST 2 (2/3 Half-Finished): Req 1 & 2 Pass, Missing WebRTC Req 3 → Blocked', 'negative');
    await scrollTop();
    await clickBySelector('[data-testid="sandbox-chip-partial"]', 550);
    await waitForCondition(
      `() => {
        const v = document.querySelector('[data-testid="sandbox-audit-verdict"]');
        return Boolean(v && v.innerText.includes('2/3'));
      }`,
      20000
    );
    await sleep(900);

    await scrollToSelector('[data-testid="sandbox-audit-verdict"]', 600);
    await setCaption(3, '✗ PAYOUT BLOCKED (₹0.00) — 2/3 Pass Is Not Enough (100% Completion Required)', 'negative');
    await sleep(1400);
    await scrollToSelector('[data-testid="requirement-result-0"]', 550);
    await sleep(1200);
    await scrollToSelector('[data-testid="requirement-result-2"]', 600);
    await setCaption(3, 'Req 3 (WebRTC Video Room) ✗ FAILED / MISSING IN CODE — Escrow Stays Locked', 'negative');
    await sleep(1800);

    // SCENE 4 (0:35 – 0:50) [POSITIVE TEST — 3/3 Working Match & Instant Receipt]
    await startScene(4, 'POSITIVE TEST (3/3 Working Match): Inspecting Mohamed-529/Veridex Real Source Files', 'emerald');
    await scrollTop();
    await clickBySelector('[data-testid="sandbox-chip-valid"]', 550);
    await waitForCondition(
      `() => Boolean(document.querySelector('[data-testid="sandbox-thermal-receipt"]'))`,
      20000
    );
    await sleep(900);

    await scrollToSelector('[data-testid="sandbox-audit-verdict"]', 600);
    await setCaption(4, '✓ 3/3 REQUIREMENTS & WORKFLOWS VERIFIED (100% MATCH) — ESCROW PAYOUT RELEASED', 'emerald');
    await sleep(1500);

    await scrollToSelector('[data-testid="vault-upi-id"]', 600);
    await setCaption(4, '0ms Native SVG UPI QR (yusuff.a968-1@okhdfcbank) + Open GPay / PhonePe (₹1.00)', 'emerald');
    await sleep(1800);

    await scrollToSelector('[data-testid="receipt-blur-video-toggle"]', 600);
    await setCaption(4, 'Thermal Settlement Receipt (HOLD & RELEASE UTRs) — Tapping 🔒 Blur for Video Privacy', 'emerald');
    await sleep(1400);
    await clickBySelector('[data-testid="receipt-blur-video-toggle"]', 650);
    await sleep(1800);

    // =========================================================================
    // ACT 2 (0:50 – 1:30 | 40s): ONBOARDING + PRE-WORK INR ESCROW FREEZE
    // =========================================================================

    // SCENE 5 (0:50 – 1:05): Full Sign-Up & Mandatory Indian Banking Onboarding (Negative -> Positive)
    await startScene(5, 'Full Client Onboarding — Mandatory Indian UPI, Bank Account & IFSC Verification', 'emerald');
    await scrollTop();
    await clickByText('Start Full Client/Developer Contract', { selector: 'button', pauseAfterMs: 650 });
    await sleep(500);

    await clickByText('Client (Hiring)', { optional: true, pauseAfterMs: 260 });
    await fillInput(`() => document.getElementById('veridex-email')`, CLIENT_EMAIL, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.getElementById('veridex-password')`, CLIENT_PASS, { fast: true, pauseAfterMs: 70 });
    await fillInput(byPlaceholder('Username or Full Name'), CLIENT_NAME, { fast: true, pauseAfterMs: 70 });
    await fillInput(byPlaceholder('9876543210'), '9840123456', { fast: true, pauseAfterMs: 70 });

    // NEGATIVE VALIDATION FIRST: Invalid UPI + Invalid IFSC
    await setCaption(5, 'NEGATIVE CHECK: Catching Malformed UPI ID & Invalid IFSC Code Inline Before Sign-Up', 'negative');
    await fillInput(byPlaceholder('yourname@okaxis'), 'invalid-upi-id', { fast: true, pauseAfterMs: 120 });
    await fillInput(byPlaceholder('9–18 digits'), '55001122334499', { fast: true, pauseAfterMs: 80 });
    await fillInput(byPlaceholder('HDFC0001234'), 'BADIFSC99', { fast: true, pauseAfterMs: 200 });
    await clickBySelector('button[type="submit"]', 650);
    await sleep(1800);

    // POSITIVE FIX: Valid Client UPI + HDFC IFSC
    await setCaption(5, 'POSITIVE FIX: Valid Client Banking (aabithaansari2007@okhdfcbank · HDFC0000412)', 'emerald');
    await fillInput(byPlaceholder('yourname@okaxis'), CLIENT_UPI, { fast: true, pauseAfterMs: 100 });
    await fillInput(byPlaceholder('HDFC0001234'), 'HDFC0000412', { fast: true, pauseAfterMs: 200 });
    await clickBySelector('button[type="submit"]', 700);
    await sleep(450);

    // Sign in with newly created Client account
    await fillInput(`() => document.getElementById('veridex-email')`, CLIENT_EMAIL, { fast: true, pauseAfterMs: 60, optional: true });
    await fillInput(`() => document.getElementById('veridex-password')`, CLIENT_PASS, { fast: true, pauseAfterMs: 180 });
    await clickBySelector('button[type="submit"]', 650);
    await waitTransition(1300);

    // SCENE 6 (1:05 – 1:18): Client Marketplace & Scope Confirmation on Mobile
    await startScene(6, 'Mobile Marketplace — AI Milestone Scoping, ₹1 Live Test Budget & Developer Match', 'emerald');
    await tapMobileNav('Directory');

    await fillInput(
      byPlaceholder('Describe the application or feature'),
      'Build a full-stack Escrow Payment Verification & Payout Ledger Dashboard with Frontend UI, Backend API, Database schema, AI Audit Agent, and Security Deployment',
      { fast: true, pauseAfterMs: 280 }
    );
    await clickByText('Generate Milestones & Budget', { pauseAfterMs: 850 });
    await clickByText('Confirm with Recommended Default Layers', { optional: true, pauseAfterMs: 800 });
    await sleep(900);

    await setCaption(6, 'Setting ₹1 Live Escrow Test & Assigning Verified Developer Yusuf', 'emerald');
    await clickByText('Set ₹1 Live Test', { pauseAfterMs: 700 });
    await sleep(800);

    const clickedYusuf = await clickByText('Yusuf', { selector: 'button', pauseAfterMs: 550, optional: true });
    if (!clickedYusuf) {
      await clickByText('Select Developer', { selector: 'button', pauseAfterMs: 550, optional: true });
    }
    await sleep(600);
    await clickByText('Confirm & Finalize Contract', { selector: 'button', pauseAfterMs: 750 });
    await sleep(700);
    await clickByText('Yes, Finalize & Lock Contract', { selector: 'button', pauseAfterMs: 950 });
    await sleep(900);

    // SCENE 7 (1:18 – 1:30): Pre-Work Money Freeze (Mobile Bottom-Sheet Modal + Negative UTR -> Valid 12-Digit UTR)
    await startScene(7, 'Pre-Work Escrow Freeze — Mobile Bottom-Sheet Vault QR (yusuff.a968-1@okhdfcbank)', 'emerald');
    const openedHold = await clickBySelector('[data-testid="marketplace-open-hold-modal-btn"]', 850, true);
    if (!openedHold) {
      await clickBySelector('[data-testid="marketplace-open-1inr-hold-modal-btn"]', 850, true);
    }
    await sleep(1700);

    // NEGATIVE CHECK: Enter <12 digits UTR
    await setCaption(7, 'NEGATIVE CHECK: Rejecting Short (<12-Digit) UTR Before Vault Lock Can Proceed', 'negative');
    await fillInput(`() => document.querySelector('[data-testid="hold-utr-input"]')`, '123456', { fast: true, pauseAfterMs: 350 });
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 550, true);
    await sleep(1500);

    // POSITIVE FIX: Simulate Hold (Demo Mode) -> 12-digit UTR -> Confirm & Freeze
    await setCaption(7, 'POSITIVE FIX: Valid 12-Digit Hold UTR Confirmed → 29-Day Escrow Frozen In Vault', 'emerald');
    await clickBySelector('[data-testid="simulate-hold-demo-btn"]', 900);
    await sleep(900);
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 1000);
    await sleep(1600);

    // =========================================================================
    // ACT 3 (1:30 – 2:15 | 45s): DEVELOPER STAGE 1 & STAGE 2 AI AUDIT (NEG -> POS)
    // =========================================================================

    // SCENE 8 (1:30 – 1:42): Developer Mobile Workspace (Stage 1 Validation -> Mismatched Submission)
    await startScene(8, 'Developer Workspace (Yusuf) — Vault Funds Verified, Accepting Contract On Mobile', 'emerald');
    await signOutMobile();
    await signInExisting(DEV_EMAIL, DEV_PASS);

    const acceptedHome = await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 650 });
    await tapMobileNav('Deliver');
    if (!acceptedHome) {
      await clickByText('Accept Contract & Start', { optional: true, pauseAfterMs: 650 });
    }
    await sleep(600);

    // NEGATIVE VALIDATION: Malformed repo URL & short Commit SHA
    await setCaption(8, 'NEGATIVE CHECK: Stage 1 Inline Validation Rejects Malformed Repo URL & Short SHA', 'negative');
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, 'not-a-valid-github-url', { fast: true, pauseAfterMs: 90 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, 'abc', { fast: true, pauseAfterMs: 250 });
    await sleep(1400);

    // Submit mismatched public repo (octocat/Hello-World) to demonstrate Negative Stage 2 AI Audit in Scene 9
    await setCaption(8, 'Submitting Mismatched Repo (octocat/Hello-World) To Prove Zero-Tolerance AI Gate', 'negative');
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, MISMATCH_REPO, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, MISMATCH_PR, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, MISMATCH_SHA, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'master', { fast: true, pauseAfterMs: 70 });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Testing mismatched repository submission against strict Veridex AI code gate.',
      { fast: true, pauseAfterMs: 200 }
    );
    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 850 });
    await sleep(700);

    // SCENE 9 (1:42 – 1:58) [NEGATIVE AI AUDIT]: Stage 2 Tri-Agent Flags Mismatch & Blocks Payout
    await startScene(9, 'NEGATIVE AI AUDIT (Stage 2): Running Tri-Agent Deep Code Check On octocat/Hello-World', 'negative');
    const ranNeg = await clickByText('Run AI Evaluation', { optional: true, pauseAfterMs: 650 });
    if (!ranNeg) {
      await clickByText('Re-Run AI Evaluation', { optional: true, pauseAfterMs: 650 });
    }
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('Return to Stage 1') || document.body.innerText.includes('REJECT') || document.body.innerText.includes('FAIL'))`,
      22000
    );
    await sleep(1400);

    await setCaption(9, '✗ FAIL (₹0.00 Permitted) — Evidence, Risk & Policy Agents Block Stage 3 Payout', 'negative');
    await smoothScroll(240, 600);
    await sleep(2200);
    await smoothScroll(260, 600);
    await setCaption(9, '🔒 Stage 3 Client Approval Locked — Mismatched Repository Cannot Unlock Escrow', 'negative');
    await sleep(2400);

    // SCENE 10 (1:58 – 2:15) [POSITIVE AI AUDIT]: Re-submit Mohamed-529/Veridex -> 3 Green Cards + Raw Logs
    await startScene(10, 'POSITIVE AI AUDIT: Returning To Stage 1 & Submitting Complete Mohamed-529/Veridex', 'emerald');
    const clickedReturn = await clickByText('Return to Stage 1', { optional: true, pauseAfterMs: 600 });
    if (!clickedReturn) {
      await clickByText('Deliver', { selector: 'div[aria-label="Mobile Stage Switcher"] button', pauseAfterMs: 600 });
    }
    await sleep(450);

    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system"]')`, REAL_REPO, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="https://github.com/my-name/flight-booking-system/pull/1"]')`, REAL_PR, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="7c4e21a93d8b1f52"]')`, REAL_SHA, { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="main"]')`, 'main', { fast: true, pauseAfterMs: 70 });
    await fillInput(`() => document.querySelector('input[placeholder="https://veridex.embarko.app"]')`, 'https://veridex.embarko.app', { fast: true, pauseAfterMs: 70, optional: true });
    await fillInput(
      `() => document.querySelector('input[placeholder="Describe how the milestone deliverables were implemented and tested..."]')`,
      'Delivered complete Veridex Escrow Verification & Payout Ledger implementation on Mohamed-529/Veridex PR #1 (commit 3e4e90ce6cee).',
      { fast: true, pauseAfterMs: 180 }
    );
    await clickByText('Ingest & Submit Code Deliverables', { pauseAfterMs: 850 });
    await sleep(600);

    await setCaption(10, 'Running Tri-Agent Deep Code Verification On Mohamed-529/Veridex (commit 3e4e90ce6cee)', 'emerald');
    const ranPos = await clickByText('Re-Run AI Evaluation', { optional: true, pauseAfterMs: 650 });
    if (!ranPos) {
      await clickByText('Run AI Evaluation', { optional: true, pauseAfterMs: 650 });
    }
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && document.body.innerText.includes('Show Raw Agent Logs') && (document.body.innerText.includes('PASS') || document.body.innerText.includes('CODE VERIFIED') || document.body.innerText.includes('100%'))`,
      24000
    );
    await sleep(1200);

    await setCaption(10, '✓ ALL 3 TRI-AGENT CARDS GREEN — PASS · 0 Critical CVEs · 100% Permitted Payout Cap', 'emerald');
    await smoothScroll(240, 580);
    await sleep(1800);

    await clickByText('Show Raw Agent Logs', { optional: true, pauseAfterMs: 650 });
    await smoothScroll(240, 580);
    await setCaption(10, 'Mobile Technical File Audit Expanded — Real Repo File Paths & Line Counts Verified', 'emerald');
    await sleep(2200);

    // =========================================================================
    // ACT 4 (2:15 – 3:00 | 45s): STAGE 3 SIGN-OFF, STAGE 4 RELEASE & GOVERNANCE
    // =========================================================================

    // SCENE 11 (2:15 – 2:28): Stage 3 Human Fiduciary Gate on Mobile
    await startScene(11, 'Stage 3 Human Fiduciary Gate — Client (Aabitha) Reviews AI Verdict On Mobile', 'emerald');
    await signOutMobile();
    await signInExisting(CLIENT_EMAIL, CLIENT_PASS);
    await tapMobileNav('Escrow');

    await clickByText('Sign-Off', { selector: 'div[aria-label="Mobile Stage Switcher"] button', optional: true, pauseAfterMs: 600 });
    await sleep(700);

    await fillInput(
      `() => document.querySelector('textarea[placeholder*="rationale"], input[placeholder*="rationale"]')`,
      'Deep AI audit passed 100% on Mohamed-529/Veridex commit 3e4e90ce6cee. Approving Client-Controlled ₹1 release to Yusuf.',
      { fast: true, pauseAfterMs: 260, optional: true }
    );
    await setCaption(11, 'Tapping ⚡ One-Click Approve & Release To Developer UPI → Opens Mobile Release Sheet', 'emerald');
    await sleep(1100);

    const clickedApproveAndOpen = await clickBySelector('[data-testid="stage3-approve-and-open-release-btn"]', 900, true);
    if (!clickedApproveAndOpen) {
      await clickByText('Approve Payout', { optional: true, pauseAfterMs: 750 });
      await clickByText('Settlement', { selector: 'div[aria-label="Mobile Stage Switcher"] button', optional: true, pauseAfterMs: 600 });
      await clickBySelector('[data-testid="open-release-vault-modal-btn"]', 900, true);
    }
    await sleep(800);

    // SCENE 12 (2:28 – 2:45): Stage 4 Bilateral UPI Release, 3-Party Exchange & Blur Toggle
    await startScene(12, 'Stage 4 Mobile Bottom-Sheet Release — Targeting Developer UPI (yusuff.a968-1@okhdfcbank)', 'emerald');
    await sleep(1800);

    await setCaption(12, 'Confirming 12-Digit Release UTR — Executing Bilateral Client → Vault → Developer Exchange', 'emerald');
    await clickBySelector('[data-testid="simulate-release-demo-btn"]', 950);
    await sleep(950);
    await clickBySelector('[data-testid="confirm-release-utr-btn"]', 1050);

    await waitForCondition(
      `() => document.body.innerText.includes('45-Day Support Active') || document.body.innerText.includes('Unlocked Source Code') || document.body.innerText.includes('RELEASE UTR')`,
      10000
    );
    await sleep(1000);

    await setCaption(12, '3-Party Exchange Ledger & Thermal Receipt — Tapping 🔒 Blur for Video Privacy Toggle', 'emerald');
    await scrollToSelector('[data-testid="receipt-blur-video-toggle"]', 650);
    await sleep(1500);
    await clickBySelector('[data-testid="receipt-blur-video-toggle"]', 700, true);
    await sleep(2200);

    // SCENE 13 (2:45 – 3:00): Unlocked Source Code, 45-Day Support, Evidence Passport & AG Grid / Gantt
    await startScene(13, 'Post-Settlement Delivery — 🔓 Unlocked Source Code & 🛡️ 45-Day Warranty Active', 'emerald');
    await scrollTop();
    await smoothScroll(180, 500);
    await sleep(1800);

    // Navigate to Cryptographic Evidence Passport (/trust) on mobile
    await setCaption(13, 'Cryptographic Evidence Passport (SHA-256 Sealed) — Auditable Delivery & Settlement Proof', 'emerald');
    const clickedPassportTab = await clickByText('Passport', {
      selector: 'nav[aria-label="Mobile Workflow Navigation"] a, a',
      pauseAfterMs: 420,
      optional: true,
    });
    if (!clickedPassportTab) {
      await cdp.evalJs(`window.location.hash = '#/trust'`);
      await waitTransition(1100);
    }
    await smoothScroll(240, 550);
    await sleep(1900);

    // Navigate to Contracts Dashboard (/dashboard) on mobile for AG Grid Financial Ledger & Bryntum Gantt
    await setCaption(13, 'Mobile Financial Governance — AG Grid Settlement Ledger & Bryntum Gantt Timeline', 'emerald');
    await tapMobileNav('Contracts');
    await smoothScroll(260, 550);
    await sleep(1900);
    await smoothScroll(320, 550);
    await sleep(1700);

    // Clean Mobile Vertical Outro Card (final 2.5 seconds of Scene 13)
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
          45-Sec Jury Live Audit &bull; Negative &amp; Positive Proof &bull; Fixed INR Vault &bull; Bilateral UPI Settlement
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

    // Finalize Scene 13 end timestamp
    sceneBounds[13].endMs = Date.now() - captureStartMs;
    await heartbeatCapture();

    // Stop recording
    recording = false;
    clearInterval(heartbeatTimer);
    await cdp.send('Page.stopScreencast');
    cdp.ws.close();

    console.log(`Captured ${frames.length} raw frames across 13 scenes in ${(sceneBounds[13].endMs / 1000).toFixed(1)}s.`);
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

import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_BIN = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9231;

// Mobile Portrait Viewport (390x844 @ 2x DPR = 780x1688, 30fps, 180s = 5400 frames)
const WIDTH = 390;
const HEIGHT = 844;
const DPR = 2;
const OUT_WIDTH = WIDTH * DPR;
const OUT_HEIGHT = HEIGHT * DPR;
const FPS = 30;
const TOTAL_SEC = 180;

const RUN_ID = Date.now();
const BRAG_DIR = path.resolve('brag-output');
const WORK_DIR = path.join(BRAG_DIR, 'work');
const FRAMES_DIR = path.join(WORK_DIR, `frames-${RUN_ID}`);
const STILLS_DIR = path.join(WORK_DIR, 'stills');
const PROFILE_DIR = `/tmp/veridex-brag-profile-${RUN_ID}`;
const OUT_BRAG = path.join(BRAG_DIR, 'brag.mp4');
const OUT_POSTER = path.join(BRAG_DIR, 'brag.jpg');
const OUT_SHARE = path.join(BRAG_DIR, 'share-copy.txt');
const OUT_PUBLIC = path.resolve('public/brag.mp4');

// 8-Scene 180-Second Mobile Storyboard (Beats aligned to 100 BPM / 0.6s grid)
const SCENE_TARGETS = [
  { id: 1, start: 0,   end: 15,  label: 'SCENE 1 · 0:00–0:15 · MOBILE HERO & BLANK JURY WIZARD' },
  { id: 2, start: 15,  end: 31,  label: 'SCENE 2 · 0:15–0:31 · SCOPE BLOCK (0/3) → AST PASS (3/3)' },
  { id: 3, start: 31,  end: 46,  label: 'SCENE 3 · 0:31–0:46 · CASHFREE SANDBOX TEST & RECEIPT' },
  { id: 4, start: 46,  end: 66,  label: 'SCENE 4 · 0:46–1:06 · CLIENT & DEVELOPER AUTH PORTAL' },
  { id: 5, start: 66,  end: 86,  label: 'SCENE 5 · 1:06–1:26 · CONTRACT CREATION & DEV MATCH' },
  { id: 6, start: 86,  end: 114, label: 'SCENE 6 · 1:26–1:54 · CASHFREE FUNDING & GITHUB AUDIT' },
  { id: 7, start: 114, end: 144, label: 'SCENE 7 · 1:54–2:24 · SOURCE PROOF & CLIENT APPROVAL' },
  { id: 8, start: 144, end: 180, label: 'SCENE 8 · 2:24–3:00 · 6-STAGE LEDGER, RECEIPT & AUDIT GRID' },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

/**
 * Synthesizes a clean 100 BPM warm ambient chord progression + soft scene-cut chimes
 * as a 48 kHz stereo 16-bit WAV directly into work/, keeping sound under UI clarity (-22 dBFS).
 */
function generateSoundtrackWav(outWavPath, totalSec, sceneBoundariesSec) {
  const sampleRate = 48000;
  const numSamples = Math.floor(totalSec * sampleRate);
  const channels = 2;
  const dataBytes = numSamples * channels * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  // RIFF/WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * 2, 28);
  buffer.writeUInt16LE(channels * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  // Fmaj7 -> Cmaj7 -> Dm7 -> Am7 progression, 4 bars of 2.4s (9.6s loop) at 100 BPM
  const chords = [
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [130.81, 196.00, 246.94, 329.63], // Cmaj7
    [146.83, 220.00, 261.63, 349.23], // Dm7
    [110.00, 196.00, 261.63, 329.63], // Am7
  ];
  const barSec = 2.4; // 4 beats at 100 BPM (0.6s/beat)
  const beatSec = 0.6;

  // Low-pass filter state for warm analog pad
  let lpL = 0;
  let lpR = 0;
  const lpAlpha = 0.08;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / barSec) % chords.length;
    const barPos = (t % barSec) / barSec;
    const chord = chords[chordIdx];

    // Smooth cross-bar envelope (avoids clicks on chord change)
    const barEnv =
      Math.min(1, barPos / 0.12) * Math.min(1, (1 - barPos) / 0.12 + 0.15);

    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      const pan = c % 2 === 0 ? 0.56 : 0.44;
      const s =
        Math.sin(2 * Math.PI * f * t + c * 0.4) * 0.72 +
        Math.sin(2 * Math.PI * f * 2 * t + c * 0.2) * 0.14;
      padL += s * pan;
      padR += s * (1 - pan);
    }
    padL = (padL / chord.length) * barEnv * 0.11;
    padR = (padR / chord.length) * barEnv * 0.11;

    // Gentle soft pulse on quarter beats (100 BPM)
    const beatPos = t % beatSec;
    const pulseEnv = Math.exp(-beatPos * 9.5) * 0.035;
    const pulseFreq = chord[0] * 0.5;
    const pulse = Math.sin(2 * Math.PI * pulseFreq * t) * pulseEnv;

    // Subtle soft chime on scene transitions
    let chime = 0;
    for (let sIdx = 0; sIdx < sceneBoundariesSec.length; sIdx++) {
      const dt = t - sceneBoundariesSec[sIdx];
      if (dt >= 0 && dt < 0.75) {
        const env = Math.exp(-dt * 6.5) * Math.min(1, dt / 0.015);
        const chimeFreq = sIdx === sceneBoundariesSec.length - 1 ? 659.25 : 523.25;
        chime += Math.sin(2 * Math.PI * chimeFreq * dt) * env * 0.065;
      }
    }

    // Master fade in (1.2s) and fade out (2.5s)
    const masterFade =
      Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (totalSec - t) / 2.5));

    lpL = lpL + lpAlpha * (padL + pulse - lpL);
    lpR = lpR + lpAlpha * (padR + pulse - lpR);

    const outL = Math.max(-0.9, Math.min(0.9, (lpL + chime) * masterFade));
    const outR = Math.max(-0.9, Math.min(0.9, (lpR + chime) * masterFade));

    const offset = 44 + i * 4;
    buffer.writeInt16LE(Math.round(outL * 32767), offset);
    buffer.writeInt16LE(Math.round(outR * 32767), offset + 2);
  }

  fs.writeFileSync(outWavPath, buffer);
}

const OVERLAY_INIT_SCRIPT = `
(() => {
  if (window.__bragOverlayInstalled) return;
  window.__bragOverlayInstalled = true;

  window.__bragState = window.__bragState || {
    x: 195,
    y: 422,
    sceneTag: 'SCENE 1 · 0:00–0:15 · MOBILE HERO & BLANK JURY WIZARD',
    caption: 'Veridex: Source-Verified Milestone Settlement with Cashfree PG Sandbox',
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
          width: 24px;
          height: 24px;
          margin-left: -12px;
          margin-top: -12px;
          border-radius: 9999px;
          background: rgba(20, 108, 78, 0.88);
          border: 2.5px solid #FFFFFF;
          box-shadow: 0 4px 14px rgba(19, 32, 25, 0.42), 0 0 0 4px rgba(52, 211, 153, 0.32);
          pointer-events: none;
          z-index: 2147483647;
          transform: translate3d(195px, 422px, 0);
          transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
          will-change: transform;
        }
        #brag-cursor.clicking {
          background: #0F5A40;
          box-shadow: 0 0 0 8px rgba(52, 211, 153, 0.42);
        }
        .brag-ripple {
          position: fixed;
          width: 20px;
          height: 20px;
          margin-left: -10px;
          margin-top: -10px;
          border-radius: 9999px;
          border: 2.5px solid rgba(20, 108, 78, 0.95);
          background: rgba(52, 211, 153, 0.34);
          pointer-events: none;
          z-index: 2147483646;
          animation: bragRippleAnim 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes bragRippleAnim {
          0% { transform: scale(0.5); opacity: 0.95; }
          100% { transform: scale(2.8); opacity: 0; }
        }
        /* Positioned safely above bottom-center mobile nav pill (y: 736..792) & within vertical safe band */
        #brag-caption {
          position: fixed;
          bottom: 122px;
          left: 50%;
          transform: translateX(-50%);
          max-width: 362px;
          width: calc(100% - 28px);
          z-index: 2147483645;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding: 8px 13px;
          border-radius: 14px;
          background: rgba(18, 49, 38, 0.94);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(52, 211, 153, 0.38);
          box-shadow: 0 10px 26px rgba(15, 23, 42, 0.28);
          color: #FFFFFF;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          text-align: center;
          align-items: center;
          transition: opacity 220ms ease;
        }
        #brag-caption-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          max-width: 100%;
        }
        #brag-caption-dot {
          width: 7px;
          height: 7px;
          border-radius: 9999px;
          background: #34D399;
          box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.25);
          flex-shrink: 0;
        }
        #brag-caption-tag {
          font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.04em;
          line-height: 1.25;
          color: #6EE7B7;
          white-space: normal;
          word-break: break-word;
        }
        #brag-caption-text {
          font-size: 11.5px;
          font-weight: 600;
          line-height: 1.32;
          letter-spacing: -0.01em;
          color: #F8FAFC;
          white-space: normal;
          word-break: break-word;
          max-width: 100%;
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
      dot.style.background = isNeg ? '#F43F5E' : '#34D399';
      dot.style.boxShadow = isNeg ? '0 0 0 3px rgba(244, 63, 94, 0.28)' : '0 0 0 3px rgba(52, 211, 153, 0.25)';
    }
    if (tag) {
      tag.textContent = window.__bragState.sceneTag;
      tag.style.color = isNeg ? '#FDA4AF' : '#6EE7B7';
    }
    if (cap) {
      cap.style.borderColor = isNeg ? 'rgba(244, 63, 94, 0.50)' : 'rgba(52, 211, 153, 0.38)';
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
  console.log(`=== VERIDEX 180s (3-MINUTE) MOBILE SHOWCASE (${WIDTH}x${HEIGHT} @ ${DPR}x -> ${OUT_WIDTH}x${OUT_HEIGHT}) ===`);
  fs.mkdirSync(BRAG_DIR, { recursive: true });
  cleanDir(WORK_DIR);
  cleanDir(FRAMES_DIR);
  cleanDir(STILLS_DIR);
  cleanDir(PROFILE_DIR);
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

    const setCaption = async (sceneNum, text, tone = 'emerald') => {
      const tag = SCENE_TARGETS[sceneNum - 1]?.label || `SCENE ${sceneNum} / 8`;
      await cdp.evalJs(`window.__bragCaption(${JSON.stringify(tag)}, ${JSON.stringify(text)}, ${JSON.stringify(tone)})`);
    };

    const startScene = async (sceneNum, captionText, tone = 'emerald') => {
      const now = Date.now() - captureStartMs;
      if (sceneNum > 1 && sceneBounds[sceneNum - 1] && sceneBounds[sceneNum - 1].endMs == null) {
        sceneBounds[sceneNum - 1].endMs = now;
      }
      currentSceneId = sceneNum;
      sceneBounds[sceneNum] = { startMs: now, endMs: null };
      console.log(`>>> [Scene ${sceneNum}/8] ${captionText} (@ ${(now / 1000).toFixed(1)}s)`);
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

    const findElementRect = async (finderFnSource) => {
      const found = await cdp.evalJs(`new Promise((resolve) => {
        const el = (${finderFnSource})();
        if (!el) return resolve(false);
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        setTimeout(() => resolve(true), 320);
      })`);
      if (!found) return null;
      await sleep(100);
      return cdp.evalJs(`(() => {
        const el = (${finderFnSource})();
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height };
      })()`);
    };

    const waitForElement = async (finderFnSource, timeoutMs = 9500, required = false, label = 'element') => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const rect = await findElementRect(finderFnSource);
        if (rect) return rect;
        await sleep(220);
      }
      if (required) {
        throw new Error(`Timed out waiting for required ${label}`);
      }
      return null;
    };

    const clickBySelector = async (cssSelector, pauseAfterMs = 480, optional = false) => {
      const finder = `() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (!el) return null;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? el : null;
      }`;
      const rect = await waitForElement(finder, optional ? 2600 : 9500);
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
      console.log(`  [click] selector "${cssSelector}"`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const clickByText = async (textSubstr, opts = {}) => {
      const { selector = 'button, a, [role="button"]', exact = false, index = 0, pauseAfterMs = 460, optional = false } = opts;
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
      const rect = await waitForElement(finder, optional ? 2600 : 9500);
      if (!rect) {
        if (optional) return false;
        throw new Error(`Could not find clickable element matching "${textSubstr}"`);
      }
      await moveTo(rect.x, rect.y, 260);
      await cdp.evalJs(`window.__bragClickRipple(${Math.round(rect.x)}, ${Math.round(rect.y)})`);
      await cdp.evalJs(`(() => {
        const el = (${finder})();
        if (el) { el.focus?.(); el.click(); }
      })()`);
      console.log(`  [click] text "${textSubstr}"`);
      if (pauseAfterMs > 0) await sleep(pauseAfterMs);
      return true;
    };

    const scrollToSelector = async (cssSelector, waitAfterMs = 520) => {
      await cdp.evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(cssSelector)});
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })()`);
      if (waitAfterMs > 0) await sleep(waitAfterMs);
    };

    const scrollTop = async () => {
      await cdp.evalJs('window.scrollTo({ top: 0, behavior: "smooth" })');
      await sleep(380);
    };

    const waitForCondition = async (jsPredicate, timeoutMs = 26000, description = 'condition', pollMs = 250) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const ok = await cdp.evalJs(`Boolean((${jsPredicate})())`).catch(() => false);
        if (ok) return true;
        await sleep(pollMs);
      }
      throw new Error(`Timed out after ${timeoutMs}ms waiting for ${description}`);
    };

    // Clean cold start on Public Landing Page (Mobile 390x844)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/#/` });
    await sleep(1200);
    await cdp.evalJs(`localStorage.clear(); sessionStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1400);

    // Wait for Google Fonts (Playfair Display, Inter, JetBrains Mono) before first frame
    await cdp.evalJs(`document.fonts ? document.fonts.ready : Promise.resolve()`);

    // =========================================================================
    // START 390x844 (@2x -> 780x1688) MOBILE SCREENCAST RECORDING
    // =========================================================================
    captureStartMs = Date.now();
    recording = true;
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: OUT_WIDTH,
      maxHeight: OUT_HEIGHT,
      everyNthFrame: 1,
    });
    heartbeatTimer = setInterval(() => {
      void heartbeatCapture();
    }, 150);

    // =========================================================================
    // SCENE 1 (0:00–0:15): MOBILE LANDING HERO & BLANK 3-STEP JURY WIZARD
    // =========================================================================
    await startScene(1, 'Warm Ivory & Deep Forest Emerald mobile experience — launching 45-second Jury Verification Wizard');
    await heartbeatCapture();
    await sleep(1500);
    await cdp.evalJs('window.scrollBy({ top: 240, behavior: "smooth" })');
    await sleep(1200);
    await scrollTop();

    await clickBySelector('[data-testid="launch-jury-speed-demo-btn"]', 750);
    await waitForElement(`() => document.querySelector('[data-testid="zero-login-proof-sandbox"]')`, 7000);
    await setCaption(1, 'Step 1 opens 100% blank: enter Features 1–3, upload PDF spec, or inspect any public GitHub repo');
    await sleep(1500);

    // =========================================================================
    // SCENE 2 (0:15–0:31): STRICT MISMATCH BLOCK (0/3) -> 3/3 REAL AST PASS
    // =========================================================================
    await startScene(2, 'Testing mismatched repository (octocat/Hello-World) — zero-tolerance scope guard', 'negative');
    await clickBySelector('[data-testid="sandbox-chip-mismatch"]', 650);
    await waitForCondition(
      `() => Boolean(document.querySelector('[data-testid="sandbox-receipt-locked"]'))`,
      24000,
      'sandbox-receipt-locked (0/3 scope block)'
    );
    await scrollToSelector('[data-testid="sandbox-receipt-locked"]', 500);
    await setCaption(2, 'Scope mismatch detected: payout blocked at ₹0.00 and source access remains locked', 'negative');
    await sleep(1900);

    await setCaption(2, 'Resetting to blank Step 1 and auditing Mohamed-529/Veridex source tree (0% → 99.1% Match)');
    await clickByText('Step 1: Enter New Features', { pauseAfterMs: 600 });
    await clickBySelector('[data-testid="sandbox-chip-valid"]', 650);
    await waitForCondition(
      `() => Boolean(document.querySelector('[data-testid="sandbox-thermal-receipt"]'))`,
      28000,
      'sandbox-thermal-receipt (3/3 pass)'
    );
    await sleep(1200);

    // =========================================================================
    // SCENE 3 (0:31–0:46): CASHFREE SANDBOX TEST ORDER, 6-STAGE LEDGER & RECEIPT
    // =========================================================================
    await startScene(3, 'Simulating Cashfree PG Sandbox order (CF_ORDER_JURY01 · testsuccess@gocash · ₹2,500)');
    await clickBySelector('[data-testid="jury-simulate-cashfree-payment-btn"]', 1500);
    await sleep(500);

    await setCaption(3, 'Client approves settlement (₹2,275) → SETTLED_IN_SANDBOX across 6-stage verification ledger');
    await clickBySelector('[data-testid="jury-approve-settle-btn"]', 900);
    await scrollToSelector('[data-testid="payment-exchange-ledger"]', 650);
    await sleep(1500);

    await scrollToSelector('[data-testid="sandbox-thermal-receipt"]', 600);
    await sleep(1400);

    await clickBySelector('[data-testid="jury-demo-back-btn"]', 900);
    await sleep(800);

    // =========================================================================
    // SCENE 4 (0:46–1:06): CLIENT & DEVELOPER REGISTRATION / SIGN-IN PORTAL (/auth)
    // =========================================================================
    await startScene(4, 'Opening full Client & Developer registration and sign-in portal (/auth)');
    await clickByText('Start Escrow', { exact: true, pauseAfterMs: 900 });
    await waitForCondition(
      `() => document.body.innerText.includes('Sign up for Veridex')`,
      8000,
      'Auth signup screen'
    );
    await sleep(1000);

    await setCaption(4, 'Registration supports both Client (Hiring) and Developer (Building) workspace accounts');
    await clickByText('Developer (Building)', { pauseAfterMs: 750 });
    await clickByText('Client (Hiring)', { pauseAfterMs: 750 });

    await setCaption(4, 'Switching to Sign In — authenticating Client workspace (Elena Vance)');
    await clickByText('Sign in', { pauseAfterMs: 800 });
    await sleep(700);
    await clickByText('Client · Elena Vance', { pauseAfterMs: 1100 });
    await waitForElement(`() => document.querySelector('[data-testid="open-create-contract-modal-btn"]')`, 9000);
    await sleep(900);

    // =========================================================================
    // SCENE 5 (1:06–1:26): CLIENT PROJECT CREATION & DEVELOPER ASSIGNMENT
    // =========================================================================
    await startScene(5, 'Client creates Veridex Core Milestone contract (₹2,500) and assigns Mohamed-529');
    await clickBySelector('[data-testid="open-create-contract-modal-btn"]', 800);
    await sleep(800);

    await clickBySelector('[data-testid="autofill-demo-contract-btn"]', 900);
    await sleep(1200);

    await setCaption(5, '3 deterministic acceptance gates (PR · CI · Security) assigned to Developer Mohamed-529');
    await clickBySelector('[data-testid="create-and-assign-contract-btn"]', 1200);
    await waitForElement(`() => document.querySelector('[data-testid="contracts-pay-cashfree-sandbox-btn"]')`, 9000);
    await sleep(1000);

    // =========================================================================
    // SCENE 6 (1:26–1:54): CASHFREE SANDBOX FUNDING + DEV ACCEPTANCE & SUBMISSION
    // =========================================================================
    await startScene(6, 'Client funds milestone via Cashfree PG Sandbox Checkout (₹2,500)');
    await clickBySelector('[data-testid="contracts-pay-cashfree-sandbox-btn"]', 900);
    await sleep(800);

    await setCaption(6, 'Selecting Cashfree Sandbox test instrument (testsuccess@gocash) → FUNDED_IN_SANDBOX');
    await clickBySelector('[data-testid="simulate-hold-demo-btn"]', 900, true);
    await clickBySelector('[data-testid="confirm-hold-utr-btn"]', 1200);
    await waitForElement(`() => document.querySelector('[data-testid="contracts-funded-sandbox-badge"]')`, 8000);
    await sleep(1100);

    await setCaption(6, 'Switching to Developer role via header switcher — zero blocking onboarding popups');
    await scrollTop();
    await clickBySelector('[data-testid="switch-role-developer-btn"]', 1200);
    await sleep(1000);

    await setCaption(6, 'Developer accepts assigned contract and submits Mohamed-529/Veridex for Tri-Agent audit');
    await clickBySelector('[data-testid="accept-contract-open-delivery-btn"]', 1200);
    await waitForElement(`() => document.querySelector('[data-testid="submit-github-delivery-run-ai-btn"]')`, 9000);
    await sleep(900);

    await clickBySelector('[data-testid="submit-github-delivery-run-ai-btn"]', 1000);
    await waitForCondition(
      `() => !document.body.innerText.includes('Evaluating Repo...') && (document.body.innerText.includes('99.1% Match') || document.body.innerText.includes('Criteria Matched'))`,
      30000,
      'Stage 2 Tri-Agent evaluation PASS'
    );
    await sleep(1200);

    // =========================================================================
    // SCENE 7 (1:54–2:24): SOURCE INSPECTION BREAKDOWN & INDEPENDENT CLIENT SIGN-OFF
    // =========================================================================
    await startScene(7, 'Tri-Agent AI verifies real GitHub files (0 CVEs, 99.1% match) — advisory recommendation only');
    await cdp.evalJs('window.scrollBy({ top: 260, behavior: "smooth" })');
    await sleep(1800);

    await setCaption(7, 'Switching back to Client for mandatory independent human review (/reviews Stage 3)');
    await scrollTop();
    await clickBySelector('[data-testid="switch-role-client-btn"]', 1200);
    await clickByText('3. Sign-Off', { pauseAfterMs: 900, optional: true });
    await waitForElement(`() => document.querySelector('[data-testid="client-decision-cashfree-settlement-panel"]')`, 9000);
    await scrollToSelector('[data-testid="client-decision-cashfree-settlement-panel"]', 600);
    await sleep(1500);

    await setCaption(7, 'Client approves milestone and executes Cashfree Sandbox settlement (₹2,275 → SETTLED_IN_SANDBOX)');
    await clickBySelector('[data-testid="approve-release-cashfree-payout-btn"]', 1300);
    await waitForElement(`() => document.querySelector('[data-testid="bilateral-exchange-ledger"]')`, 9000);
    await sleep(1100);

    // =========================================================================
    // SCENE 8 (2:24–3:00): 6-STAGE SANDBOX LEDGER, PRIVACY RECEIPT & AUDIT LEDGER
    // =========================================================================
    await startScene(8, 'All 6 Cashfree Sandbox ledger stages turn emerald with transparent test-mode disclosure');
    await scrollToSelector('[data-testid="bilateral-exchange-ledger"]', 650);
    await sleep(2000);

    await setCaption(8, 'Thermal Sandbox settlement receipt — toggling privacy blur to mask sensitive payment digits');
    await scrollToSelector('[data-testid="receipt-blur-video-toggle"]', 650);
    await sleep(1300);
    await clickBySelector('[data-testid="receipt-blur-video-toggle"]', 1500);

    await setCaption(8, 'Opening AG Grid Financial Decision & Evidence Ledger with immutable audit status');
    await clickByText('Back to Dashboard', { pauseAfterMs: 1100 });
    await clickByText('Financial ledger', { selector: 'div.cursor-pointer, button, a', pauseAfterMs: 1400 });
    await waitForCondition(
      `() => Boolean(document.querySelector('.ag-root-wrapper')) || document.body.innerText.includes('Decision Ledger')`,
      8000,
      'AG Grid Financial Ledger (/intelligence)'
    );
    await sleep(2400);

    sceneBounds[8].endMs = Date.now() - captureStartMs;
    await heartbeatCapture();

    recording = false;
    clearInterval(heartbeatTimer);
    await cdp.send('Page.stopScreencast');
    cdp.ws.close();

    console.log(`Captured ${frames.length} raw frames across 8 scenes in ${(sceneBounds[8].endMs / 1000).toFixed(1)}s.`);

    const concatLines = ['ffconcat version 1.0'];
    for (const s of SCENE_TARGETS) {
      const targetDurSec = s.end - s.start;
      const sFrames = frames.filter((f) => f.sceneId === s.id);
      if (sFrames.length === 0) {
        throw new Error(`Scene ${s.id} recorded 0 frames!`);
      }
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

    const concatFile = path.join(WORK_DIR, 'timeline.ffconcat');
    fs.writeFileSync(concatFile, concatLines.join('\n') + '\n');

    const audioWav = path.join(WORK_DIR, 'soundtrack.wav');
    console.log('Synthesizing 100 BPM ambient soundtrack + scene cut chimes...');
    generateSoundtrackWav(
      audioWav,
      TOTAL_SEC,
      SCENE_TARGETS.slice(1).map((s) => s.start)
    );

    const videoOnlyMp4 = path.join(WORK_DIR, 'video_only.mp4');
    console.log(`Encoding base ${OUT_WIDTH}x${OUT_HEIGHT} @ ${FPS}fps (${TOTAL_SEC}.00s) with FFmpeg...`);
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${concatFile}" -vf "scale=${OUT_WIDTH}:${OUT_HEIGHT}:flags=lanczos,fps=${FPS},format=yuv420p" -t ${TOTAL_SEC} -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p "${videoOnlyMp4}"`,
      { stdio: 'inherit' }
    );

    // Extract stills from every scene + mid-transitions for visual inspection
    console.log('Extracting scene stills & mid-transition stills into brag-output/work/stills/...');
    for (const s of SCENE_TARGETS) {
      const midSec = ((s.start + s.end) / 2).toFixed(2);
      const stillPath = path.join(STILLS_DIR, `scene_${String(s.id).padStart(2, '0')}.jpg`);
      execSync(
        `ffmpeg -y -ss ${midSec} -i "${videoOnlyMp4}" -frames:v 1 -q:v 2 "${stillPath}"`,
        { stdio: 'ignore' }
      );
      if (s.id < SCENE_TARGETS.length) {
        const transSec = s.end.toFixed(2);
        const transPath = path.join(STILLS_DIR, `trans_${String(s.id).padStart(2, '0')}_${String(s.id + 1).padStart(2, '0')}.jpg`);
        execSync(
          `ffmpeg -y -ss ${transSec} -i "${videoOnlyMp4}" -frames:v 1 -q:v 2 "${transPath}"`,
          { stdio: 'ignore' }
        );
      }
    }

    // Extract settled poster frame (Scene 8 settled 6-stage Cashfree ledger @ 150s) to brag.jpg
    execSync(
      `ffmpeg -y -ss 150.00 -i "${videoOnlyMp4}" -frames:v 1 -q:v 2 "${OUT_POSTER}"`,
      { stdio: 'ignore' }
    );

    // Bake poster frame into frame 0 (without adding frames!) + mux AAC audio -> final brag.mp4
    console.log('Baking poster frame as frame 0 and muxing soundtrack -> brag-output/brag.mp4...');
    execSync(
      `ffmpeg -y -i "${videoOnlyMp4}" -i "${OUT_POSTER}" -i "${audioWav}" -filter_complex "[0:v][1:v]overlay=0:0:enable='eq(n,0)',format=yuv420p[vout]" -map "[vout]" -map 2:a -t ${TOTAL_SEC} -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 128k -ar 48000 -movflags +faststart "${OUT_BRAG}"`,
      { stdio: 'inherit' }
    );

    fs.copyFileSync(OUT_BRAG, OUT_PUBLIC);

    // Write postable share copy per /brag-slim
    fs.writeFileSync(
      OUT_SHARE,
      [
        'Ship code, not promises: Veridex audits real GitHub commits with three verification agents—blocking mismatched repos at ₹0.00—and gates every Cashfree Sandbox payout behind human sign-off.',
        'Every step from blank repository check to 6-stage sandbox settlement receipt runs transparently on mobile in one verified audit trail.',
      ].join(' ') + '\n'
    );

    const probeJson = execSync(
      `ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,nb_frames,r_frame_rate -show_entries format=duration,size -of json "${OUT_BRAG}"`,
      { encoding: 'utf8' }
    );
    console.log('\n=== FFPROBE VERIFICATION ===\n' + probeJson.trim());

    const stat = fs.statSync(OUT_BRAG);
    console.log(
      `\n✓ Mobile showcase exported (${(stat.size / (1024 * 1024)).toFixed(2)} MB):\n  - ${OUT_BRAG}\n  - ${OUT_PUBLIC}\n  - ${OUT_POSTER}\n  - ${OUT_SHARE}\n  - ${STILLS_DIR}`
    );
  } finally {
    try {
      chrome.kill('SIGKILL');
    } catch {
      // ignore
    }
    await sleep(300);
    // Keep stills/, brag.jpg, share-copy.txt; clean heavy raw JPEG frames & temp browser profile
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

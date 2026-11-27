import React, { useEffect, useRef, useState } from 'react';

interface VeridexShowcasePlayerProps {
  onGetStarted: () => void;
}

const TOTAL_DURATION_SEC = 30;

const CHAPTERS = [
  { id: 0, start: 0, end: 6, tag: '01 · CLIENT', label: 'Contract & PayPal Hold', short: '01 Hold' },
  { id: 1, start: 6, end: 12, tag: '02 · DEVELOPER', label: 'Real GitHub Code Push', short: '02 GitHub' },
  { id: 2, start: 12, end: 19, tag: '03 · TRI-AGENT AI', label: 'Source & Risk Audit', short: '03 Audit' },
  { id: 3, start: 19, end: 25, tag: '04 · POLICY GATE', label: 'Client Human Approval', short: '04 Policy' },
  { id: 4, start: 25, end: 30, tag: '05 · SETTLEMENT', label: 'PayPal Release & Proof', short: '05 Payout' },
] as const;

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC, Math.floor(seconds)));
  return `0:${clamped.toString().padStart(2, '0')}`;
}

export function VeridexShowcasePlayer({ onGetStarted }: VeridexShowcasePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasAutoPlayedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);

  // Auto-play ONCE when scrolled into view
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAutoPlayedRef.current) {
            hasAutoPlayedRef.current = true;
            setElapsedSec(0);
            setHasEnded(false);
            setIsPlaying(true);
          }
        }
      },
      { threshold: 0.45 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 60fps playback timer that stops cleanly after 1 full 30-second run
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dtSec = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;

      setElapsedSec((prev) => {
        const next = prev + dtSec;
        if (next >= TOTAL_DURATION_SEC) {
          setIsPlaying(false);
          setHasEnded(true);
          return TOTAL_DURATION_SEC;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (hasEnded || elapsedSec >= TOTAL_DURATION_SEC) {
      setElapsedSec(0);
      setHasEnded(false);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const handleJumpToChapter = (startSec: number) => {
    setElapsedSec(startSec);
    setHasEnded(false);
    setIsPlaying(true);
  };

  const activeChapter =
    CHAPTERS.find((c) => elapsedSec >= c.start && elapsedSec < c.end) ??
    CHAPTERS[CHAPTERS.length - 1];

  const chapterProgress = Math.min(
    1,
    Math.max(0, (elapsedSec - activeChapter.start) / (activeChapter.end - activeChapter.start))
  );
  const overallPercent = Math.min(100, (elapsedSec / TOTAL_DURATION_SEC) * 100);

  return (
    <div ref={containerRef} className="w-full max-w-5xl mx-auto">
      {/* Cinema Frame */}
      <div className="relative rounded-2xl overflow-hidden bg-[#0d1117] border border-[#30363d] shadow-[0_24px_70px_-15px_rgba(13,17,23,0.45)]">
        {/* Top Studio Window Bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-[#161b22] border-b border-[#30363d]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            <span className="ml-3 text-[11px] font-mono text-[#8b949e] hidden sm:inline">
              veridex.app / live-escrow-pipeline
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#238636]/20 border border-[#3fb950]/40 text-[#3fb950] text-[10px] font-mono font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" />
              {isPlaying ? 'PLAYING' : hasEnded ? 'FINISHED' : 'PAUSED'}
            </span>
            <span className="text-[11px] font-mono text-[#c9d1d9]">
              {formatTime(elapsedSec)} / 0:30
            </span>
          </div>
        </div>

        {/* 16:9 Stage Viewport */}
        <div className="relative min-h-[340px] sm:min-h-[440px] p-3.5 sm:p-10 flex flex-col justify-between overflow-hidden">
          {/* Ambient dynamic glow removed per Unslop Pass 2 (quiet dark graphite surface #0f0f10) */}

          {/* Chapter Header Pill */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-[6px] bg-[#19191b] border border-white/[0.08] text-xs font-mono font-medium text-[#ededed] max-w-full">
              {activeChapter.tag} &mdash; {activeChapter.label}
            </span>
            <span className="text-xs font-mono text-[#85858b] hidden sm:inline">
              Client &harr; Developer &harr; Escrow
            </span>
          </div>

          {/* SCENE 1 (0:00 - 0:06): CLIENT CREATES CONTRACT & PAYPAL HOLD */}
          {activeChapter.id === 0 && (
            <div className="relative z-10 my-auto py-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="space-y-3">
                <div className="text-xs font-mono text-[#a1a1a6]">
                  Step 01 &bull; Client fiduciary
                </div>
                <h3 className="text-2xl sm:text-3xl font-medium text-[#ededed] leading-tight">
                  Define functional milestones.<br />Lock funds in ₹ escrow.
                </h3>
                <p className="text-sm text-[#a1a1a6] leading-relaxed">
                  Vikram creates the <strong className="text-[#ededed] font-medium">Flight Booking System</strong> contract, assigns Arjun Karthik, and locks a 29-day authorization hold.
                </p>
              </div>
              <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-[#232325] border border-white/10 text-[#ededed] text-xs font-medium flex items-center justify-center">
                      VS
                    </span>
                    <div>
                      <div className="text-xs font-medium text-[#ededed]">Vikram Sundar (Client)</div>
                      <div className="text-[11px] font-mono text-[#85858b]">Contract #ct_flight_01</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-[6px] bg-[#4cc38a]/15 text-[#4cc38a] text-xs font-mono font-medium">
                    Active
                  </span>
                </div>
                <div className="p-3.5 rounded-[10px] bg-[#141415] border border-white/[0.06] space-y-2 tabular-nums">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#85858b]">Project</span>
                    <span className="text-[#ededed] font-medium">Flight Booking System</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#85858b]">Assigned developer</span>
                    <span className="text-[#4cc38a] font-medium">Arjun Karthik</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#85858b]">Milestone 1 budget</span>
                    <span className="text-[#ededed] font-mono font-medium">₹2,500.00</span>
                  </div>
                </div>
                <div
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-[10px] border transition-colors duration-300 ${
                    chapterProgress > 0.45
                      ? 'bg-[#4cc38a]/15 border-[#4cc38a]/40 text-[#4cc38a]'
                      : 'bg-[#141415] border-white/[0.06] text-[#85858b]'
                  }`}
                >
                  <span className="text-xs font-medium">
                    {chapterProgress > 0.45
                      ? '✓ 29-day escrow hold authorized'
                      : 'Authorizing escrow hold...'}
                  </span>
                  <span className="text-xs font-mono">INR HOLD</span>
                </div>
              </div>
            </div>
          )}

          {/* SCENE 2 (0:06 - 0:12): DEVELOPER SHIPS REAL CODE */}
          {activeChapter.id === 1 && (
            <div className="relative z-10 my-auto py-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="space-y-3">
                <div className="text-xs font-mono text-[#a1a1a6]">
                  Step 02 &bull; Developer workspace
                </div>
                <h3 className="text-2xl sm:text-3xl font-medium text-[#ededed] leading-tight">
                  Ship real code.<br />Submit GitHub proof.
                </h3>
                <p className="text-sm text-[#a1a1a6] leading-relaxed">
                  Arjun Karthik builds the feature, pushes commit <code className="text-[#4cc38a]">55615cf</code>, and submits his real GitHub repository directly for automated inspection.
                </p>
              </div>
              <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-4 sm:p-5 space-y-3.5 font-mono min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#ededed] font-medium truncate">Morfikos-flight-booking</span>
                  <span className="px-2 py-0.5 rounded-[6px] bg-[#141415] border border-white/[0.08] text-[#4cc38a] text-[11px] shrink-0">
                    commit 55615cf
                  </span>
                </div>
                <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06] text-[11px] space-y-1.5 leading-relaxed break-all">
                  <div className="text-[#85858b]">$ git push origin main</div>
                  <div className="text-[#4cc38a]">+ App.tsx (flight search, seat map, booking)</div>
                  <div className="text-[#4cc38a]">+ package.json (Expo SDK verified)</div>
                  <div
                    className={`transition-opacity duration-500 ${
                      chapterProgress > 0.4 ? 'opacity-100 text-[#ededed]' : 'opacity-30 text-[#85858b]'
                    }`}
                  >
                    CI pipeline: 64 / 64 tests passed (0 failed)
                  </div>
                </div>
                <div
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-sans font-medium text-center transition-colors duration-500 ${
                    chapterProgress > 0.55
                      ? 'bg-[#16a34a] text-white'
                      : 'bg-[#232325] text-[#a1a1a6]'
                  }`}
                >
                  {chapterProgress > 0.55
                    ? 'Real GitHub bundle submitted to Tri-Agent AI'
                    : 'Packaging commit and telemetry...'}
                </div>
              </div>
            </div>
          )}

          {/* SCENE 3 (0:12 - 0:19): TRI-AGENT AI INSPECTS REAL CODE */}
          {activeChapter.id === 2 && (
            <div className="relative z-10 my-auto py-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[#a1a1a6]">
                    Step 03 &bull; Multi-agent verification
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-medium text-[#ededed] mt-1">
                    Three independent AI agents inspect every line.
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#4cc38a]">
                  3/3 acceptance criteria verified
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    name: 'Evidence Agent',
                    threshold: 0.15,
                    detail: 'Verified App.tsx, commit SHA 55615cf & 64/64 passing tests.',
                    badge: 'Verified',
                    icon: 'M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z',
                  },
                  {
                    name: 'Risk Agent',
                    threshold: 0.42,
                    detail: '0 Critical CVEs, zero leaked secrets, clean dependency tree.',
                    badge: 'Low risk',
                    icon: 'M9 12.75L11.25 15 15 9.75M12 3l7.5 3v5.25c0 4.5-3 8.25-7.5 9.75-4.5-1.5-7.5-5.25-7.5-9.75V6L12 3z',
                  },
                  {
                    name: 'Arbitrator Agent',
                    threshold: 0.68,
                    detail: 'AC-1 Search · AC-2 Seat Map · AC-3 Checkout ready.',
                    badge: 'Approve',
                    icon: 'M12 3v18M5 7h14M7 7l-3 7a3 3 0 006 0L7 7zm10 0l-3 7a3 3 0 006 0l-3-7z',
                  },
                ].map((agent) => {
                  const done = chapterProgress >= agent.threshold;
                  return (
                    <div
                      key={agent.name}
                      className={`p-4 rounded-2xl border transition-colors duration-500 ${
                        done
                          ? 'bg-[#19191b] border-[#4cc38a]/40'
                          : 'bg-[#19191b]/50 border-white/[0.08] opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <svg className="w-4 h-4 text-[#a1a1a6]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d={agent.icon} />
                        </svg>
                        <span
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-[6px] ${
                            done
                              ? 'bg-[#4cc38a]/15 text-[#4cc38a]'
                              : 'bg-[#232325] text-[#85858b]'
                          }`}
                        >
                          {done ? agent.badge : 'Scanning'}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-[#ededed]">{agent.name}</div>
                      <p className="text-[11px] text-[#a1a1a6] mt-1 leading-relaxed">
                        {agent.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SCENE 4 (0:19 - 0:25): DETERMINISTIC POLICY & HUMAN FIDUCIARY APPROVAL */}
          {activeChapter.id === 3 && (
            <div className="relative z-10 my-auto py-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="space-y-3">
                <div className="text-xs font-mono text-[#a1a1a6]">
                  Step 04 &bull; Human fiduciary gate
                </div>
                <h3 className="text-2xl sm:text-3xl font-medium text-[#ededed] leading-tight">
                  Agents verify.<br />Only the client approves.
                </h3>
                <p className="text-sm text-[#a1a1a6] leading-relaxed">
                  Our deterministic policy engine computes exact payout caps. No agent can ever move funds without explicit human sign-off.
                </p>
              </div>
              <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-3">
                <div className="text-xs font-mono text-[#85858b]">
                  Deterministic settlement receipt
                </div>
                <div className="space-y-2 text-xs border-y border-white/[0.08] py-3 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#85858b]">Agreed milestone budget</span>
                    <span className="text-[#ededed]">₹2,500.00</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#85858b]">Late / risk penalty</span>
                    <span className="text-[#4cc38a]">-₹0.00</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-white/[0.08] font-medium text-sm">
                    <span className="text-[#ededed]">Permitted release cap</span>
                    <span className="text-[#4cc38a]">₹2,500.00</span>
                  </div>
                </div>
                <div
                  className={`w-full py-2.5 rounded-[10px] text-xs font-medium text-center transition-colors duration-300 ${
                    chapterProgress > 0.5
                      ? 'bg-[#16a34a] text-white'
                      : 'bg-[#232325] text-[#a1a1a6]'
                  }`}
                >
                  {chapterProgress > 0.5
                    ? '✓ Approved by Vikram Sundar (Client Fiduciary)'
                    : 'Click to Approve Payout...'}
                </div>
              </div>
            </div>
          )}

          {/* SCENE 5 (0:25 - 0:30): PAYPAL RELEASE & SHA-256 PASSPORT */}
          {activeChapter.id === 4 && (
            <div className="relative z-10 my-auto py-6 text-center max-w-xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#4cc38a]/15 border border-[#4cc38a]/40 text-[#4cc38a] flex items-center justify-center text-2xl mx-auto">
                ✓
              </div>
              <div className="text-xs font-mono text-[#4cc38a]">
                Step 05 &bull; Instant payout capture &amp; source unlock
              </div>
              <h3 className="text-2xl sm:text-4xl font-medium text-[#ededed] tracking-tight tabular-nums">
                ₹2,500.00 released to Arjun Karthik
              </h3>
              <p className="text-sm text-[#a1a1a6]">
                Source code unlocked &bull; 45-day support active &bull; SHA-256 Evidence Passport sealed
              </p>
              <div className="inline-flex flex-wrap items-center justify-center gap-2 pt-1 font-mono text-xs">
                <span className="px-3 py-1 rounded-[6px] bg-[#19191b] border border-[#4cc38a]/40 text-[#4cc38a]">
                  ESCROW CAPTURED
                </span>
                <span className="px-3 py-1 rounded-[6px] bg-[#19191b] border border-white/[0.08] text-[#ededed]">
                  SHA-256: 9f4c...a81e
                </span>
              </div>
            </div>
          )}

          {/* Ended Overlay (after 1 full 30-sec play) */}
          {hasEnded && (
            <div className="absolute inset-0 z-20 bg-[#0f0f10]/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-5 animate-fadeIn">
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[#4cc38a]">
                  30-second walkthrough complete
                </div>
                <h4 className="text-2xl sm:text-3xl font-medium text-[#ededed]">
                  Ready to verify real software delivery?
                </h4>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="w-full sm:w-auto justify-center px-5 py-2.5 min-h-[44px] rounded-[10px] bg-[#19191b] hover:bg-[#232325] border border-white/15 text-[#ededed] text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <span>▶</span>
                  <span>Replay 30s tour</span>
                </button>
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-medium text-center transition-colors cursor-pointer"
                >
                  Create escrow account &rsaquo;
                </button>
              </div>
            </div>
          )}

          {/* Bottom Interactive Timeline Controls */}
          <div className="relative z-10 space-y-3 pt-4">
            {/* Progress Track (Single accent #4cc38a per Unslop Pass 2) */}
            <div className="w-full h-1.5 rounded-full bg-[#232325] overflow-hidden">
              <div
                className="h-full bg-[#4cc38a]"
                style={{ width: `${overallPercent}%` }}
              />
            </div>

            {/* Play/Pause + Chapter Pills (Horizontally swipeable on mobile) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="self-start px-4 py-2 min-h-[38px] rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <span>{isPlaying ? '⏸' : '▶'}</span>
                <span>{isPlaying ? 'Pause' : hasEnded ? 'Replay' : 'Play'}</span>
              </button>

              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
                {CHAPTERS.map((ch) => {
                  const isCurrent = activeChapter.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleJumpToChapter(ch.start)}
                      className={`min-w-0 px-2.5 py-1.5 min-h-[36px] rounded-[6px] text-[11px] font-mono text-center transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#4cc38a]/15 text-[#4cc38a] border border-[#4cc38a]/40'
                          : 'bg-[#19191b] text-[#a1a1a6] border border-white/[0.08] hover:text-[#ededed]'
                      }`}
                    >
                      {ch.short}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

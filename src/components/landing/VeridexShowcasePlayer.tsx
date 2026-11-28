import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface VeridexShowcasePlayerProps {
  onGetStarted: () => void;
  onLaunchJuryDemo?: () => void;
}

const SCENARIO_DURATION_MS = 3500;

export function VeridexShowcasePlayer({
  onGetStarted,
  onLaunchJuryDemo,
}: VeridexShowcasePlayerProps) {
  const [scenarioIdx, setScenarioIdx] = useState<0 | 1 | 2>(0);
  const [progressPct, setProgressPct] = useState(0);

  // 100% Automatic 3.5-Second Looping Visual Scenario Theater (No manual toggles)
  useEffect(() => {
    const tickMs = 50;
    const step = (tickMs / SCENARIO_DURATION_MS) * 100;

    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev + step >= 100) {
          setScenarioIdx((idx) => ((idx + 1) % 3) as 0 | 1 | 2);
          return 0;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [scenarioIdx]);

  const handleOpenLiveTest = () => {
    if (onLaunchJuryDemo) {
      onLaunchJuryDemo();
    } else {
      window.location.hash = '#jury-speed-demo';
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  // SVG circular progress ring geometry (r = 12 => circumference ≈ 75.4)
  const ringCircumference = 2 * Math.PI * 12;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  const scenarioTitles = [
    '01 · Scope Mismatch Blocked (₹0)',
    '02 · Half-Finished Code Rejected (2/3)',
    '03 · 100% Verified → UPI Payout & Privacy Shield',
  ] as const;

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5">
      {/* AUTOMATIC 3-SCENARIO VISUAL THEATER (Zero manual toggles, pure animated vector graphics) */}
      <div className="rounded-3xl bg-[#0F172A] text-white border border-white/10 p-5 sm:p-8 shadow-2xl overflow-hidden relative">
        {/* Ambient Studio Glow Matching Active Auto-Scenario */}
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            scenarioIdx === 0
              ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(225,29,72,0.20),transparent_68%)]'
              : scenarioIdx === 1
              ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(245,158,11,0.18),transparent_68%)]'
              : 'bg-[radial-gradient(circle_at_50%_45%,rgba(16,185,129,0.22),transparent_68%)]'
          }`}
        />

        {/* Top Theater Header: Active Scenario Title + Automatic 3.5s Progress Ring + 3 Step Dots */}
        <div className="relative z-10 flex items-center justify-between gap-3 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            {/* Smooth SVG Progress Ring */}
            <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
              <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
                <circle
                  cx="16"
                  cy="16"
                  r="12"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="16"
                  cy="16"
                  r="12"
                  fill="none"
                  stroke={
                    scenarioIdx === 0
                      ? '#F43F5E'
                      : scenarioIdx === 1
                      ? '#F59E0B'
                      : '#10B981'
                  }
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <strong className="absolute text-[10px] font-mono text-white">
                0{scenarioIdx + 1}
              </strong>
            </div>

            <h3 className="text-sm sm:text-lg font-semibold tracking-tight text-white truncate">
              {scenarioTitles[scenarioIdx]}
            </h3>
          </div>

          {/* Automatic Scenario Indicator Bars */}
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  scenarioIdx === i
                    ? i === 0
                      ? 'w-7 bg-rose-500'
                      : i === 1
                      ? 'w-7 bg-amber-400'
                      : 'w-7 bg-[#10B981]'
                    : 'w-2 bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* CENTER PURE VISUAL ANIMATION STAGE (No text paragraphs, pure moving vector choreography) */}
        <div className="relative z-10 min-h-[260px] sm:min-h-[300px] flex items-center justify-center py-6">
          {/* =================================================================
              AUTO-SCENARIO A (0): Scope Mismatch Blocked (₹0) — Red Visual Loop
             ================================================================= */}
          {scenarioIdx === 0 && (
            <motion.div
              key="auto-scenario-a"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-2xl"
            >
              <svg
                viewBox="0 0 600 210"
                className="w-full h-auto overflow-visible"
                role="img"
                aria-label="Scope mismatch blocked at AI gate with zero rupees released"
              >
                {/* Horizontal Conduit Track: GitHub (100) -> AI Gate (300) -> INR Vault (500) */}
                <line
                  x1="130"
                  y1="105"
                  x2="270"
                  y2="105"
                  stroke="#F43F5E"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1="330"
                  y1="105"
                  x2="470"
                  y2="105"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="4"
                  strokeDasharray="7 7"
                  strokeLinecap="round"
                />

                {/* Traveling Red Mismatched Code Block from GitHub toward AI Gate */}
                <motion.g
                  initial={{ x: 135, opacity: 0 }}
                  animate={{ x: [135, 242, 242], opacity: [0, 1, 0] }}
                  transition={{
                    duration: 1.7,
                    repeat: Infinity,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <rect
                    x="0"
                    y="87"
                    width="36"
                    height="36"
                    rx="9"
                    fill="#E11D48"
                    stroke="#FDA4AF"
                    strokeWidth="2"
                  />
                  <path
                    d="M12 99L24 111M24 99L12 111"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </motion.g>

                {/* Node 1: GitHub Icon (x=95, y=105) */}
                <g transform="translate(55, 65)">
                  <rect
                    width="80"
                    height="80"
                    rx="22"
                    fill="#1E293B"
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth="2"
                  />
                  <circle cx="28" cy="28" r="5" fill="none" stroke="#F8FAFC" strokeWidth="2.4" />
                  <circle cx="52" cy="28" r="5" fill="none" stroke="#F8FAFC" strokeWidth="2.4" />
                  <circle cx="40" cy="54" r="5" fill="none" stroke="#F8FAFC" strokeWidth="2.4" />
                  <path
                    d="M28 33v5a8 8 0 008 8h8a8 8 0 008-8v-5M40 46v3"
                    fill="none"
                    stroke="#F8FAFC"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <text
                    x="40"
                    y="104"
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    GitHub PR
                  </text>
                </g>

                {/* Animated Red Laser Barrier Dropping Down + Shield Icon (✕) at Center (x=300) */}
                <motion.line
                  x1="300"
                  y1="25"
                  x2="300"
                  y2="185"
                  stroke="#F43F5E"
                  strokeWidth="4"
                  strokeLinecap="round"
                  initial={{ y2: 40 }}
                  animate={{ y2: 185 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                />

                <g transform="translate(256, 61)">
                  <motion.rect
                    width="88"
                    height="88"
                    rx="24"
                    fill="#9F1239"
                    stroke="#F43F5E"
                    strokeWidth="3"
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                  {/* Shield + X Vector */}
                  <path
                    d="M44 18L66 26V44C66 59 56 70 44 74C32 70 22 59 22 44V26L44 18Z"
                    fill="#E11D48"
                    stroke="#FDA4AF"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M36 38L52 54M52 38L36 54"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <text
                    x="44"
                    y="112"
                    textAnchor="middle"
                    fill="#FDA4AF"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    ✕ Blocked
                  </text>
                </g>

                {/* Node 3: Tightly Padlocked INR Vault Safe (₹0) (x=505) */}
                <g transform="translate(465, 65)">
                  <rect
                    width="80"
                    height="80"
                    rx="22"
                    fill="#1E293B"
                    stroke="#475569"
                    strokeWidth="2.5"
                  />
                  {/* Closed Padlock Vector */}
                  <path
                    d="M31 37V30a9 9 0 0118 0v7"
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <rect
                    x="25"
                    y="37"
                    width="30"
                    height="24"
                    rx="6"
                    fill="#0F172A"
                    stroke="#94A3B8"
                    strokeWidth="2.4"
                  />
                  <text
                    x="40"
                    y="53"
                    textAnchor="middle"
                    fill="#F43F5E"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    ₹0
                  </text>
                  <text
                    x="40"
                    y="104"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    Vault Locked
                  </text>
                </g>
              </svg>
            </motion.div>
          )}

          {/* =================================================================
              AUTO-SCENARIO B (1): Half-Finished Code Rejected (2/3) — Amber/Red Loop
             ================================================================= */}
          {scenarioIdx === 1 && (
            <motion.div
              key="auto-scenario-b"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-2xl"
            >
              <svg
                viewBox="0 0 600 220"
                className="w-full h-auto overflow-visible"
                role="img"
                aria-label="Two passed blocks and one failed third block rejected, returning funds to Client Shield"
              >
                {/* 3 Feature Blocks Passing Under Scanner Beam (2 Green ✓ + 1 Flashing Amber/Red ✕) */}
                {/* Block 1: Green ✓ */}
                <g transform="translate(55, 42)">
                  <rect
                    width="72"
                    height="62"
                    rx="16"
                    fill="rgba(16,185,129,0.16)"
                    stroke="#10B981"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M25 32l8 8 16-16"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="36"
                    y="82"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    1/3 ✓
                  </text>
                </g>

                {/* Block 2: Green ✓ */}
                <g transform="translate(145, 42)">
                  <rect
                    width="72"
                    height="62"
                    rx="16"
                    fill="rgba(16,185,129,0.16)"
                    stroke="#10B981"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M25 32l8 8 16-16"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="36"
                    y="82"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    2/3 ✓
                  </text>
                </g>

                {/* Block 3: Flashing Amber/Red Warning Block Flagged by Scanner Beam */}
                <g transform="translate(235, 42)">
                  <motion.rect
                    width="76"
                    height="62"
                    rx="16"
                    fill="rgba(245,158,11,0.22)"
                    stroke="#F59E0B"
                    strokeWidth="3"
                    animate={{
                      stroke: ['#F59E0B', '#F43F5E', '#F59E0B'],
                      scale: [1, 1.06, 1],
                    }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                  />
                  <path
                    d="M38 18L54 46H22L38 18Z"
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <line x1="38" y1="28" x2="38" y2="36" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="38" cy="41" r="1.5" fill="#FBBF24" />
                  <text
                    x="38"
                    y="82"
                    textAnchor="middle"
                    fill="#FCD34D"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    3/3 ✕
                  </text>
                </g>

                {/* Vertical Sweeping Scanner Laser Beam Over the 3 Blocks */}
                <motion.line
                  x1="50"
                  y1="26"
                  x2="50"
                  y2="112"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  animate={{ x1: [55, 295, 273], x2: [55, 295, 273] }}
                  transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                />

                {/* Vault Arrow Curving Back Toward Client Shield Icon ("Protected") */}
                <motion.path
                  d="M 335 74 C 390 74, 415 165, 210 172"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                />
                {/* Arrowhead pointing to Client Shield */}
                <polygon points="210,165 196,172 210,179" fill="#F59E0B" />

                {/* Client Shield Icon (Protected) */}
                <g transform="translate(88, 142)">
                  <rect
                    width="105"
                    height="56"
                    rx="16"
                    fill="#1E293B"
                    stroke="#10B981"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M28 15L42 20V30C42 39 36 45 28 48C20 45 14 39 14 30V20L28 15Z"
                    fill="rgba(16,185,129,0.22)"
                    stroke="#34D399"
                    strokeWidth="2"
                  />
                  <text
                    x="68"
                    y="33"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    Protected
                  </text>
                </g>

                {/* Right Vault Node Remaining Unreleased (₹0) */}
                <g transform="translate(455, 52)">
                  <rect
                    width="90"
                    height="90"
                    rx="24"
                    fill="#1E293B"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                  />
                  <text
                    x="45"
                    y="46"
                    textAnchor="middle"
                    fill="#FCD34D"
                    fontSize="15"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    2/3
                  </text>
                  <text
                    x="45"
                    y="66"
                    textAnchor="middle"
                    fill="#FDA4AF"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    ₹0 Paid
                  </text>
                </g>
              </svg>
            </motion.div>
          )}

          {/* =================================================================
              AUTO-SCENARIO C (2): 100% Verified -> Instant UPI Payout & Privacy Shield
             ================================================================= */}
          {scenarioIdx === 2 && (
            <motion.div
              key="auto-scenario-c"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-2xl"
            >
              <svg
                viewBox="0 0 620 225"
                className="w-full h-auto overflow-visible"
                role="img"
                aria-label="Three verified emerald blocks unlock the vault, stream rupees to developer phone with automatic privacy lens, and pop open the ZIP archive"
              >
                {/* 3 Glowing Emerald ✓ Blocks Passing Cleanly Through AI Gate */}
                {[0, 1, 2].map((bIdx) => (
                  <g key={bIdx} transform={`translate(${24 + bIdx * 42}, 76)`}>
                    <rect
                      width="36"
                      height="52"
                      rx="10"
                      fill="rgba(16,185,129,0.22)"
                      stroke="#10B981"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M11 26l5 5 10-10"
                      fill="none"
                      stroke="#6EE7B7"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ))}
                <text
                  x="85"
                  y="152"
                  textAnchor="middle"
                  fill="#6EE7B7"
                  fontSize="12"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  3/3 Verified ✓
                </text>

                {/* Open Vault Padlock Physically Unlatching (Center-Left, x=215) */}
                <g transform="translate(185, 62)">
                  <rect
                    width="78"
                    height="78"
                    rx="22"
                    fill="#064E3B"
                    stroke="#10B981"
                    strokeWidth="2.8"
                  />
                  {/* Unlatched Shackle Animating Upward */}
                  <motion.path
                    d="M28 34V24a11 11 0 0122 0"
                    fill="none"
                    stroke="#6EE7B7"
                    strokeWidth="3"
                    strokeLinecap="round"
                    initial={{ y: 6 }}
                    animate={{ y: -3 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <rect
                    x="23"
                    y="35"
                    width="32"
                    height="24"
                    rx="6"
                    fill="#10B981"
                  />
                  <text
                    x="39"
                    y="102"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    Unlatched
                  </text>
                </g>

                {/* Animated Rupee Coins / Particles (₹) Streaming into Developer UPI Phone */}
                <line
                  x1="268"
                  y1="101"
                  x2="352"
                  y2="101"
                  stroke="#10B981"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {[0, 1, 2].map((coinIdx) => (
                  <motion.g
                    key={coinIdx}
                    initial={{ x: 272, opacity: 0 }}
                    animate={{ x: [272, 345], opacity: [0, 1, 0] }}
                    transition={{
                      duration: 1.4,
                      delay: coinIdx * 0.42,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                  >
                    <circle cx="0" cy="101" r="11" fill="#10B981" stroke="#A7F3D0" strokeWidth="2" />
                    <text
                      x="0"
                      y="105"
                      textAnchor="middle"
                      fill="#022C22"
                      fontSize="12"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      ₹
                    </text>
                  </motion.g>
                ))}

                {/* Developer UPI Phone Icon + Automatic Frosted Privacy Lens Sweeping Across •••• 4821 */}
                <g transform="translate(358, 36)">
                  <rect
                    width="118"
                    height="132"
                    rx="22"
                    fill="#1E293B"
                    stroke="#10B981"
                    strokeWidth="2.5"
                  />
                  {/* Phone Speaker Notch */}
                  <rect x="44" y="10" width="30" height="4" rx="2" fill="#475569" />
                  {/* Green UPI Check Badge */}
                  <circle cx="59" cy="40" r="14" fill="rgba(16,185,129,0.22)" stroke="#10B981" strokeWidth="2" />
                  <path
                    d="M53 40l4 4 9-9"
                    fill="none"
                    stroke="#6EE7B7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="59"
                    y="72"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="13"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    +₹25,000
                  </text>

                  {/* Bank Digits Box */}
                  <rect
                    x="14"
                    y="84"
                    width="90"
                    height="28"
                    rx="8"
                    fill="#0F172A"
                    stroke="rgba(255,255,255,0.14)"
                  />
                  <text
                    x="59"
                    y="102"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    •••• 4821
                  </text>

                  {/* Automatic Frosted Privacy Lens Sweeping Across Bank Digits */}
                  <motion.rect
                    x="14"
                    y="84"
                    width="46"
                    height="28"
                    rx="8"
                    fill="rgba(16,185,129,0.32)"
                    stroke="#6EE7B7"
                    strokeWidth="1.5"
                    animate={{ x: [14, 58, 14] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />

                  <text
                    x="59"
                    y="154"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    UPI + Privacy
                  </text>
                </g>

                {/* 3D .ZIP Folder Popping Open (🔓) (Right, x=512) */}
                <g transform="translate(506, 62)">
                  <motion.rect
                    width="82"
                    height="78"
                    rx="22"
                    fill="#059669"
                    stroke="#A7F3D0"
                    strokeWidth="2.5"
                    initial={{ scale: 0.9 }}
                    animate={{ scale: [0.95, 1.04, 1] }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <path
                    d="M41 20L59 29L41 38L23 29L41 20Z"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M23 33V49L41 58L59 49V33"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <text
                    x="41"
                    y="102"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    🔓 .ZIP Open
                  </text>
                </g>
              </svg>
            </motion.div>
          )}
        </div>
      </div>

      {/* FULL-WIDTH INSTANT SANDBOX LAUNCH BAR */}
      <div className="rounded-3xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border border-white/10 shadow-xl">
        <div className="space-y-2 max-w-2xl min-w-0">
          <div className="text-xs font-mono font-semibold text-[#6EE7B7]">
            ⚡ 45-Second Live Proof
          </div>
          <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-white leading-snug">
            Test any public GitHub repo against 3 requirements right now.
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={handleOpenLiveTest}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer shadow-sm"
          >
            Launch 45-Sec Live Repo Test &rarr;
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer"
          >
            Start Full Contract &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

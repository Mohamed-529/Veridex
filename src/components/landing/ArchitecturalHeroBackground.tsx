import React from 'react';

/**
 * Animated architectural line-art SVG background for the Veridex landing hero.
 * Parallel multi-line geometric tracks loop and interlock diagonally across the viewport
 * in muted dark emerald (#15803D) and slate (#102A24) at 12–15% opacity over #F8F9FA,
 * with a soft radial off-white center mask so hero text and signup controls remain razor sharp.
 */
export function ArchitecturalHeroBackground() {
  // Helper offsets for parallel architectural track bundles
  const parallelOffsets = [-24, -12, 0, 12, 24];
  const minorOffsets = [-14, 0, 14];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#F7F5EE] select-none"
    >
      <svg
        viewBox="0 0 1440 820"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
      >
        <defs>
          {/* Soft viewport edge fade so tracks enter & exit seamlessly */}
          <linearGradient id="veridex-arch-fade-x" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F7F5EE" stopOpacity="0.65" />
            <stop offset="22%" stopColor="#F7F5EE" stopOpacity="1" />
            <stop offset="78%" stopColor="#F7F5EE" stopOpacity="1" />
            <stop offset="100%" stopColor="#F7F5EE" stopOpacity="0.7" />
          </linearGradient>
        </defs>

        {/* ================================================================ */}
        {/* TRACK SYSTEM A: Main Diagonal Ascending Interlocking Loop (SW->NE) */}
        {/* ================================================================ */}
        <g opacity="0.14">
          {parallelOffsets.map((d, idx) => {
            const pathD = `M ${-140 + d} ${780 + d * 0.65}
              L ${210 + d} ${430 + d * 0.65}
              Q ${250 + d} ${390 + d * 0.65} ${306 + d} ${390 + d * 0.65}
              L ${515 + d} ${390 + d * 0.65}
              Q ${570 + d} ${390 + d * 0.65} ${610 + d} ${350 + d * 0.65}
              L ${845 + d} ${115 + d * 0.65}
              Q ${885 + d} ${75 + d * 0.65} ${940 + d} ${75 + d * 0.65}
              L ${1580 + d} ${75 + d * 0.65}`;

            const strokeColor = idx % 2 === 0 ? '#15803D' : '#102A24';
            return (
              <g key={`track-a-${idx}`}>
                {/* Subtle continuous base architectural rail */}
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth={idx === 2 ? '1.35' : '1'}
                  strokeOpacity="0.45"
                  strokeLinecap="round"
                />
                {/* Animated flowing stroke segment */}
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth={idx === 2 ? '1.6' : '1.15'}
                  strokeDasharray={idx % 2 === 0 ? '130 290' : '90 330'}
                  strokeLinecap="round"
                  className={idx % 2 === 0 ? 'veridex-arch-flow' : 'veridex-arch-flow-slow'}
                />
              </g>
            );
          })}
        </g>

        {/* ================================================================ */}
        {/* TRACK SYSTEM B: Interlocking Counter-Diagonal Ribbon (NW -> SE)  */}
        {/* ================================================================ */}
        <g opacity="0.13">
          {parallelOffsets.map((d, idx) => {
            const pathD = `M ${-100 + d} ${85 - d * 0.55}
              L ${245 + d} ${85 - d * 0.55}
              Q ${305 + d} ${85 - d * 0.55} ${348 + d} ${128 - d * 0.55}
              L ${690 + d} ${470 - d * 0.55}
              Q ${735 + d} ${515 - d * 0.55} ${798 + d} ${515 - d * 0.55}
              L ${1035 + d} ${515 - d * 0.55}
              Q ${1095 + d} ${515 - d * 0.55} ${1138 + d} ${558 - d * 0.55}
              L ${1540 + d} ${960 - d * 0.55}`;

            const strokeColor = idx % 2 === 1 ? '#15803D' : '#102A24';
            return (
              <g key={`track-b-${idx}`}>
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth={idx === 2 ? '1.3' : '1'}
                  strokeOpacity="0.42"
                  strokeLinecap="round"
                />
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth={idx === 2 ? '1.5' : '1.1'}
                  strokeDasharray={idx % 2 === 0 ? '110 310' : '150 270'}
                  strokeLinecap="round"
                  className="veridex-arch-flow-rev"
                />
              </g>
            );
          })}
        </g>

        {/* ================================================================ */}
        {/* TRACK SYSTEM C: Closed Interlocking Architectural Diamond Loops  */}
        {/* ================================================================ */}
        <g opacity="0.145">
          {minorOffsets.map((d, idx) => {
            const leftLoop = `M ${120 + d} ${220}
              L ${340} ${0 + d}
              L ${560 - d} ${220}
              L ${340} ${440 - d}
              Z`;
            const rightLoop = `M ${860 + d} ${570}
              L ${1120} ${310 + d}
              L ${1380 - d} ${570}
              L ${1120} ${830 - d}
              Z`;
            const strokeColor = idx === 1 ? '#15803D' : '#102A24';
            return (
              <g key={`loop-${idx}`}>
                <path
                  d={leftLoop}
                  stroke={strokeColor}
                  strokeWidth="1.05"
                  strokeOpacity="0.45"
                  strokeLinejoin="round"
                />
                <path
                  d={leftLoop}
                  stroke={strokeColor}
                  strokeWidth="1.35"
                  strokeDasharray="105 315"
                  strokeLinecap="round"
                  className={idx % 2 === 0 ? 'veridex-arch-flow' : 'veridex-arch-flow-rev'}
                />
                <path
                  d={rightLoop}
                  stroke={strokeColor}
                  strokeWidth="1.05"
                  strokeOpacity="0.45"
                  strokeLinejoin="round"
                />
                <path
                  d={rightLoop}
                  stroke={strokeColor}
                  strokeWidth="1.35"
                  strokeDasharray="120 300"
                  strokeLinecap="round"
                  className={idx % 2 === 0 ? 'veridex-arch-flow-rev' : 'veridex-arch-flow-slow'}
                />
              </g>
            );
          })}
        </g>

        {/* ================================================================ */}
        {/* TRACK SYSTEM D: Lower Diagonal Return Arc (Left-Bottom -> Right) */}
        {/* ================================================================ */}
        <g opacity="0.125">
          {minorOffsets.map((d, idx) => {
            const pathD = `M ${-60} ${650 + d}
              L ${260} ${650 + d}
              Q ${320} ${650 + d} ${365} ${695 + d}
              L ${470} ${800 + d}
              M ${660 + d} ${840}
              L ${985 + d} ${515}
              Q ${1030 + d} ${470} ${1090 + d} ${470}
              L ${1520} ${470 + d}`;

            const strokeColor = idx === 1 ? '#15803D' : '#102A24';
            return (
              <g key={`track-d-${idx}`}>
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth="1"
                  strokeOpacity="0.4"
                />
                <path
                  d={pathD}
                  stroke={strokeColor}
                  strokeWidth="1.3"
                  strokeDasharray="95 325"
                  strokeLinecap="round"
                  className="veridex-arch-flow-slow"
                />
              </g>
            );
          })}
        </g>
      </svg>

      {/* Subtle radial warm-ivory (#F7F5EE) center mask so hero headline, cards, email input & buttons stay razor sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 64% at 32% 48%, rgba(247, 245, 238, 0.94) 0%, rgba(247, 245, 238, 0.78) 46%, rgba(247, 245, 238, 0.12) 86%, rgba(247, 245, 238, 0) 100%)',
        }}
      />
      {/* Gentle bottom fade into next section (#F7F5EE) */}
      <div
        className="absolute inset-x-0 bottom-0 h-20"
        style={{
          background: 'linear-gradient(to bottom, rgba(247, 245, 238, 0), rgba(247, 245, 238, 0.96))',
        }}
      />
    </div>
  );
}

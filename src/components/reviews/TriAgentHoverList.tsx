import React, { useState } from 'react';

interface TriAgentHoverListProps {
  verifiedCount: number;
  totalCount: number;
  coveragePct: number;
  commitSha?: string;
  riskSeverity: string;
  arbitratorOutcome: string;
  onInspectReasoning: () => void;
}

export function TriAgentHoverList({
  verifiedCount,
  totalCount,
  coveragePct,
  commitSha = '55615cf',
  riskSeverity,
  arbitratorOutcome,
  onInspectReasoning,
}: TriAgentHoverListProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const agents = [
    {
      num: '01',
      title: 'EVIDENCE AGENT',
      description: `Verified ${verifiedCount}/${totalCount} contractual proofs against real GitHub commit ${commitSha.slice(0, 7)} and ${coveragePct}% automated test coverage.`,
      cardGradient: 'from-[#0f172a] via-[#1e293b] to-[#0b1f17]',
      cardAccent: 'text-[#3fb950]',
      cardTag: 'GITHUB + CI PROOF',
      cardHeadline: `${verifiedCount}/${totalCount} Verified`,
      cardLines: [
        `Commit: ${commitSha.slice(0, 7)} ✓`,
        `Tests: ${coveragePct}% Passing ✓`,
        'PR Telemetry Matched ✓',
      ],
    },
    {
      num: '02',
      title: 'RISK AGENT',
      description: `Security & dependency audit complete with severity ${riskSeverity}. Zero critical CVEs or leaked credentials detected.`,
      cardGradient: 'from-[#1a1025] via-[#2e1065] to-[#0f172a]',
      cardAccent: 'text-[#c084fc]',
      cardTag: 'SECURITY AUDIT',
      cardHeadline: `Risk: ${riskSeverity}`,
      cardLines: [
        'Critical / High CVEs: 0 ✓',
        'Secret Scan: Clean ✓',
        'Dependency Tree: Verified ✓',
      ],
    },
    {
      num: '03',
      title: 'ARBITRATOR AGENT',
      description: `Mapped all evidence against contractual acceptance criteria and produced advisory consensus verdict: ${arbitratorOutcome}.`,
      cardGradient: 'from-[#064e3b] via-[#0b1f17] to-[#022c22]',
      cardAccent: 'text-[#c8f542]',
      cardTag: 'CONSENSUS VERDICT',
      cardHeadline: `Verdict: ${arbitratorOutcome}`,
      cardLines: [
        'AC-1 Core Logic: Passed ✓',
        'AC-2 Test Threshold: Passed ✓',
        'AC-3 Security Gate: Passed ✓',
      ],
    },
  ];

  return (
    <div className="w-full rounded-[28px] bg-[#f4f3ef] border border-[#0b1f17]/10 overflow-hidden shadow-xs select-none">
      {agents.map((agent, idx) => {
        const isActive = idx === activeIdx;

        return (
          <div
            key={agent.num}
            role="button"
            tabIndex={0}
            aria-expanded={isActive}
            onMouseEnter={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                setActiveIdx(idx);
              }
            }}
            onClick={() => {
              if (isActive) {
                onInspectReasoning();
              } else {
                setActiveIdx(idx);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (isActive) onInspectReasoning();
                else setActiveIdx(idx);
              }
            }}
            className={`relative border-b last:border-b-0 border-[#0b1f17]/10 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
              isActive
                ? 'bg-[#e9e7e0] py-7 sm:py-9 px-5 sm:px-8'
                : 'bg-[#f4f3ef] hover:bg-[#efede7] py-5 sm:py-6 px-5 sm:px-8'
            }`}
          >
            {/* Top Main Editorial Row: Number | Big Uppercase Title | Circular Arrow */}
            <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-6">
              {/* Left Big Number */}
              <span
                className={`text-2xl sm:text-4xl font-bold tracking-tight font-mono transition-colors duration-300 shrink-0 ${
                  isActive ? 'text-[#0b1f17]' : 'text-[#0b1f17]/35'
                }`}
              >
                {agent.num}
              </span>

              {/* Center Big Editorial Uppercase Heading */}
              <h3
                className={`flex-1 text-center text-lg sm:text-3xl lg:text-[32px] font-bold tracking-[-0.02em] uppercase transition-colors duration-300 truncate ${
                  isActive ? 'text-[#0b1f17]' : 'text-[#0b1f17]/35'
                }`}
              >
                {agent.title}
              </h3>

              {/* Right Circular Black Arrow Button (↗ rotates to → when active) */}
              <button
                type="button"
                aria-label={`Inspect ${agent.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isActive) onInspectReasoning();
                  else setActiveIdx(idx);
                }}
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-sm sm:text-base font-bold transition-all duration-300 shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0b1f17] text-white shadow-md scale-105'
                    : 'bg-[#0b1f17]/80 text-white/85 hover:bg-[#0b1f17]'
                }`}
              >
                <span
                  className={`inline-block transition-transform duration-300 ${
                    isActive ? 'rotate-0' : '-rotate-45'
                  }`}
                >
                  &rarr;
                </span>
              </button>
            </div>

            {/* Expanded Editorial Detail + Swinging Angled Picture Card (Exact Scrolltide Hover List Effect) */}
            <div
              className={`grid transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isActive ? 'grid-rows-[1fr] opacity-100 mt-4 sm:mt-5' : 'grid-rows-[0fr] opacity-0 mt-0'
              }`}
            >
              <div className="overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-1 pb-2">
                  {/* Left-Center Editorial Description */}
                  <div className="md:col-span-6 md:pl-12 space-y-2.5 text-left">
                    <p className="text-xs sm:text-sm text-[#3d5248] leading-relaxed max-w-sm">
                      {agent.description}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#1f883d]">
                      <span>Click row to inspect full AI trace</span>
                      <span>&rarr;</span>
                    </span>
                  </div>

                  {/* Right-Center Swinging Tilted Visual Card (Swings from steep angle -> settles at slight lean) */}
                  <div className="md:col-span-6 flex justify-center md:justify-end pr-0 sm:pr-6">
                    <div
                      className={`w-full max-w-[270px] rounded-2xl bg-gradient-to-br ${agent.cardGradient} text-white p-4 shadow-[0_18px_40px_-10px_rgba(11,31,23,0.45)] border border-white/15 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? 'opacity-100 translate-y-0 -rotate-2 scale-100'
                          : 'opacity-0 translate-y-4 -rotate-12 scale-90'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-white/65 mb-2">
                        <span>{agent.cardTag}</span>
                        <span className={`font-bold ${agent.cardAccent}`}>LIVE</span>
                      </div>
                      <div className={`text-lg font-bold tracking-tight mb-2.5 ${agent.cardAccent}`}>
                        {agent.cardHeadline}
                      </div>
                      <div className="space-y-1 text-[11px] font-mono text-white/90">
                        {agent.cardLines.map((line) => (
                          <div key={line} className="truncate">
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

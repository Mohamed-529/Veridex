import React, { useState } from 'react';

interface StepItem {
  num: number;
  label: string;
  status: 'done' | 'active' | 'upcoming';
  caption: string;
}

const STEPS: StepItem[] = [
  {
    num: 1,
    label: 'Idea Shared',
    status: 'done',
    caption: 'You shared your project requirements and safely reserved the budget with Razorpay Test Mode.',
  },
  {
    num: 2,
    label: 'Being Built',
    status: 'active',
    caption: 'Your developer is actively building your app right now and preparing the live delivery.',
  },
  {
    num: 3,
    label: 'AI Checked',
    status: 'upcoming',
    caption: 'Once submitted, our smart assistant checks every feature and gives you a plain-English report.',
  },
  {
    num: 4,
    label: 'You Approve',
    status: 'upcoming',
    caption: 'Only when you tap Approve does Razorpay release the payment to your developer.',
  },
];

/**
 * Lightweight Scrolltide-inspired Step Path for non-technical Clients.
 * Interactive glowing progress path with plain-English step details on tap/hover.
 */
export function ClientStepPath() {
  const [selectedStep, setSelectedStep] = useState<number>(2);
  const current = STEPS.find((s) => s.num === selectedStep) ?? STEPS[1];
  const progressPct = ((selectedStep - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="space-y-4">
      {/* Connected Step Path Track */}
      <div className="relative pt-1">
        {/* Background Rail */}
        <div
          aria-hidden="true"
          className="absolute top-5 left-6 right-6 h-1 rounded-full bg-[#eaeef2]"
        />
        {/* Active Emerald Progress Rail */}
        <div
          aria-hidden="true"
          className="absolute top-5 left-6 h-1 rounded-full bg-gradient-to-r from-[#1f883d] to-[#34d399] transition-all duration-400 ease-out"
          style={{ width: `calc((100% - 3rem) * ${progressPct / 100})` }}
        />

        {/* 4 Interactive Step Nodes */}
        <div className="relative z-10 grid grid-cols-4 gap-1.5">
          {STEPS.map((step) => {
            const isSelected = step.num === selectedStep;
            const isDone = step.status === 'done';
            const isActive = step.status === 'active';

            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setSelectedStep(step.num)}
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                    setSelectedStep(step.num);
                  }
                }}
                className="flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300 ${
                    isSelected
                      ? 'bg-[#0b1f17] border-[#1f883d] text-[#c8f542] scale-110 shadow-md'
                      : isDone
                      ? 'bg-[#1f883d] border-[#1f883d] text-white'
                      : isActive
                      ? 'bg-[#e9efe6] border-[#1f883d] text-[#0b1f17]'
                      : 'bg-white border-[#d0d7de] text-[#59636e] group-hover:border-[#1f883d]'
                  }`}
                >
                  {isDone ? '✓' : step.num}
                </span>
                <span
                  className={`text-[11px] text-center leading-tight transition-colors ${
                    isSelected ? 'font-bold text-[#0b1f17]' : 'font-medium text-[#59636e]'
                  }`}
                >
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Plain-English Active Step Caption */}
      <div className="p-3.5 rounded-2xl bg-[#f6f8fa] border border-[#eaeef2] text-xs text-[#3d5248] leading-relaxed flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[#dafbe1] text-[#116329] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
          {current.num}
        </span>
        <div>
          <span className="font-bold text-[#0b1f17]">{current.label}: </span>
          <span>{current.caption}</span>
        </div>
      </div>
    </div>
  );
}

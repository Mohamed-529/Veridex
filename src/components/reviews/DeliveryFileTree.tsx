import React, { useState } from 'react';

interface DeliveryFileTreeProps {
  repoName?: string;
  commitSha?: string;
  passedTests?: number;
  totalTests?: number;
}

interface TreeFile {
  id: string;
  folder: string;
  name: string;
  diff: string;
  status: 'VERIFIED' | 'CLEAN';
  note: string;
}

const DEFAULT_FILES: TreeFile[] = [
  {
    id: 'f1',
    folder: 'src',
    name: 'App.tsx',
    diff: '+142 -18',
    status: 'VERIFIED',
    note: 'Core user journey, state transitions, and responsive mobile layout verified against AC-1.',
  },
  {
    id: 'f2',
    folder: 'src',
    name: 'BookingFlow.tsx',
    diff: '+96 -4',
    status: 'VERIFIED',
    note: 'Interactive selection flow and input validation passed all unit checks.',
  },
  {
    id: 'f3',
    folder: 'tests',
    name: 'milestone.spec.ts',
    diff: '+84 -0',
    status: 'CLEAN',
    note: 'Automated regression and boundary test suite executed with zero failures.',
  },
  {
    id: 'f4',
    folder: 'root',
    name: 'package.json',
    diff: '+4 -1',
    status: 'CLEAN',
    note: 'Dependency manifest scanned by Risk Agent — 0 Critical/High CVEs found.',
  },
];

/**
 * Lightweight Scrolltide-inspired Interactive File Tree for Stage 1 Delivery Evidence.
 */
export function DeliveryFileTree({
  repoName = 'Morfikos-flight-booking',
  commitSha = '55615cf',
  passedTests = 64,
  totalTests = 64,
}: DeliveryFileTreeProps) {
  const [srcOpen, setSrcOpen] = useState(true);
  const [testsOpen, setTestsOpen] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('f1');

  const selectedFile = DEFAULT_FILES.find((f) => f.id === selectedId) ?? DEFAULT_FILES[0];

  return (
    <div className="rounded-2xl bg-[#0d1117] border border-[#30363d] text-[#c9d1d9] overflow-hidden font-mono text-xs shadow-sm">
      {/* Repo Header */}
      <div className="px-4 py-2.5 bg-[#161b22] border-b border-[#30363d] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[#3fb950]">⎇</span>
          <span className="font-semibold text-white truncate">{repoName}</span>
          <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-[#58a6ff]">
            {commitSha.slice(0, 7)}
          </span>
        </div>
        <span className="text-[10px] text-[#3fb950] font-semibold">
          ✓ {passedTests}/{totalTests} Tests
        </span>
      </div>

      {/* Tree + Active File Inspector */}
      <div className="grid grid-cols-1 sm:grid-cols-12">
        {/* Left Interactive Folder Tree */}
        <div className="sm:col-span-6 p-3 space-y-1 border-b sm:border-b-0 sm:border-r border-[#30363d]">
          {/* Folder: src/ */}
          <button
            type="button"
            onClick={() => setSrcOpen((p) => !p)}
            className="w-full flex items-center gap-1.5 px-2 py-1 rounded hover:bg-white/5 text-left text-[#8b949e] hover:text-white transition cursor-pointer"
          >
            <span>{srcOpen ? '▾' : '▸'}</span>
            <span>📁</span>
            <span className="font-semibold text-[#c9d1d9]">src/</span>
          </button>

          {srcOpen && (
            <div className="pl-5 space-y-0.5">
              {DEFAULT_FILES.filter((f) => f.folder === 'src').map((file) => {
                const active = file.id === selectedId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedId(file.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#238636]/25 text-white border border-[#3fb950]/40'
                        : 'text-[#8b949e] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="truncate">📄 {file.name}</span>
                    <span className="text-[10px] text-[#3fb950] shrink-0">{file.diff}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Folder: tests/ */}
          <button
            type="button"
            onClick={() => setTestsOpen((p) => !p)}
            className="w-full flex items-center gap-1.5 px-2 py-1 rounded hover:bg-white/5 text-left text-[#8b949e] hover:text-white transition cursor-pointer"
          >
            <span>{testsOpen ? '▾' : '▸'}</span>
            <span>📁</span>
            <span className="font-semibold text-[#c9d1d9]">tests/</span>
          </button>

          {testsOpen && (
            <div className="pl-5 space-y-0.5">
              {DEFAULT_FILES.filter((f) => f.folder === 'tests').map((file) => {
                const active = file.id === selectedId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedId(file.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#238636]/25 text-white border border-[#3fb950]/40'
                        : 'text-[#8b949e] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="truncate">🧪 {file.name}</span>
                    <span className="text-[10px] text-[#3fb950] shrink-0">{file.diff}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Root file: package.json */}
          {DEFAULT_FILES.filter((f) => f.folder === 'root').map((file) => {
            const active = file.id === selectedId;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                  active
                    ? 'bg-[#238636]/25 text-white border border-[#3fb950]/40'
                    : 'text-[#8b949e] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="truncate">📦 {file.name}</span>
                <span className="text-[10px] text-[#58a6ff] shrink-0">{file.diff}</span>
              </button>
            );
          })}
        </div>

        {/* Right File Inspection Note */}
        <div className="sm:col-span-6 p-4 flex flex-col justify-between gap-3 bg-[#0a0e14]">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-white font-semibold truncate">{selectedFile.name}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#238636]/25 text-[#3fb950] text-[10px] font-bold shrink-0">
                ✓ {selectedFile.status}
              </span>
            </div>
            <p className="text-[11px] font-sans text-[#9ea7b3] leading-relaxed">
              {selectedFile.note}
            </p>
          </div>
          <div className="text-[10px] text-[#8b949e] border-t border-[#30363d] pt-2">
            Diff telemetry: <span className="text-[#3fb950]">{selectedFile.diff}</span> lines inspected
          </div>
        </div>
      </div>
    </div>
  );
}

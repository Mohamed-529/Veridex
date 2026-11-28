import React from 'react';
import type { DeveloperShowcaseProfile } from '../../utils/developerProfiles.ts';

interface DeveloperFullProfileModalProps {
  profile: DeveloperShowcaseProfile | null;
  onClose: () => void;
  onSelectToHire?: (profile: DeveloperShowcaseProfile) => void;
}

export function DeveloperFullProfileModal({
  profile,
  onClose,
  onSelectToHire,
}: DeveloperFullProfileModalProps) {
  if (!profile) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-full-profile-title"
      className="fixed inset-0 z-50 bg-white overflow-y-auto flex flex-col font-sans"
    >
      {/* Top Sticky Full-Screen Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#eaeef2]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#f6f8fa] hover:bg-[#eaeef2] border border-[#d0d7de] text-xs sm:text-sm font-semibold text-[#0b1f17] transition cursor-pointer"
          >
            <span>&larr;</span>
            <span>Back to Developers</span>
          </button>

          {onSelectToHire && (
            <button
              type="button"
              onClick={() => {
                onSelectToHire(profile);
                onClose();
              }}
              className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#1f883d] hover:bg-[#1a7f37] text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              Hire {profile.name.split(' ')[0]} &rarr;
            </button>
          )}
        </div>
      </header>

      {/* Main Full-Screen Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 pb-28 sm:pb-12">
        {/* 1. HERO PROFILE HEADER */}
        <section className="rounded-3xl bg-[#0d1117] text-white p-6 sm:p-8 shadow-xl border border-[#30363d]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-xl sm:text-2xl font-bold flex items-center justify-center shadow-lg shrink-0 overflow-hidden ring-2 ring-white/25">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  profile.avatar
                )}
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#238636]/25 border border-[#3fb950]/50 text-[#3fb950] text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" />
                    {profile.availability}
                  </span>
                  {profile.isRegisteredUser && (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-300 text-[10px] font-mono font-semibold">
                      VERIFIED MEMBER
                    </span>
                  )}
                </div>
                <h1
                  id="dev-full-profile-title"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                >
                  {profile.name}
                </h1>
                <p className="text-sm sm:text-base text-[#9ea7b3]">
                  {profile.headline || 'Software Engineer on Veridex'}
                </p>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 shrink-0">
              <span className="text-[11px] font-mono uppercase text-[#8b949e]">Hourly Rate</span>
              <span className="text-2xl font-bold text-[#3fb950]">
                {profile.hourlyRate || 'Flexible'}
              </span>
            </div>
          </div>

          {/* Meta & External Links Row */}
          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs text-[#c9d1d9]">
            {profile.location && (
              <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                📍 {profile.location}
              </span>
            )}
            {profile.yearsExperience && (
              <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                💼 {profile.yearsExperience}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
              🚀 {profile.projects.length} Showcase {profile.projects.length === 1 ? 'Project' : 'Projects'}
            </span>
            {profile.githubUrl && (
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium transition"
              >
                GitHub Profile ↗
              </a>
            )}
            {profile.portfolioUrl && (
              <a
                href={profile.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-[#238636]/30 hover:bg-[#238636]/50 border border-[#3fb950]/50 text-[#3fb950] font-medium transition"
              >
                Live Portfolio ↗
              </a>
            )}
          </div>
        </section>

        {/* 2. ABOUT & SKILLS */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-3xl bg-[#f6f8fa] border border-[#eaeef2] p-6 space-y-3">
            <h2 className="text-base font-bold text-[#0b1f17]">About {profile.name}</h2>
            <p className="text-sm text-[#3d5248] leading-relaxed whitespace-pre-line">
              {profile.bio ||
                'This developer has joined Veridex and is ready to collaborate on verified milestone-based software projects.'}
            </p>
          </div>

          <div className="rounded-3xl bg-[#f6f8fa] border border-[#eaeef2] p-6 space-y-3">
            <h2 className="text-base font-bold text-[#0b1f17]">Skills &amp; Expertise</h2>
            {profile.skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#d0d7de] text-xs font-medium text-[#0b1f17]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#59636e]">No skills listed yet.</p>
            )}
          </div>
        </section>

        {/* 3. PORTFOLIO & SHOWCASE PROJECTS */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#0b1f17]">
                Portfolio &amp; Past Projects ({profile.projects.length})
              </h2>
              <p className="text-xs text-[#59636e] mt-0.5">
                Real work added by {profile.name} so you can review quality before hiring.
              </p>
            </div>
          </div>

          {profile.projects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profile.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="rounded-3xl bg-white border border-[#d0d7de] p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4 hover:border-[#1f883d]/60 transition"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-bold text-[#0b1f17]">{proj.title}</h3>
                      {proj.url && (
                        <a
                          href={proj.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 px-3 py-1 rounded-full bg-[#e9efe6] hover:bg-[#dafbe1] text-[#116329] text-xs font-semibold transition"
                        >
                          View Project ↗
                        </a>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-[#3d5248] leading-relaxed">
                      {proj.description}
                    </p>
                  </div>

                  {proj.techStack.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#eaeef2]">
                      {proj.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="px-2.5 py-0.5 rounded-md bg-[#f6f8fa] border border-[#eaeef2] text-[11px] font-mono text-[#3d5248]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl bg-[#f6f8fa] border border-dashed border-[#d0d7de] p-8 text-center space-y-2">
              <div className="text-2xl">📂</div>
              <div className="text-sm font-semibold text-[#0b1f17]">
                No showcase projects added yet
              </div>
              <p className="text-xs text-[#59636e] max-w-md mx-auto">
                {profile.name} hasn&apos;t published portfolio projects yet. You can still select them for a milestone-protected contract.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Mobile Sticky Bottom Hire Bar */}
      {onSelectToHire && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#eaeef2] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onSelectToHire(profile);
              onClose();
            }}
            className="w-full py-3.5 rounded-xl bg-[#1f883d] text-white text-sm font-semibold shadow-md cursor-pointer"
          >
            Select &amp; Hire {profile.name} &rarr;
          </button>
        </div>
      )}
    </div>
  );
}

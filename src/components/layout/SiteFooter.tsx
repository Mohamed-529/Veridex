import React, { useState } from 'react';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';

interface SiteFooterProps {
  onNavigateAuth?: (mode: 'SIGN_IN' | 'CREATE_ACCOUNT') => void;
  onNavigatePath?: (path: string) => void;
  variant?: 'light' | 'subtle';
}

type InfoModalKey = 'PAYPAL_HOLD' | 'HUMAN_GATE' | 'TERMS' | 'PRIVACY' | 'SHA256';

const INFO_MODAL_CONTENT: Record<
  InfoModalKey,
  { badge: string; title: string; summary: string; points: string[] }
> = {
  PAYPAL_HOLD: {
    badge: 'PayPal Orders v2 · Non-Custodial',
    title: '29-Day PayPal Authorization Hold',
    summary:
      'Veridex never takes custody of client funds. Every milestone uses PayPal Orders v2 with intent=AUTHORIZE so funds remain protected in your PayPal funding source until you explicitly approve capture.',
    points: [
      'Authorization holds protect milestone budgets for up to 29 days.',
      'Funds are never transferred to Veridex or released early.',
      'Clients can void or cancel an unused authorization if deliverables are rejected.',
      'All payment operations enforce server-side cent-safe math and idempotency keys.',
    ],
  },
  HUMAN_GATE: {
    badge: 'Fiduciary Safety Invariant',
    title: 'Human-Only Capture Gate',
    summary:
      'Our Tri-Agent AI (Evidence, Risk, and Arbitrator agents) inspects code and provides clear recommendations — but AI agents can NEVER approve, capture, or move money.',
    points: [
      'Mandatory human client approval is enforced on the backend before any PayPal capture.',
      'Strict separation of duties: developers can never approve their own deliverables.',
      'The deterministic Settlement Policy Engine caps every payout to the agreed contract formula.',
      'Every approval decision and rationale is permanently recorded in the audit ledger.',
    ],
  },
  TERMS: {
    badge: 'Veridex Legal',
    title: 'Terms of Service',
    summary:
      'By creating an account or managing software milestones on Veridex, Clients and Developers agree to transparent milestone-based verification and non-custodial PayPal settlement.',
    points: [
      'Clients define clear milestone scope, budgets, and acceptance criteria before work begins.',
      'Developers retain ownership of submitted work until the corresponding milestone is settled.',
      'AI verification reports are advisory; final acceptance or revision requests belong solely to the Client.',
      'Veridex operates as a verification & orchestration platform, not an escrow bank or money transmitter.',
    ],
  },
  PRIVACY: {
    badge: 'Security & Privacy',
    title: 'Privacy & Security Statement',
    summary:
      'Veridex protects your account credentials, contract records, and verification artifacts with defense-in-depth security controls.',
    points: [
      'Passwords are salted and hashed (scrypt on server / SHA-256 in static preview) — never stored in plain text.',
      'External GitHub repositories and CI artifacts are treated as untrusted input and never executed inside the API server.',
      'PayPal API credentials are strictly isolated on the backend and never exposed to frontend code.',
      'Users can sign out or revoke sessions at any time.',
    ],
  },
  SHA256: {
    badge: 'Tamper-Evident Ledger',
    title: 'Cryptographic SHA-256 Audit Chain',
    summary:
      'Every contract creation, GitHub evidence submission, AI evaluation, human approval, and PayPal state transition is linked in an append-only hash-chained audit trail.',
    points: [
      'Each audit entry hashes the previous entry hash + canonical event payload.',
      'Any tampering breaks chain continuity and is immediately flagged by Audit Replay.',
      'Evidence Passports bundle commit SHAs, test results, and settlement proofs into a verifiable record.',
    ],
  },
};

export function SiteFooter({
  onNavigateAuth,
  onNavigatePath,
  variant = 'light',
}: SiteFooterProps) {
  const [activeInfoKey, setActiveInfoKey] = useState<InfoModalKey | null>(null);

  const handleLink = (path?: string, authMode?: 'SIGN_IN' | 'CREATE_ACCOUNT') => {
    if (path && onNavigatePath) {
      onNavigatePath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (authMode && onNavigateAuth) {
      onNavigateAuth(authMode);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeInfo = activeInfoKey ? INFO_MODAL_CONTENT[activeInfoKey] : null;

  return (
    <>
      {variant === 'subtle' ? (
        /* SLEEK SINGLE-LINE MINIMAL FOOTER BAR INSIDE INNER WORKBENCH PAGES */
        <footer className="w-full border-t border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] py-3 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#0F172A]">
              <span>&copy; 2026 Veridex &middot; SHA-256 Audit Ledger</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
              <button
                type="button"
                onClick={() => setActiveInfoKey('TERMS')}
                className="hover:text-[#059669] hover:underline underline-offset-4 transition cursor-pointer"
              >
                Terms
              </button>
              <span>&middot;</span>
              <button
                type="button"
                onClick={() => setActiveInfoKey('PRIVACY')}
                className="hover:text-[#059669] hover:underline underline-offset-4 transition cursor-pointer"
              >
                Privacy
              </button>
              <span>&middot;</span>
              <button
                type="button"
                onClick={() => setActiveInfoKey('HUMAN_GATE')}
                className="hover:text-[#059669] hover:underline underline-offset-4 transition cursor-pointer"
              >
                Fiduciary Gate
              </button>
            </div>
          </div>
        </footer>
      ) : (
        /* PROFESSIONAL 3-COLUMN FOOTER ON PUBLIC LANDING, SIGN-IN/SIGN-UP, AND WELCOME HOME */
        <footer className="w-full border-t border-[#d0d7de]/80 bg-white text-[#59636e]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-12">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12">
              {/* Left Column: Veridex Logo + 1-line platform description + security badges */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleLink('/', undefined)}
                    className="flex items-center group cursor-pointer"
                    title="Back to top"
                  >
                    <VeridexLogo size="sm" theme="light" showWordmark className="group-hover:scale-[1.03] transition" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveInfoKey('PAYPAL_HOLD')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#dafbe1] hover:bg-[#c2f5ce] text-[#116329] text-[10px] font-mono font-semibold transition cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1f883d] animate-pulse" />
                    Live Sandbox
                  </button>
                </div>

                <p className="text-xs text-[#59636e] leading-relaxed max-w-sm">
                  Autonomous software escrow &amp; tri-agent verification engine connecting real GitHub delivery to deterministic INR &amp; PayPal settlement.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#59636e]">
                  <button
                    type="button"
                    onClick={() => setActiveInfoKey('PAYPAL_HOLD')}
                    className="px-2.5 py-1 rounded bg-[#f6f8fa] hover:bg-[#e9efe6] hover:text-[#0b1f17] border border-[#d0d7de] transition cursor-pointer"
                  >
                    UPI &amp; Orders v2
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveInfoKey('SHA256')}
                    className="px-2.5 py-1 rounded bg-[#f6f8fa] hover:bg-[#e9efe6] hover:text-[#0b1f17] border border-[#d0d7de] transition cursor-pointer"
                  >
                    SHA-256 Ledger
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveInfoKey('HUMAN_GATE')}
                    className="px-2.5 py-1 rounded bg-[#f6f8fa] hover:bg-[#e9efe6] hover:text-[#0b1f17] border border-[#d0d7de] transition cursor-pointer"
                  >
                    Non-Custodial
                  </button>
                </div>
              </div>

              {/* Middle Column: Platform & Workspaces links */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1f2328]">
                  Platform &amp; Workspaces
                </h4>
                <ul className="space-y-2.5 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('/', 'SIGN_IN')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      How It Works
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('/marketplace', 'CREATE_ACCOUNT')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Client Studio
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('/reviews', 'CREATE_ACCOUNT')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Developer Portal
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('/trust', 'SIGN_IN')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Evidence Passport
                    </button>
                  </li>
                </ul>
              </div>

              {/* Right Column: Governance & Legal */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1f2328]">
                  Governance &amp; Legal
                </h4>
                <ul className="space-y-2.5 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveInfoKey('PAYPAL_HOLD')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      29-Day Auth Hold
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveInfoKey('HUMAN_GATE')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Human-Only Capture Gate
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveInfoKey('TERMS')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Terms of Service
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveInfoKey('PRIVACY')}
                      className="hover:text-[#1f883d] hover:underline underline-offset-4 transition cursor-pointer text-left"
                    >
                      Privacy &amp; Security
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Horizontal Divider & Bottom Copyright / Verdict Bar */}
          <div className="border-t border-[#d0d7de]/70 bg-[#f6f8fa]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#59636e]">
              <div className="font-semibold text-[#1f2328] text-center sm:text-left">
                &copy; 2026 Veridex &middot; Autonomous Software Escrow &amp; Tri-Agent Verification
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] text-[#59636e] text-center sm:text-right">
                SQLite ACID Persistence &bull; Hash-Chained SHA-256 Audit &bull; Non-Custodial Intent: AUTHORIZE
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Interactive Governance / Legal / Security Info Modal */}
      {activeInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-info-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0d1117]/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setActiveInfoKey(null)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-[#d0d7de] shadow-2xl p-6 sm:p-7 space-y-5 max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#dafbe1] text-[#116329] text-[10px] font-mono font-semibold uppercase tracking-wider">
                  {activeInfo.badge}
                </span>
                <h3
                  id="footer-info-title"
                  className="text-xl font-bold text-[#0b1f17] tracking-tight"
                >
                  {activeInfo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveInfoKey(null)}
                aria-label="Close dialog"
                className="w-9 h-9 rounded-full bg-[#f6f8fa] hover:bg-[#eaeef2] text-[#1f2328] flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-[#3d5248] leading-relaxed">{activeInfo.summary}</p>

            <ul className="space-y-2.5">
              {activeInfo.points.map((pt) => (
                <li
                  key={pt}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-[#f6f8fa] border border-[#eaeef2] text-xs text-[#1f2328] leading-relaxed"
                >
                  <span className="text-[#1f883d] font-bold shrink-0 mt-0.5">✓</span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#eaeef2]">
              <button
                type="button"
                onClick={() => setActiveInfoKey(null)}
                className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0d1117] hover:bg-[#1f2937] text-white text-xs font-semibold transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

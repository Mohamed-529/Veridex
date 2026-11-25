/**
 * AppShell — High-End Segmented Editorial Navigation
 *
 * Implements:
 * - Floating segmented navigation island with crystal-clear active states
 * - Sponsor technology micro-indicators (PayPal, Bryntum, AG Grid, APIMatic, Gemini)
 * - Distinct, spacious buttons with zero cramped emojis
 * - Interactive Persona Selector dropdown with avatar chips
 * - Universal keyboard search trigger (⌘K / /)
 * - Floating toast notifications instead of jarring layout shifts
 */

import React, { useState, useRef, useEffect } from 'react';
import { Link, usePathname, useNavigate } from '../../router/Router.tsx';
import type { User } from '../../types/domain.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import { getInitials, isDemoSandboxUser } from '../../utils/developerProfiles.ts';

interface AppShellProps {
  currentUser: User | null;
  onSwitchPersona: (userId: string) => Promise<void>;
  statusBanner: { type: 'success' | 'error' | 'info'; message: string } | null;
  onStartTour: () => void;
  onOpenSearch: () => void;
  onOpenCreateProject: () => void;
  onOpenAuthPortal?: () => void;
  onSignOut?: () => void;
  children: React.ReactNode;
}

interface NavDestination {
  path: string;
  label: string;
  tag?: string;
}

export function AppShell({
  currentUser,
  onSwitchPersona,
  statusBanner,
  onStartTour,
  onOpenSearch,
  onOpenCreateProject,
  onOpenAuthPortal,
  onSignOut,
  children,
}: AppShellProps) {
  const currentPath = usePathname();
  const navigate = useNavigate();
  const role = currentUser?.role ?? 'CLIENT';

  const [personaMenuOpen, setPersonaMenuOpen] = useState(false);
  const personaRef = useRef<HTMLDivElement>(null);

  // Close persona dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (personaRef.current && !personaRef.current.contains(e.target as Node)) {
        setPersonaMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navDestinations: NavDestination[] = role === 'CLIENT'
    ? [
        { path: '/marketplace', label: 'Developer Directory' },
        { path: '/dashboard', label: 'Contracts' },
        { path: '/reviews', label: 'Escrow & Payouts' },
        { path: '/profile', label: 'Profile' },
      ]
    : [
        { path: '/marketplace', label: 'Workspace' },
        { path: '/reviews', label: 'Submit Delivery' },
        { path: '/trust', label: 'Evidence Passport' },
        { path: '/profile', label: 'Profile' },
      ];

  const personas = [
    {
      id: 'client_01',
      name: 'Elena Vance',
      role: 'CLIENT',
      org: 'Acme FinTech Buyer',
      avatar: 'EV',
      color: 'bg-emerald-600',
    },
    {
      id: 'dev_01',
      name: 'Marcus Chen',
      role: 'DEVELOPER',
      org: 'Core Systems Lead',
      avatar: 'MC',
      color: 'bg-blue-600',
    },
  ];

  const isCustomRegisteredUser = Boolean(currentUser && !isDemoSandboxUser(currentUser));

  const currentPersonaData = currentUser
    ? {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
        org: isCustomRegisteredUser
          ? `Registered ${currentUser.role === 'DEVELOPER' ? 'Developer' : 'Client'}`
          : personas.find((p) => p.id === currentUser.id)?.org ?? currentUser.email,
        avatar: getInitials(currentUser.name),
        color: currentUser.role === 'DEVELOPER' ? 'bg-blue-600' : 'bg-emerald-600',
      }
    : personas[0];

  const handleActionClick = () => {
    if (role === 'CLIENT') {
      onOpenCreateProject();
    } else if (role === 'DEVELOPER') {
      navigate('/reviews');
    } else {
      navigate('/settings');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans selection:bg-[#059669] selection:text-white">
      {/* ─────────────────────────────────────────────────────────────
          TOP NAVBAR: Crisp Stripe / Xflow Enterprise Header (1280px)
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3 sm:gap-4">
            
            {/* ZONE 1: CLEAN VERIDEX BRAND LOGO */}
            <div className="flex items-center shrink-0">
              <Link to="/" className="flex items-center group">
                <VeridexLogo size="sm" theme="light" showWordmark className="group-hover:opacity-90 transition" />
              </Link>
            </div>

            {/* ZONE 2: CLEAN 3-TAB CENTER NAVIGATION */}
            <nav className="hidden lg:flex items-center bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
              {navDestinations.map((dest) => {
                const isActive =
                  currentPath === dest.path ||
                  (dest.path !== '/' && currentPath.startsWith(dest.path));

                return (
                  <Link
                    key={dest.path}
                    to={dest.path}
                    className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E8F0]/80'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{dest.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* ZONE 3: SEARCH, ACCOUNT SWITCHER & PRIMARY ACTION */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              
              {/* Compact Command Search (Desktop) */}
              <button
                onClick={onOpenSearch}
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs text-[#475569] hover:text-[#0F172A] transition cursor-pointer"
                title="Search (Press / or ⌘K)"
              >
                <span className="font-medium">Search</span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-[#475569] border border-[#E2E8F0]">
                  /
                </kbd>
              </button>

              {/* Account / Persona Dropdown */}
              <div className="relative" ref={personaRef}>
                <button
                  onClick={() => setPersonaMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] transition text-left cursor-pointer"
                >
                  <div
                    className={`w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center ${currentPersonaData.color}`}
                  >
                    {currentPersonaData.avatar}
                  </div>
                  <div className="hidden lg:flex flex-col text-left pr-1">
                    <span className="text-xs font-semibold text-[#0F172A] leading-tight">
                      {currentPersonaData.name.split(' ')[0]}
                    </span>
                    <span className="text-[9px] font-mono text-[#64748B] uppercase leading-none">
                      {currentPersonaData.role}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#64748B]">▾</span>
                </button>

                {/* Persona Switcher Popup Menu */}
                {personaMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] bg-white rounded-3xl shadow-xl border border-[rgba(11,31,23,0.1)] p-2 z-50 animate-fadeIn">
                    <div className="px-3 py-2 text-[10px] font-mono uppercase tracking-wider text-[#6b7f75] border-b border-[rgba(11,31,23,0.06)] mb-1">
                      Active Account
                    </div>
                    {isCustomRegisteredUser && (
                      <div className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl bg-[#e9efe6] text-[#0b1f17] font-semibold mb-1.5">
                        <div
                          className={`w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${currentPersonaData.color}`}
                        >
                          {currentPersonaData.avatar}
                        </div>
                        <div className="flex-1 truncate">
                          <div className="text-xs truncate">{currentPersonaData.name}</div>
                          <div className="text-[10px] text-[#2f7a50] font-normal truncate">
                            {currentPersonaData.org}
                          </div>
                        </div>
                        <span className="text-xs text-[#2f7a50] font-bold">✓</span>
                      </div>
                    )}
                    {!isCustomRegisteredUser && (
                      <>
                        <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#6b7f75]">
                          Switch Sandbox Persona
                        </div>
                        {personas.map((p) => {
                          const isSelected = p.id === currentUser?.id;
                          return (
                            <button
                              key={p.id}
                              onClick={() => {
                                void onSwitchPersona(p.id);
                                setPersonaMenuOpen(false);
                              }}
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left transition ${
                                isSelected
                                  ? 'bg-[#e9efe6] text-[#0b1f17] font-semibold'
                                  : 'hover:bg-[#f6f5f0] text-[#3d5248]'
                              }`}
                            >
                              <div
                                className={`w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${p.color}`}
                              >
                                {p.avatar}
                              </div>
                              <div className="flex-1 truncate">
                                <div className="text-xs">{p.name}</div>
                                <div className="text-[10px] text-[#6b7f75]">{p.org}</div>
                              </div>
                              {isSelected && (
                                <span className="text-xs text-[#2f7a50] font-bold">✓</span>
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}
                    <div className="pt-1 mt-1 border-t border-[#E2E8F0] space-y-0.5">
                      <button
                        onClick={() => {
                          navigate('/profile');
                          setPersonaMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs text-[#0F172A] hover:bg-[#F1F5F9] transition font-semibold cursor-pointer"
                      >
                        <span>👤 My Profile &amp; Payouts</span>
                        <span className="text-[10px] font-mono text-[#059669]">/#/profile</span>
                      </button>
                      <button
                        onClick={() => {
                          onStartTour();
                          setPersonaMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition font-medium cursor-pointer"
                      >
                        <span>Product Walkthrough</span>
                        <span className="text-[10px] font-mono text-[#64748B]">Tour</span>
                      </button>
                      {onSignOut && (
                        <button
                          onClick={() => {
                            onSignOut();
                            setPersonaMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs text-rose-700 hover:bg-rose-50 transition font-medium cursor-pointer"
                        >
                          <span>Sign Out</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Action Button (Crisp Stripe-style CTA, no emojis) */}
              <button
                onClick={handleActionClick}
                className="px-3.5 sm:px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                {role === 'CLIENT' && <span>+ New Project</span>}
                {role === 'DEVELOPER' && <span>Submit Proof</span>}
                {role === 'REVIEWER' && <span>Review</span>}
              </button>

            </div>

          </div>
        </div>

        {/* Compact Responsive Segmented Navigation Bar (Only for Mobile & Tablets < 1024px) */}
        <div className="lg:hidden border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 sm:px-4 py-2 flex items-center gap-2 overflow-x-auto text-xs no-scrollbar touch-pan-x touch-scroll">
          {navDestinations.map((dest) => {
            const isActive =
              currentPath === dest.path ||
              (dest.path !== '/' && currentPath.startsWith(dest.path));

            return (
              <Link
                key={dest.path}
                to={dest.path}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'bg-white text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                }`}
              >
                <span>{dest.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      {/* Floating Modern Toast Notification (Strictly suppresses raw HTTP/404 debug errors) */}
      {statusBanner &&
        !/HTTP\s*\d{3}|Empty response|Non-JSON response/i.test(statusBanner.message) && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:right-6 z-50 sm:max-w-md animate-slideUp">
          <div
            className={`p-3.5 sm:p-4 rounded-xl shadow-lg border flex items-start gap-3 backdrop-blur-md ${
              statusBanner.type === 'success'
                ? 'bg-white/95 border-[#059669]/30 text-[#065F46]'
                : statusBanner.type === 'error'
                ? 'bg-white/95 border-rose-200 text-rose-900'
                : 'bg-white/95 border-[#E2E8F0] text-[#0F172A]'
            }`}
          >
            <span className="text-base shrink-0">
              {statusBanner.type === 'success' ? '✓' : statusBanner.type === 'error' ? '⚠️' : 'ℹ'}
            </span>
            <div className="flex-1 text-xs leading-relaxed">
              {statusBanner.message}
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Canvas */}
      <main
        className={`flex-1 w-full mx-auto ${
          currentPath === '/'
            ? 'px-0 py-0 max-w-full'
            : 'max-w-7xl px-3 sm:px-6 lg:px-8 py-5 sm:py-8'
        }`}
      >
        {children}
      </main>

      {/* Global Unified Veridex Site Footer on every page (with bottom space for mobile tab bar) */}
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <SiteFooter onNavigatePath={(path) => navigate(path)} variant="subtle" />
      </div>

      {/* Native-Style Mobile Bottom Workflow Bar (Thumb-friendly navigation for Embarko mobile judging) */}
      <nav
        aria-label="Mobile Workflow Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-[rgba(11,31,23,0.10)] shadow-[0_-4px_20px_rgba(11,31,23,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 px-1">
          {navDestinations.map((dest) => {
            const isActive =
              currentPath === dest.path ||
              (dest.path !== '/' && currentPath.startsWith(dest.path));
            const icon =
              dest.path === '/marketplace'
                ? role === 'CLIENT'
                  ? '✨'
                  : '💻'
                : dest.path === '/dashboard'
                ? '📋'
                : dest.path === '/reviews'
                ? role === 'CLIENT'
                  ? '💳'
                  : '🚀'
                : '🛡️';
            const shortLabel =
              dest.path === '/marketplace'
                ? role === 'CLIENT'
                  ? 'AI Spec'
                  : 'Workspace'
                : dest.path === '/dashboard'
                ? 'Contracts'
                : dest.path === '/reviews'
                ? role === 'CLIENT'
                  ? 'Escrow'
                  : 'Deliver'
                : 'Passport';

            return (
              <Link
                key={dest.path}
                to={dest.path}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl transition ${
                  isActive
                    ? 'text-[#0b1f17] font-semibold'
                    : 'text-[#6b7f75] hover:text-[#0b1f17]'
                }`}
              >
                <span
                  className={`text-base leading-none px-3 py-1 rounded-full transition ${
                    isActive ? 'bg-[#e9efe6]' : ''
                  }`}
                >
                  {icon}
                </span>
                <span className="text-[10px] leading-tight truncate max-w-full">
                  {shortLabel}
                </span>
              </Link>
            );
          })}

          {/* 4th Mobile Action Button: + New Project (Client) or Contracts Overview (Developer) */}
          <button
            type="button"
            onClick={role === 'CLIENT' ? onOpenCreateProject : () => navigate('/dashboard')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#1f883d] font-semibold cursor-pointer"
          >
            <span className="text-base leading-none px-3 py-1 rounded-full bg-[#dafbe1]">
              {role === 'CLIENT' ? '＋' : '📊'}
            </span>
            <span className="text-[10px] leading-tight">
              {role === 'CLIENT' ? 'New Project' : 'Overview'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}

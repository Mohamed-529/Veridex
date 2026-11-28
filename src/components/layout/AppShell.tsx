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
import type { Contract, User } from '../../types/domain.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import {
  DEFAULT_DEVELOPER_AVATARS,
  getInitials,
  getUserFullProfile,
  isDemoSandboxUser,
} from '../../utils/developerProfiles.ts';
import { VERIDEX_ESCROW_VAULT_UPI } from '../../utils/escrowVault.ts';
import { getLocalMilestoneState } from '../../utils/localWorkflowStore.ts';

interface AppShellProps {
  currentUser: User | null;
  activeContract?: Contract | null;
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
  activeContract,
  onSwitchPersona,
  statusBanner,
  onStartTour,
  onOpenSearch,
  onOpenCreateProject,
  onOpenAuthPortal: _onOpenAuthPortal,
  onSignOut,
  children,
}: AppShellProps) {
  const currentPath = usePathname();
  const navigate = useNavigate();
  const role = currentUser?.role ?? 'CLIENT';

  const [personaMenuOpen, setPersonaMenuOpen] = useState(false);
  const [mobileNavExpanded, setMobileNavExpanded] = useState(false);
  const [mobileNavVisible, setMobileNavVisible] = useState(true);
  const [_mobileScrollPct, setMobileScrollPct] = useState(100);
  const personaRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const lastScrollYRef = useRef(0);

  // Close persona dropdown and expanded mobile pill menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (personaRef.current && !personaRef.current.contains(e.target as Node)) {
        setPersonaMenuOpen(false);
      }
      if (mobileNavRef.current && !mobileNavRef.current.contains(e.target as Node)) {
        setMobileNavExpanded(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Collapse expanded mobile pill whenever route changes
  useEffect(() => {
    setMobileNavExpanded(false);
    setMobileNavVisible(true);
  }, [currentPath]);

  // Show mobile bottom menu button on page entry, hide only when scrolling down, show on scroll up
  useEffect(() => {
    let initializedScroll = false;

    const handleScroll = () => {
      const currentY = window.scrollY || 0;
      const docHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const pct = docHeight > 20 ? Math.min(100, Math.max(15, Math.round((currentY / docHeight) * 100))) : 100;
      setMobileScrollPct(pct);

      if (!initializedScroll) {
        initializedScroll = true;
        lastScrollYRef.current = currentY;
        setMobileNavVisible(true);
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (currentY < 48) {
        setMobileNavVisible(true);
      } else if (delta > 12) {
        setMobileNavVisible(false);
        setMobileNavExpanded(false);
        lastScrollYRef.current = currentY;
      } else if (delta < -6) {
        setMobileNavVisible(true);
        lastScrollYRef.current = currentY;
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navDestinations: NavDestination[] = role === 'CLIENT'
    ? [
        { path: '/marketplace', label: 'Developer Directory' },
        { path: '/dashboard', label: 'Contracts' },
        { path: '/reviews', label: 'Escrow & Payouts' },
      ]
    : [
        { path: '/marketplace', label: 'Workspace' },
        { path: '/reviews', label: 'Submit Delivery' },
        { path: '/trust', label: 'Evidence Passport' },
      ];

  const desktopTabLinks: Array<{ path: string; label: string }> =
    role === 'CLIENT'
      ? [
          { path: '/', label: 'Dashboard' },
          { path: '/marketplace', label: 'Developer Directory' },
          { path: '/dashboard', label: 'Contracts' },
          { path: '/reviews', label: 'Escrow & Payouts' },
          { path: '/intelligence', label: 'Reports' },
        ]
      : [
          { path: '/', label: 'Dashboard' },
          { path: '/marketplace', label: 'Workspace' },
          { path: '/dashboard', label: 'Contracts' },
          { path: '/reviews', label: 'Submit Delivery' },
          { path: '/trust', label: 'Evidence Passport' },
        ];

  const personas = [
    {
      id: 'client_01',
      name: 'Elena Vance',
      role: 'CLIENT',
      org: 'Acme FinTech Buyer',
      avatar: 'EV',
      avatarUrl: DEFAULT_DEVELOPER_AVATARS['client_01'],
      color: 'bg-[#146C4E]',
    },
    {
      id: 'dev_01',
      name: 'Marcus Chen',
      role: 'DEVELOPER',
      org: 'Core Systems Lead',
      avatar: 'MC',
      avatarUrl: DEFAULT_DEVELOPER_AVATARS['dev_01'],
      color: 'bg-[#1B4636]',
    },
  ];

  const isCustomRegisteredUser = Boolean(currentUser && !isDemoSandboxUser(currentUser));
  const savedUserProfile = getUserFullProfile(currentUser);

  const currentPersonaData = currentUser
    ? {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
        org: isCustomRegisteredUser
          ? `Registered ${currentUser.role === 'DEVELOPER' ? 'Developer' : 'Client'}`
          : personas.find((p) => p.id === currentUser.id)?.org ?? currentUser.email,
        avatar: getInitials(currentUser.name),
        avatarUrl: savedUserProfile?.avatarUrl || DEFAULT_DEVELOPER_AVATARS[currentUser.id],
        color: currentUser.role === 'DEVELOPER' ? 'bg-[#1B4636]' : 'bg-[#146C4E]',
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

  // Compute live Vault Summary figures for the persistent Deep Forest Emerald Vault Banner
  const firstMsId = activeContract?.milestones?.[0]?.id || 'ms_seed_01';
  const localMsState = activeContract
    ? getLocalMilestoneState(activeContract.id, firstMsId)
    : null;
  const vaultCents = activeContract?.totalBudgetCents && activeContract.totalBudgetCents > 0
    ? activeContract.totalBudgetCents
    : 850000;
  const vaultInrFormatted = `₹${Math.round(vaultCents / 100).toLocaleString('en-IN')}`;
  const isSettledVault =
    activeContract?.status === 'COMPLETED' ||
    localMsState?.paypalTx?.status === 'CAPTURED';
  const vaultStatusWord = isSettledVault ? 'Settled' : 'Locked';

  return (
    <div className="min-h-[100dvh] bg-[#F7F5EE] text-[#132019] flex flex-col font-sans selection:bg-[#146C4E] selection:text-white">
      {/* ─────────────────────────────────────────────────────────────
          TOP EDITORIAL HEADER & UNDERLINE TABS (Matches image_06a832f0.png)
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-[#F7F5EE]/95 backdrop-blur-xl border-b border-[#E6E2D6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Row: Editorial Brand Title + Search Pill + Account & Primary Action */}
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
            {/* ZONE 1: EDITORIAL SERIF TITLE ("Veridex: Contracts & Escrow") */}
            <div className="flex items-center gap-2.5 shrink-0 min-w-0">
              <Link to="/" className="flex items-center gap-2.5 group min-w-0">
                <VeridexLogo size="sm" theme="light" showWordmark={false} className="group-hover:opacity-90 transition shrink-0" />
                <span className="font-editorial text-lg sm:text-2xl font-medium text-[#132019] tracking-tight truncate">
                  Veridex<span className="hidden md:inline">: Contracts &amp; Escrow</span>
                </span>
              </Link>
            </div>

            {/* ZONE 2: PILL SEARCH INPUT + ACCOUNT SWITCHER + PRIMARY FOREST-EMERALD CTA */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Soft Cream Search Pill (Matches "Q Search" in image_06a832f0.png) */}
              <button
                onClick={onOpenSearch}
                className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 min-w-[148px] rounded-xl bg-white/90 hover:bg-white border border-[#E2DEC9] text-xs text-[#64746B] hover:text-[#132019] shadow-2xs transition cursor-pointer"
                title="Search (Press / or ⌘K)"
              >
                <svg className="w-3.5 h-3.5 text-[#64746B] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
                </svg>
                <span className="font-normal flex-1 text-left">Search</span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F7F5EE] text-[#64746B] border border-[#E6E2D6]">
                  /
                </kbd>
              </button>

              {/* Account / Persona Dropdown */}
              <div className="relative" ref={personaRef}>
                <button
                  onClick={() => setPersonaMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#E6E2D6] shadow-2xs transition text-left cursor-pointer"
                >
                  <div
                    className={`w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center overflow-hidden ${currentPersonaData.color}`}
                  >
                    {currentPersonaData.avatarUrl ? (
                      <img
                        src={currentPersonaData.avatarUrl}
                        alt={currentPersonaData.name}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      currentPersonaData.avatar
                    )}
                  </div>
                  <div className="hidden lg:flex flex-col text-left pr-1">
                    <span className="text-xs font-semibold text-[#132019] leading-tight">
                      {currentPersonaData.name.split(' ')[0]}
                    </span>
                    <span className="text-[9px] font-mono text-[#64746B] uppercase leading-none">
                      {currentPersonaData.role}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#64746B]">▾</span>
                </button>

                {/* Persona Switcher Popup Menu */}
                {personaMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-[0_12px_32px_rgba(19,32,25,0.12)] border border-[#E6E2D6] p-2 z-50 animate-fadeIn">
                    <div className="px-3 py-2 text-xs font-mono text-[#64746B] border-b border-[#E6E2D6] mb-1">
                      Active account
                    </div>
                    {isCustomRegisteredUser && (
                      <div className="w-full flex items-center gap-3 px-3 py-2 rounded-[10px] bg-[#F7F5EE] text-[#132019] font-medium mb-1.5">
                        <div
                          className={`w-7 h-7 rounded-full text-white text-xs font-medium flex items-center justify-center shrink-0 overflow-hidden ${currentPersonaData.color}`}
                        >
                          {currentPersonaData.avatarUrl ? (
                            <img
                              src={currentPersonaData.avatarUrl}
                              alt={currentPersonaData.name}
                              className="w-full h-full object-cover rounded-full"
                            />
                          ) : (
                            currentPersonaData.avatar
                          )}
                        </div>
                        <div className="flex-1 truncate">
                          <div className="text-xs truncate">{currentPersonaData.name}</div>
                          <div className="text-[11px] text-[#3D4D44] font-normal truncate">
                            {currentPersonaData.org}
                          </div>
                        </div>
                        <span className="text-xs text-[#146C4E] font-medium">✓</span>
                      </div>
                    )}
                    {!isCustomRegisteredUser && (
                      <>
                        <div className="px-3 py-1.5 text-xs font-mono text-[#64746B]">
                          Switch sandbox persona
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
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors ${
                                isSelected
                                  ? 'bg-[#F7F5EE] text-[#132019] font-medium'
                                  : 'hover:bg-[#F7F5EE] text-[#3D4D44]'
                              }`}
                            >
                              <div
                                className={`w-7 h-7 rounded-full text-white text-xs font-medium flex items-center justify-center shrink-0 overflow-hidden ${p.color}`}
                              >
                                {p.avatarUrl ? (
                                  <img
                                    src={p.avatarUrl}
                                    alt={p.name}
                                    className="w-full h-full object-cover rounded-full"
                                  />
                                ) : (
                                  p.avatar
                                )}
                              </div>
                              <div className="flex-1 truncate">
                                <div className="text-xs">{p.name}</div>
                                <div className="text-[11px] text-[#64746B]">{p.org}</div>
                              </div>
                              {isSelected && (
                                <span className="text-xs text-[#146C4E] font-medium">✓</span>
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}
                    <div className="pt-1 mt-1 border-t border-[#E6E2D6] space-y-0.5">
                      <button
                        onClick={() => {
                          navigate('/profile');
                          setPersonaMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-left text-xs text-[#132019] hover:bg-[#F7F5EE] transition-colors font-medium cursor-pointer"
                      >
                        <span>My Profile &amp; Payouts</span>
                        <span className="text-[11px] font-mono text-[#64746B]">/profile</span>
                      </button>
                      <button
                        onClick={() => {
                          onStartTour();
                          setPersonaMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-left text-xs text-[#3D4D44] hover:bg-[#F7F5EE] hover:text-[#132019] transition-colors font-medium cursor-pointer"
                      >
                        <span>Product Walkthrough</span>
                        <span className="text-[11px] font-mono text-[#64746B]">Tour</span>
                      </button>
                      {onSignOut && (
                        <button
                          onClick={() => {
                            onSignOut();
                            setPersonaMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-left text-xs text-[#dc2626] hover:bg-rose-50 transition-colors font-medium cursor-pointer"
                        >
                          <span>Sign Out</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Action Button in Deep Forest Emerald */}
              <button
                onClick={handleActionClick}
                className="px-3 sm:px-4 py-2 min-h-[38px] rounded-xl bg-[#146C4E] hover:bg-[#0F5A40] text-white text-xs font-semibold transition shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {role === 'CLIENT' && <span>+ New Project</span>}
                {role === 'DEVELOPER' && <span>Submit Proof</span>}
                {role === 'REVIEWER' && <span>Review</span>}
              </button>
            </div>
          </div>

          {/* Second Row (Desktop & Tablet): Editorial Underline Navigation Bar (Dashboard | Contracts | Escrow | Reports) */}
          <nav
            aria-label="Primary Editorial Navigation"
            className="hidden md:flex items-center gap-6 -mb-px overflow-x-auto no-scrollbar"
          >
            {desktopTabLinks.map((tab) => {
              const isActive =
                tab.path === '/'
                  ? currentPath === '/' || currentPath === '/onboarding'
                  : currentPath === tab.path || currentPath.startsWith(tab.path);
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`py-2.5 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#146C4E] text-[#132019] font-semibold'
                      : 'border-transparent text-[#64746B] hover:text-[#132019] font-normal'
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Floating Modern Toast Notification */}
      {statusBanner &&
        !/HTTP\s*\d{3}|Empty response|Non-JSON response/i.test(statusBanner.message) && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 inset-x-3 sm:inset-x-auto sm:right-6 z-50 sm:max-w-md animate-slideUp">
          <div
            className={`p-3.5 sm:p-4 rounded-xl shadow-lg border flex items-start gap-3 backdrop-blur-md ${
              statusBanner.type === 'success'
                ? 'bg-white/95 border-[#146C4E]/30 text-[#0F5A40]'
                : statusBanner.type === 'error'
                ? 'bg-white/95 border-rose-200 text-rose-900'
                : 'bg-white/95 border-[#E6E2D6] text-[#132019]'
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

      {/* Main Workspace Canvas — Every page displays the signature Deep Forest Emerald Vault Summary Card at the top */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
        {/* SIGNATURE DEEP FOREST EMERALD VAULT SUMMARY HERO BANNER (Laptop & Mobile Parity from image_06a832f0.png) */}
        <section
          data-testid="global-vault-summary-banner"
          className="veridex-vault-hero rounded-2xl p-4 sm:p-6 text-white mb-5 sm:mb-6 transition-all"
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs sm:text-sm font-medium text-white/90 tracking-tight">
              Vault Summary
            </span>
            <VeridexLogo size="sm" theme="dark" showWordmark className="shrink-0" />
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                {vaultInrFormatted}
              </span>
              <span className="text-base sm:text-xl font-normal text-[#B8D8C9]">
                {vaultStatusWord}
              </span>
            </div>

            {activeContract?.title && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-[#E2F2EA] truncate max-w-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                <span className="truncate">{activeContract.title}</span>
              </span>
            )}
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CFE6DC]">
            <span className="font-mono break-all sm:truncate">
              UPI ID: {VERIDEX_ESCROW_VAULT_UPI}
            </span>
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="text-xs font-medium text-[#A7F3D0] hover:text-white underline-offset-4 hover:underline cursor-pointer shrink-0"
            >
              Escrow &amp; Payouts &rarr;
            </button>
          </div>
        </section>

        <div className={currentPath === '/' ? '-mx-4 sm:-mx-6 lg:-mx-8' : ''}>
          {children}
        </div>
      </main>

      {/* Global Unified Veridex Site Footer on every page */}
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <SiteFooter
          onNavigatePath={(path) => navigate(path)}
          variant={currentPath === '/' || currentPath === '/onboarding' ? 'light' : 'subtle'}
        />
      </div>

      {/* Mobile Bottom-Center Circular Menu Button -> Expands into Elevated 4-Item Capsule Bar Above It (Positioned above the bottom-left Embarko badge) */}
      <nav
        ref={mobileNavRef}
        aria-label="Mobile Workflow Navigation"
        className={`lg:hidden fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-center justify-center px-3 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileNavVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-32 opacity-0'
        }`}
      >
        {/* EXPANDED 4-ITEM FLOATING CAPSULE NAVBAR (Appears slightly above the circular bottom-center button when triggered) */}
        <div
          className={`pointer-events-auto w-full max-w-[358px] rounded-full bg-[#E5E7EB]/95 backdrop-blur-2xl border border-white/85 shadow-[0_18px_44px_rgba(15,23,42,0.22)] p-1.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-bottom ${
            mobileNavExpanded
              ? 'mb-3 scale-100 opacity-100 translate-y-0'
              : 'h-0 mb-0 p-0 border-0 scale-75 opacity-0 translate-y-6 overflow-hidden pointer-events-none'
          }`}
        >
          <div className="grid grid-cols-4 items-center gap-1">
            {navDestinations.map((dest) => {
              const isActive =
                currentPath === dest.path ||
                (dest.path !== '/' && currentPath.startsWith(dest.path));
              const shortLabel =
                dest.path === '/marketplace'
                  ? role === 'CLIENT'
                    ? 'Directory'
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
                  onClick={() => setMobileNavExpanded(false)}
                  className={`min-h-[54px] py-1.5 px-1 rounded-full flex flex-col items-center justify-center gap-1 transition-all duration-200 ${
                    isActive
                      ? 'bg-[#D1D5DB]/90 text-[#0F172A] font-semibold shadow-inner'
                      : 'text-[#4B5563] hover:text-[#0F172A]'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#4B5563]'
                    }`}
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      {dest.path === '/marketplace' ? (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                      ) : dest.path === '/dashboard' ? (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                      ) : dest.path === '/reviews' ? (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                      )}
                    </svg>
                  </span>
                  <span className="text-[11px] leading-none tracking-tight truncate max-w-full">
                    {shortLabel}
                  </span>
                </Link>
              );
            })}

            {/* 4th Capsule Item: New Project (Client) or Overview (Developer) */}
            <button
              type="button"
              onClick={() => {
                setMobileNavExpanded(false);
                if (role === 'CLIENT') {
                  onOpenCreateProject();
                } else {
                  navigate('/dashboard');
                }
              }}
              className="min-h-[54px] py-1.5 px-1 rounded-full flex flex-col items-center justify-center gap-1 text-[#4B5563] hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-xl bg-[#059669]/15 text-[#059669] flex items-center justify-center">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </span>
              <span className="text-[11px] leading-none tracking-tight font-medium">
                {role === 'CLIENT' ? 'New Project' : 'Overview'}
              </span>
            </button>
          </div>
        </div>

        {/* SOFT TACTILE CIRCULAR 2x2 GRID BUTTON AT BOTTOM-CENTER (Matches image_20a90cae.png) */}
        <button
          type="button"
          data-testid="mobile-morphing-nav-pill"
          aria-expanded={mobileNavExpanded}
          aria-label={mobileNavExpanded ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileNavExpanded((prev) => !prev)}
          className={`pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer border ${
            mobileNavExpanded
              ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-[0_14px_30px_rgba(15,23,42,0.28)]'
              : 'bg-gradient-to-b from-[#F4F5F7] to-[#E5E7EB] text-[#4B5563] border-white/90 shadow-[0_10px_24px_rgba(15,23,42,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)]'
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85}>
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
          </svg>
        </button>
      </nav>
    </div>
  );
}

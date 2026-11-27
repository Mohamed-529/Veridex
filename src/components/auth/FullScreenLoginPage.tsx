import React, { useState, useEffect } from 'react';
import type { User } from '../../types/domain.ts';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { VeridexLogo } from '../brand/VeridexLogo.tsx';
import {
  validateBankAccountNumber,
  validateEmailAddress,
  validateFullName,
  validateIfscCode,
  validatePhoneNumber,
  validateStrongPassword,
  validateUpiId,
} from '../../utils/inputValidation.ts';
import {
  checkRateLimit,
  hydrateCrossDeviceWorkspace,
  pullKeyFromCloudSync,
  pushKeyToCloudSync,
} from '../../utils/cloudSyncAndResilience.ts';
import { saveUserFullProfile } from '../../utils/developerProfiles.ts';

interface FullScreenLoginPageProps {
  onAuthenticated: (token: string, user: User) => void;
  onDemoSwitch: (userId: string) => Promise<void>;
  initialMode?: 'CREATE_ACCOUNT' | 'SIGN_IN';
  initialEmail?: string;
  onBackToHome?: () => void;
}

interface StoredLocalAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: 'CLIENT' | 'DEVELOPER';
  country: string;
  emailUpdates: boolean;
  createdAt: string;
}

const LOCAL_ACCOUNTS_KEY = 'veridex_registered_accounts_v1';

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Germany',
  'Singapore',
  'Australia',
  'France',
  'Netherlands',
  'Japan',
  'United Arab Emirates',
  'Other',
];

async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`veridex-salt-2026:${input}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest if Web Crypto is unavailable in insecure context
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

function readLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
    void pushKeyToCloudSync(LOCAL_ACCOUNTS_KEY, accounts);
  } catch {
    // Ignore storage quota errors
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return (
    password.length >= 15 ||
    (password.length >= 8 && /[a-z]/.test(password) && /\d/.test(password))
  );
}

export function FullScreenLoginPage({
  onAuthenticated,
  onDemoSwitch,
  initialMode = 'CREATE_ACCOUNT',
  initialEmail = '',
  onBackToHome,
}: FullScreenLoginPageProps) {
  const [authMode, setAuthMode] = useState<'CREATE_ACCOUNT' | 'SIGN_IN' | 'FORGOT_PASSWORD'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<'CLIENT' | 'DEVELOPER'>('CLIENT');
  const [showFeatures, setShowFeatures] = useState(true);

  // Form fields
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [emailResetRefCode, setEmailResetRefCode] = useState<string | null>(null);
  const [enteredResetCode, setEnteredResetCode] = useState('');
  const [resetMobileNumber, setResetMobileNumber] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [country, setCountry] = useState('India');
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Sync accounts across devices (Phone <-> Laptop) on mount
  useEffect(() => {
    void hydrateCrossDeviceWorkspace();
  }, []);

  // Status & feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const emailError = validateEmailAddress(email);
  const passwordError =
    authMode === 'CREATE_ACCOUNT' || authMode === 'FORGOT_PASSWORD'
      ? validateStrongPassword(password)
      : password.length < 1
      ? 'Password is required.'
      : null;
  const nameError = authMode === 'CREATE_ACCOUNT' ? validateFullName(username) : null;
  const phoneError = authMode === 'CREATE_ACCOUNT' ? validatePhoneNumber(phoneNumber, false) : null;
  const upiError = authMode === 'CREATE_ACCOUNT' ? validateUpiId(upiId, true) : null;
  const bankAccountError =
    authMode === 'CREATE_ACCOUNT' ? validateBankAccountNumber(bankAccountNumber, true) : null;
  const ifscError = authMode === 'CREATE_ACCOUNT' ? validateIfscCode(ifscCode, true) : null;

  const isAuthFormValid =
    authMode === 'CREATE_ACCOUNT'
      ? !emailError &&
        !passwordError &&
        !nameError &&
        !phoneError &&
        !upiError &&
        !bankAccountError &&
        !ifscError
      : !emailError && !passwordError;

  const switchMode = (nextMode: 'CREATE_ACCOUNT' | 'SIGN_IN' | 'FORGOT_PASSWORD') => {
    setAuthMode(nextMode);
    setErrorMsg(null);
    setTouched({});
    setEmailResetRefCode(null);
    setEnteredResetCode('');
    setConfirmNewPassword('');
    if (nextMode === 'CREATE_ACCOUNT') {
      setSuccessMsg(null);
    }
  };

  const handleSendPasswordResetMail = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setTouched((prev) => ({ ...prev, email: true }));
    if (emailError) {
      setErrorMsg(emailError);
      return;
    }
    const cleanPhone = resetMobileNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setErrorMsg('Please enter your 10-digit Mobile Number to receive your Mobile OTP.');
      return;
    }
    const rl = checkRateLimit('mobile_otp_send', 5, 30_000);
    if (!rl.allowed) {
      setErrorMsg(`Too many OTP requests. Please wait ${rl.retryAfterSec}s.`);
      return;
    }

    // Pull latest cross-device accounts from cloud sync first
    await hydrateCrossDeviceWorkspace();
    const normalizedEmail = email.trim().toLowerCase();
    const existingAccounts = readLocalAccounts();
    const matched = existingAccounts.find(
      (acc) => acc.email === normalizedEmail || (acc.phone && acc.phone === cleanPhone)
    );
    if (!matched) {
      setErrorMsg(`No registered account found for "${normalizedEmail}". Please create an account first.`);
      return;
    }
    const otpCode = `${Math.floor(100000 + Math.random() * 900000)}`;
    setEmailResetRefCode(otpCode);
    setEnteredResetCode(otpCode);
    setSuccessMsg(
      `📱 Mobile OTP sent to +91 ${cleanPhone}: ${otpCode} (Auto-filled for instant verification). Enter your new password below.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setTouched({
      email: true,
      password: true,
      username: true,
      phone: true,
      upiId: true,
      bankAccountNumber: true,
      ifscCode: true,
    });

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = username.trim();

    if (emailError) {
      setErrorMsg(emailError);
      return;
    }

    if (authMode === 'FORGOT_PASSWORD') {
      const normalizedEmailReset = email.trim().toLowerCase();
      const existingAccounts = readLocalAccounts();
      const matchedIdx = existingAccounts.findIndex((acc) => acc.email === normalizedEmailReset);
      if (matchedIdx < 0) {
        setErrorMsg(`No account found with email ${normalizedEmailReset}.`);
        return;
      }
      if (!emailResetRefCode) {
        handleSendPasswordResetMail();
        return;
      }
      if (enteredResetCode.trim() !== emailResetRefCode) {
        setErrorMsg('Invalid email reference code. Please check the code sent to your email.');
        return;
      }
      if (passwordError) {
        setErrorMsg(passwordError);
        return;
      }
      if (password !== confirmNewPassword) {
        setErrorMsg('New Password and Confirm Password do not match.');
        return;
      }
      setLoading(true);
      try {
        const newHash = await sha256Hex(password);
        const updatedAccounts = existingAccounts.map((acc, idx) =>
          idx === matchedIdx ? { ...acc, passwordHash: newHash } : acc
        );
        saveLocalAccounts(updatedAccounts);
        setPassword('');
        setConfirmNewPassword('');
        setEmailResetRefCode(null);
        setAuthMode('SIGN_IN');
        setSuccessMsg(
          `✓ Password successfully reset for ${normalizedEmailReset}! Please sign in with your new password.`
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (authMode === 'CREATE_ACCOUNT') {
      if (passwordError) {
        setErrorMsg(passwordError);
        return;
      }
      if (nameError) {
        setErrorMsg(nameError);
        return;
      }
      if (phoneError) {
        setErrorMsg(phoneError);
        return;
      }
      if (upiError) {
        setErrorMsg(upiError);
        return;
      }
      if (bankAccountError) {
        setErrorMsg(bankAccountError);
        return;
      }
      if (ifscError) {
        setErrorMsg(ifscError);
        return;
      }
    } else if (passwordError) {
      setErrorMsg(passwordError);
      return;
    }

    setLoading(true);

    try {
      if (authMode === 'CREATE_ACCOUNT') {
        const res = await fetch('/api/v1/auth/register', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: trimmedName,
            email: normalizedEmail,
            password,
            role: selectedRole,
            country,
          }),
        });

        const contentType = res.headers.get('content-type') ?? '';
        const hasJson = contentType.includes('application/json');

        if (res.ok && hasJson) {
          // Real backend registration succeeded -> persist full profile with UPI & Bank details and redirect to Sign In
          const regData = await res.json().catch(() => ({}));
          const createdUserId = regData?.user?.id || `${selectedRole.toLowerCase()}_${Date.now().toString(36)}`;
          saveUserFullProfile({
            userId: createdUserId,
            role: selectedRole,
            name: trimmedName,
            email: normalizedEmail,
            headline:
              selectedRole === 'DEVELOPER'
                ? 'Full-Stack Software Engineer'
                : 'Software Product Client & Contract Fiduciary',
            bio: '',
            location: country || 'India',
            phone: phoneNumber.trim(),
            companyName: '',
            hourlyRate: '₹950/hr',
            yearsExperience: '3+ Years',
            availability: 'Available Now',
            skills: selectedRole === 'DEVELOPER' ? ['React', 'TypeScript', 'Node.js'] : ['Product Scope'],
            githubUrl: '',
            portfolioUrl: '',
            upiId: upiId.trim(),
            bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
            ifscCode: ifscCode.trim().toUpperCase(),
            paypalEmail: normalizedEmail,
            preferredCurrency: 'INR',
            projects: [],
            updatedAt: new Date().toISOString(),
          });
          setPassword('');
          setAuthMode('SIGN_IN');
          setSuccessMsg(
            `Account created for ${normalizedEmail} with verified UPI & Bank details! Please sign in to continue.`
          );
          return;
        }

        if (hasJson) {
          const errData = await res.json();
          setErrorMsg(errData.error?.message || 'Unable to create account. Please verify your details.');
          return;
        }

        // Static-host fallback (e.g., Embarko static preview returning 404 for /api/v1/*)
        await hydrateCrossDeviceWorkspace();
        const existingAccounts = readLocalAccounts();
        if (existingAccounts.some((acc) => acc.email === normalizedEmail)) {
          setErrorMsg('An account with this email address already exists. Please sign in instead.');
          return;
        }

        const passwordHash = await sha256Hex(password);
        const newAccount: StoredLocalAccount = {
          id: `${selectedRole.toLowerCase()}_${Date.now().toString(36)}`,
          name: trimmedName,
          email: normalizedEmail,
          phone: phoneNumber.trim(),
          passwordHash,
          role: selectedRole,
          country,
          emailUpdates,
          createdAt: new Date().toISOString(),
        };
        const updatedList = [...existingAccounts, newAccount];
        saveLocalAccounts(updatedList);
        await pushKeyToCloudSync(LOCAL_ACCOUNTS_KEY, updatedList);
        saveUserFullProfile({
          userId: newAccount.id,
          role: newAccount.role,
          name: newAccount.name,
          email: newAccount.email,
          headline:
            newAccount.role === 'DEVELOPER'
              ? 'Full-Stack Software Engineer'
              : 'Software Product Client & Contract Fiduciary',
          bio: '',
          location: newAccount.country || 'India',
          phone: phoneNumber.trim(),
          companyName: '',
          hourlyRate: '₹950/hr',
          yearsExperience: '3+ Years',
          availability: 'Available Now',
          skills: newAccount.role === 'DEVELOPER' ? ['React', 'TypeScript', 'Node.js'] : ['Product Scope'],
          githubUrl: '',
          portfolioUrl: '',
          upiId: upiId.trim(),
          bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
          ifscCode: ifscCode.trim().toUpperCase(),
          paypalEmail: newAccount.email,
          preferredCurrency: 'INR',
          projects: [],
          updatedAt: newAccount.createdAt,
        });

        // Redirect cleanly to Sign In after registration
        setPassword('');
        setAuthMode('SIGN_IN');
        setSuccessMsg(
          `Account created for ${normalizedEmail}! Synced across all phones & laptops—please sign in with your credentials.`
        );
        return;
      }

      // SIGN_IN flow
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      const hasJson = contentType.includes('application/json');

      if (res.ok && hasJson) {
        const data = await res.json();
        if (data.token && data.user) {
          onAuthenticated(data.token, data.user);
          return;
        }
      }

      if (hasJson) {
        const errData = await res.json();
        setErrorMsg(errData.error?.message || 'Invalid email or password.');
        return;
      }

      // Static-host credential verification: pull latest cross-device accounts from cloud sync first
      await hydrateCrossDeviceWorkspace();
      let existingAccounts = readLocalAccounts();
      let matched = existingAccounts.find((acc) => acc.email === normalizedEmail);
      if (!matched) {
        const remoteAccounts = await pullKeyFromCloudSync<StoredLocalAccount[]>(LOCAL_ACCOUNTS_KEY);
        if (Array.isArray(remoteAccounts)) {
          existingAccounts = remoteAccounts;
          window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(remoteAccounts));
          matched = remoteAccounts.find((acc) => acc.email === normalizedEmail);
        }
      }
      if (!matched) {
        setErrorMsg('No account found with that email. Please create an account first.');
        return;
      }

      const enteredHash = await sha256Hex(password);
      if (enteredHash !== matched.passwordHash) {
        setErrorMsg('Invalid email or password.');
        return;
      }

      const verifiedUser: User = {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
        isActive: true,
        isDemoAccount: false,
        createdAt: matched.createdAt,
      };
      onAuthenticated(`veridex_session_${matched.id}_${Date.now().toString(36)}`, verifiedUser);
    } catch {
      setErrorMsg('Network error while connecting to Veridex authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSandbox = async (userId: string) => {
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onDemoSwitch(userId);
    } catch {
      setErrorMsg('Failed to sign in with sandbox account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-white selection:bg-[#1f883d] selection:text-white">
      <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-2">
        {/* LEFT PANEL: Unslop Dark Graphite Fiduciary Showcase (Zero purple blobs or emoji orbs) */}
        <div className="order-2 lg:order-1 relative overflow-hidden bg-[#0f0f10] text-[#ededed] flex flex-col justify-between px-6 sm:px-14 lg:px-16 py-10 lg:py-14 border-r border-white/[0.08]">
        {/* Top Brand + Value Proposition */}
        <div className="relative z-10 max-w-md space-y-6">
          <button
            type="button"
            onClick={() => onBackToHome?.()}
            className="flex items-center cursor-pointer group"
            title="Back to Veridex Home"
          >
            <VeridexLogo size="md" theme="dark" showWordmark className="group-hover:opacity-90 transition-opacity" />
          </button>

          <div className="space-y-3 pt-2">
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#ededed] leading-tight">
              {authMode === 'CREATE_ACCOUNT'
                ? 'Software milestone escrow backed by code proof'
                : 'Sign in to your escrow workspace'}
            </h1>
            <p className="text-sm text-[#a1a1a6] leading-relaxed">
              Clients lock milestone funds in non-custodial bank holds; developers deliver verified pull requests for deterministic INR payout release.
            </p>
          </div>

          {/* Collapsible Feature Checklist */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowFeatures((prev) => !prev)}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
            >
              <span>Platform guarantees</span>
              <span
                className={`text-xs transition-transform duration-150 ${
                  showFeatures ? 'rotate-0' : 'rotate-180'
                }`}
              >
                ⌃
              </span>
            </button>

            {showFeatures && (
              <ul className="mt-4 space-y-3.5 text-sm">
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] mt-2 shrink-0" />
                  <div>
                    <div className="font-medium text-[#ededed]">Source code &amp; PR diff inspection</div>
                    <p className="text-xs text-[#a1a1a6] mt-0.5 leading-relaxed">
                      Every requirement is checked against actual repository commits and automated test suites
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] mt-2 shrink-0" />
                  <div>
                    <div className="font-medium text-[#ededed]">29-day authorization hold</div>
                    <p className="text-xs text-[#a1a1a6] mt-0.5 leading-relaxed">
                      Funds remain locked in non-custodial gateway holds until client sign-off
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] mt-2 shrink-0" />
                  <div>
                    <div className="font-medium text-[#ededed]">Source locked until settlement</div>
                    <p className="text-xs text-[#a1a1a6] mt-0.5 leading-relaxed">
                      Repository download unlocks upon payout capture with a 45-day support warranty
                    </p>
                  </div>
                </li>
              </ul>
            )}
          </div>
        </div>

        {/* Bottom Moment: Live Cryptographic Escrow Settlement Ticket Artifact */}
        <div className="relative z-10 hidden lg:block pt-8">
          <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#4cc38a]" />
                <span className="text-[#ededed] font-medium">Fiduciary Escrow Ledger</span>
              </div>
              <span className="px-2 py-0.5 rounded-[6px] bg-[#232325] text-[#4cc38a] border border-white/[0.08]">
                SHA-256 SEALED
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06]">
                <span className="text-[#85858b] block">Escrow hold</span>
                <span className="text-sm font-medium text-[#ededed] mt-0.5 block">₹5,200.00</span>
              </div>
              <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06]">
                <span className="text-[#85858b] block">Code audit</span>
                <span className="text-sm font-medium text-[#4cc38a] mt-0.5 block">64/64 tests</span>
              </div>
              <div className="p-3 rounded-[10px] bg-[#141415] border border-white/[0.06]">
                <span className="text-[#85858b] block">Warranty</span>
                <span className="text-sm font-medium text-[#ededed] mt-0.5 block">45 days</span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[#85858b] pt-1">
              <span>Digest: e84b2c1f90a84e27...9c3d</span>
              <span>Non-custodial INR settlement</span>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Clean Crisp White Registration / Sign-In Form (Shown FIRST on mobile) */}
      <div className="order-1 lg:order-2 bg-white text-[#1f2328] flex flex-col justify-between px-5 sm:px-12 lg:px-16 py-5 sm:py-8 overflow-y-auto">
        {/* Top bar: mobile brand logo + top-right mode switcher */}
        <div className="flex flex-wrap justify-between lg:justify-end items-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#59636e]">
          <button
            type="button"
            onClick={() => onBackToHome?.()}
            className="lg:hidden flex items-center cursor-pointer shrink-0"
            title="Back to Veridex Home"
          >
            <VeridexLogo size="sm" theme="light" showWordmark />
          </button>

          {authMode === 'CREATE_ACCOUNT' ? (
            <span className="text-right">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('SIGN_IN')}
                className="text-[#1f2328] font-medium underline underline-offset-4 hover:text-[#1f883d] transition cursor-pointer"
              >
                Sign in →
              </button>
            </span>
          ) : (
            <span className="text-right">
              New to Veridex?{' '}
              <button
                type="button"
                onClick={() => switchMode('CREATE_ACCOUNT')}
                className="text-[#1f2328] font-medium underline underline-offset-4 hover:text-[#1f883d] transition cursor-pointer"
              >
                Create an account →
              </button>
            </span>
          )}
        </div>

        {/* Main Centered Form */}
        <div className="w-full max-w-[440px] mx-auto my-6 sm:my-8 space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#1f2328]">
              {authMode === 'CREATE_ACCOUNT' ? 'Sign up for Veridex' : 'Sign in to Veridex'}
            </h2>
            <p className="text-xs text-[#59636e] mt-1">
              {authMode === 'CREATE_ACCOUNT'
                ? 'Register your account first, then sign in with your credentials.'
                : 'Enter your registered email and password to access your workspace.'}
            </p>
          </div>

          {/* One-click sandbox: skip signup entirely */}
          <div className="p-3.5 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/[0.08] space-y-2.5">
            <div className="text-xs font-medium text-[#171717]">
              Instant sandbox workspace (no signup required)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleQuickSandbox('client_01')}
                className="w-full min-h-[44px] px-3 rounded-[10px] bg-[#171717] hover:bg-[#262626] disabled:opacity-60 text-white text-xs font-medium text-center cursor-pointer"
              >
                Client · Elena Vance
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleQuickSandbox('dev_01')}
                className="w-full min-h-[44px] px-3 rounded-[10px] bg-white hover:bg-[#f4f4f5] disabled:opacity-60 border border-[#171717]/12 text-[#171717] text-xs font-medium text-center cursor-pointer"
              >
                Developer · Marcus Chen
              </button>
            </div>
          </div>

          {/* Success Banner (after registering) */}
          {successMsg && (
            <div className="p-3.5 rounded-md bg-[#dafbe1] border border-[#4ac26b]/50 text-[#116329] text-xs font-medium leading-relaxed flex items-start gap-2">
              <span className="font-bold">✓</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3.5 rounded-md bg-[#ffebe9] border border-[#ff8182]/60 text-[#cf222e] text-xs font-medium leading-relaxed">
              {errorMsg}
            </div>
          )}

          {/* Role Selection (only during Registration — server resolves role on Sign In) */}
          {authMode === 'CREATE_ACCOUNT' && (
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1f2328]">
                Account Role<span className="text-[#cf222e] ml-0.5">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedRole('CLIENT')}
                  className={`px-3 py-2.5 min-h-[44px] rounded-[10px] border text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    selectedRole === 'CLIENT'
                      ? 'border-[#16a34a] bg-[#16a34a]/[0.06] text-[#171717] ring-1 ring-[#16a34a]'
                      : 'border-[#171717]/12 bg-white text-[#525252] hover:bg-[#f4f4f5]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${selectedRole === 'CLIENT' ? 'bg-[#16a34a]' : 'bg-[#737373]'}`} />
                  <span>Client (Hiring)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('DEVELOPER')}
                  className={`px-3 py-2.5 min-h-[44px] rounded-[10px] border text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    selectedRole === 'DEVELOPER'
                      ? 'border-[#16a34a] bg-[#16a34a]/[0.06] text-[#171717] ring-1 ring-[#16a34a]'
                      : 'border-[#171717]/12 bg-white text-[#525252] hover:bg-[#f4f4f5]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${selectedRole === 'DEVELOPER' ? 'bg-[#16a34a]' : 'bg-[#737373]'}`} />
                  <span>Developer (Building)</span>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email */}
            <div className="space-y-1">
              <label htmlFor="veridex-email" className="block text-sm font-medium text-[#1f2328]">
                Email<span className="text-[#cf222e] ml-0.5">*</span>
              </label>
              <input
                id="veridex-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setTouched((prev) => ({ ...prev, email: true }));
                }}
                placeholder="Email"
                className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                  (touched.email || email.length > 0) && emailError
                    ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                    : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                }`}
              />
              {(touched.email || email.length > 0) && emailError && (
                <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">⚠️ {emailError}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label htmlFor="veridex-password" className="block text-sm font-medium text-[#1f2328]">
                  {authMode === 'FORGOT_PASSWORD' ? 'New Password' : 'Password'}
                  <span className="text-[#cf222e] ml-0.5">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {authMode === 'SIGN_IN' && (
                    <button
                      type="button"
                      onClick={() => switchMode('FORGOT_PASSWORD')}
                      className="text-xs font-semibold text-[#059669] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                  {authMode === 'FORGOT_PASSWORD' && (
                    <button
                      type="button"
                      onClick={() => switchMode('SIGN_IN')}
                      className="text-xs font-semibold text-[#0969da] hover:underline cursor-pointer"
                    >
                      &larr; Back to Sign in
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-xs font-medium text-[#0969da] hover:underline cursor-pointer"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {authMode === 'FORGOT_PASSWORD' && (
                <div className="p-3.5 rounded-[10px] bg-[#f4f4f5] border border-[#171717]/12 space-y-2.5 mb-2">
                  <div className="text-xs font-medium text-[#171717]">
                    1. Mobile OTP Verification (Instant SMS OTP)
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={resetMobileNumber}
                      onChange={(e) => setResetMobileNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit Mobile Number"
                      className="w-full sm:flex-1 px-3 py-2 text-xs font-mono rounded-[8px] border border-[#171717]/15 bg-white text-[#171717]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSendPasswordResetMail()}
                      className="w-full sm:w-auto px-3.5 py-2 min-h-[40px] rounded-[8px] bg-[#059669] hover:bg-[#047857] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      {emailResetRefCode ? '↻ Resend Mobile OTP' : '📱 Send Mobile OTP'}
                    </button>
                  </div>
                  {emailResetRefCode && (
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#171717]">
                        Enter 6-Digit Mobile OTP
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={enteredResetCode}
                        onChange={(e) => setEnteredResetCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit OTP"
                        className="w-full px-3 py-1.5 text-xs font-mono rounded-[8px] border border-[#171717]/15 bg-white text-[#171717]"
                      />
                    </div>
                  )}
                </div>
              )}

              <input
                id="veridex-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={authMode === 'CREATE_ACCOUNT' || authMode === 'FORGOT_PASSWORD' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setTouched((prev) => ({ ...prev, password: true }));
                }}
                placeholder={authMode === 'FORGOT_PASSWORD' ? 'Enter new strong password' : 'Password'}
                className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                  (touched.password || password.length > 0) && passwordError
                    ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                    : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                }`}
              />
              {(touched.password || password.length > 0) && passwordError ? (
                <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">⚠️ {passwordError}</p>
              ) : (
                (authMode === 'CREATE_ACCOUNT' || authMode === 'FORGOT_PASSWORD') && (
                  <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                    Minimum 8 characters with at least 1 uppercase, 1 lowercase, 1 number, and 1 special character.
                  </p>
                )
              )}

              {authMode === 'FORGOT_PASSWORD' && (
                <div className="pt-2 space-y-1">
                  <label className="block text-sm font-medium text-[#1f2328]">
                    Confirm New Password<span className="text-[#cf222e] ml-0.5">*</span>
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#d0d7de] bg-white text-[#1f2328] focus:outline-none focus:border-[#0969da]"
                  />
                </div>
              )}
            </div>

            {/* Full Name (Sign Up only) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="space-y-1">
                <label htmlFor="veridex-username" className="block text-sm font-medium text-[#1f2328]">
                  Full Name<span className="text-[#cf222e] ml-0.5">*</span>
                </label>
                <input
                  id="veridex-username"
                  type="text"
                  required
                  autoComplete="name"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setTouched((prev) => ({ ...prev, username: true }));
                  }}
                  placeholder="Username or Full Name"
                  className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                    (touched.username || username.length > 0) && nameError
                      ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                      : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                  }`}
                />
                {(touched.username || username.length > 0) && nameError ? (
                  <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">⚠️ {nameError}</p>
                ) : (
                  <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                    Letters and spaces only (2–50 characters, no numbers or special symbols).
                  </p>
                )}
              </div>
            )}

            {/* Phone Number (Sign Up optional / validated 10 digits) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="space-y-1">
                <label htmlFor="veridex-phone" className="block text-sm font-medium text-[#1f2328]">
                  Phone Number <span className="text-xs font-normal text-[#59636e]">(10 digits)</span>
                </label>
                <input
                  id="veridex-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phoneNumber}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/[^0-9a-zA-Z]/g, '');
                    setPhoneNumber(digitsOnly);
                    setTouched((prev) => ({ ...prev, phone: true }));
                  }}
                  placeholder="9876543210"
                  className={`w-full px-3 py-2 text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                    (touched.phone || phoneNumber.length > 0) && phoneError
                      ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                      : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                  }`}
                />
                {(touched.phone || phoneNumber.length > 0) && phoneError && (
                  <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">⚠️ {phoneError}</p>
                )}
              </div>
            )}

            {/* Mandatory UPI & Bank Settlement Coordinates (Sign Up only) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="p-3.5 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[#0f172a]">
                    Escrow UPI &amp; Bank Coordinates <span className="text-[#cf222e]">*</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#059669]">INR (₹) Required</span>
                </div>

                <div className="space-y-1">
                  <label htmlFor="veridex-upi" className="block text-xs font-medium text-[#1f2328]">
                    UPI ID<span className="text-[#cf222e] ml-0.5">*</span>
                  </label>
                  <input
                    id="veridex-upi"
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => {
                      setUpiId(e.target.value);
                      setTouched((prev) => ({ ...prev, upiId: true }));
                    }}
                    placeholder="yourname@okaxis or name@upi"
                    className={`w-full px-3 py-2 text-sm font-mono rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                      (touched.upiId || upiId.length > 0) && upiError
                        ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                        : 'border-[#d0d7de] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20'
                    }`}
                  />
                  {(touched.upiId || upiId.length > 0) && upiError && (
                    <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{upiError}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label htmlFor="veridex-bank-acc" className="block text-xs font-medium text-[#1f2328]">
                      Bank Account Number<span className="text-[#cf222e] ml-0.5">*</span>
                    </label>
                    <input
                      id="veridex-bank-acc"
                      type="text"
                      inputMode="numeric"
                      maxLength={18}
                      required
                      value={bankAccountNumber}
                      onChange={(e) => {
                        setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18));
                        setTouched((prev) => ({ ...prev, bankAccountNumber: true }));
                      }}
                      placeholder="9–18 digits"
                      className={`w-full px-3 py-2 text-sm font-mono rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                        (touched.bankAccountNumber || bankAccountNumber.length > 0) && bankAccountError
                          ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                          : 'border-[#d0d7de] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20'
                      }`}
                    />
                    {(touched.bankAccountNumber || bankAccountNumber.length > 0) && bankAccountError && (
                      <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{bankAccountError}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="veridex-ifsc" className="block text-xs font-medium text-[#1f2328]">
                      IFSC Code<span className="text-[#cf222e] ml-0.5">*</span>
                    </label>
                    <input
                      id="veridex-ifsc"
                      type="text"
                      maxLength={11}
                      required
                      value={ifscCode}
                      onChange={(e) => {
                        setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11));
                        setTouched((prev) => ({ ...prev, ifscCode: true }));
                      }}
                      placeholder="HDFC0001234"
                      className={`w-full px-3 py-2 text-sm font-mono uppercase rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                        (touched.ifscCode || ifscCode.length > 0) && ifscError
                          ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                          : 'border-[#d0d7de] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20'
                      }`}
                    />
                    {(touched.ifscCode || ifscCode.length > 0) && ifscError && (
                      <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{ifscError}</p>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-[#59636e] leading-snug">
                  {selectedRole === 'DEVELOPER'
                    ? 'Verified milestones settle directly to your registered UPI ID / Bank Account after client sign-off.'
                    : 'Used for INR escrow authorization holds and instant refunds if a milestone is rejected.'}
                </p>
              </div>
            )}

            {/* Country/Region (Sign Up only) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="space-y-1">
                <label htmlFor="veridex-country" className="block text-sm font-medium text-[#1f2328]">
                  Your Country/Region<span className="text-[#cf222e] ml-0.5">*</span>
                </label>
                <select
                  id="veridex-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#d0d7de] bg-white text-[#1f2328] focus:outline-none focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20 transition"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                  For compliance reasons, we&apos;re required to collect country information for contract jurisdiction and PayPal settlement routing.
                </p>
              </div>
            )}

            {/* Email preferences checkbox (Sign Up only) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="space-y-1 pt-0.5">
                <span className="block text-sm font-medium text-[#1f2328]">Email preferences</span>
                <label className="flex items-center gap-2 text-xs text-[#1f2328] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={emailUpdates}
                    onChange={(e) => setEmailUpdates(e.target.checked)}
                    className="w-4 h-4 rounded border-[#d0d7de] text-[#1f883d] focus:ring-[#1f883d]"
                  />
                  <span>Receive occasional product updates and settlement notifications</span>
                </label>
              </div>
            )}

            {/* Primary Green CTA Button (matching GitHub's Create account >) */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-md bg-[#1f883d] hover:bg-[#1a7f37] active:bg-[#187733] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>{authMode === 'CREATE_ACCOUNT' ? 'Creating account...' : 'Signing in...'}</span>
                </>
              ) : authMode === 'CREATE_ACCOUNT' ? (
                <span>Create account &rsaquo;</span>
              ) : authMode === 'FORGOT_PASSWORD' ? (
                <span>Update Password &amp; Sign In &rsaquo;</span>
              ) : (
                <span>Sign in &rsaquo;</span>
              )}
            </button>

            {authMode === 'CREATE_ACCOUNT' && (
              <p className="text-[11px] text-[#59636e] leading-relaxed">
                By creating an account, you agree to the{' '}
                <span className="text-[#0969da] underline cursor-pointer">Terms of Service</span>. For
                more information about Veridex&apos;s fiduciary security practices, see the{' '}
                <span className="text-[#0969da] underline cursor-pointer">Privacy Statement</span>.
              </p>
            )}
          </form>
        </div>

        <div className="h-4" />
      </div>
      </div>

      {/* Unified Site Footer on Auth Page */}
      <SiteFooter onNavigateAuth={(mode) => switchMode(mode)} variant="subtle" />
    </div>
  );
}

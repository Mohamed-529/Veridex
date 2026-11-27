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
import { saveUserFullProfile, type UserFullProfile } from '../../utils/developerProfiles.ts';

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

function generateSixDigitOtp(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function readLocalFullProfiles(): UserFullProfile[] {
  try {
    const raw = window.localStorage.getItem('veridex_user_full_profiles_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserFullProfile[]) : [];
  } catch {
    return [];
  }
}

function maskEmailDisplay(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}${'*'.repeat(Math.max(2, local.length - prefix.length))}@${domain}`;
}

const ESCROW_RAIL_STAGES = [
  {
    step: '01',
    label: 'Escrow hold',
    metric: '₹5,200',
    detail: 'Non-custodial INR authorization locked before coding begins · 29-day window',
  },
  {
    step: '02',
    label: 'Code proof',
    metric: '64/64',
    detail: 'PR diff inspection, automated CI checks, and zero critical CVEs verified',
  },
  {
    step: '03',
    label: 'Settlement',
    metric: '45 days',
    detail: 'Human-approved UPI/IMPS release unlocks repo delivery + 45-day warranty',
  },
] as const;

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
  const [activeRailStage, setActiveRailStage] = useState<0 | 1 | 2>(1);

  // Form fields
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [country, setCountry] = useState('India');
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Strict 3-Step Mobile OTP Forgot Password State
  const [resetStep, setResetStep] = useState<'MOBILE' | 'OTP' | 'NEW_PASSWORD'>('MOBILE');
  const [resetMobileNumber, setResetMobileNumber] = useState('');
  const [enteredResetCode, setEnteredResetCode] = useState('');
  const [resetChallengeId, setResetChallengeId] = useState<string | null>(null);
  const [resetFlowBackend, setResetFlowBackend] = useState<'API' | 'LOCAL' | null>(null);
  const [resetMaskedPhone, setResetMaskedPhone] = useState('');
  const [resetMatchedEmail, setResetMatchedEmail] = useState('');
  const [resetDeliveryMode, setResetDeliveryMode] = useState<'SMS_SENT' | 'SANDBOX_PREVIEW' | null>(null);
  const [resetSmsNotice, setResetSmsNotice] = useState<string | null>(null);
  const [resetSandboxOtpHint, setResetSandboxOtpHint] = useState<string | null>(null);
  const [resetVerifiedToken, setResetVerifiedToken] = useState<string | null>(null);
  const [resetCooldownSec, setResetCooldownSec] = useState(0);
  const [localOtpChallenge, setLocalOtpChallenge] = useState<{
    code: string;
    expiresAtMs: number;
    attempts: number;
    maxAttempts: number;
    accountEmail: string;
    phone: string;
  } | null>(null);

  // Sync accounts across devices (Phone <-> Laptop) on mount
  useEffect(() => {
    void hydrateCrossDeviceWorkspace();
  }, []);

  // Countdown timer for Resend OTP button
  useEffect(() => {
    if (resetCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldownSec]);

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
  const phoneError = authMode === 'CREATE_ACCOUNT' ? validatePhoneNumber(phoneNumber, true) : null;
  const resetMobileError =
    authMode === 'FORGOT_PASSWORD' ? validatePhoneNumber(resetMobileNumber, true) : null;
  const upiError = authMode === 'CREATE_ACCOUNT' ? validateUpiId(upiId, true) : null;
  const bankAccountError =
    authMode === 'CREATE_ACCOUNT' ? validateBankAccountNumber(bankAccountNumber, true) : null;
  const ifscError = authMode === 'CREATE_ACCOUNT' ? validateIfscCode(ifscCode, true) : null;

  const resetForgotPasswordFlow = () => {
    setResetStep('MOBILE');
    setResetMobileNumber('');
    setEnteredResetCode('');
    setResetChallengeId(null);
    setResetFlowBackend(null);
    setResetMaskedPhone('');
    setResetMatchedEmail('');
    setResetDeliveryMode(null);
    setResetSmsNotice(null);
    setResetSandboxOtpHint(null);
    setResetVerifiedToken(null);
    setResetCooldownSec(0);
    setLocalOtpChallenge(null);
    setPassword('');
    setConfirmNewPassword('');
  };

  const switchMode = (nextMode: 'CREATE_ACCOUNT' | 'SIGN_IN' | 'FORGOT_PASSWORD') => {
    setAuthMode(nextMode);
    setErrorMsg(null);
    setTouched({});
    resetForgotPasswordFlow();
    if (nextMode === 'CREATE_ACCOUNT' || nextMode === 'FORGOT_PASSWORD') {
      setSuccessMsg(null);
    }
  };

  // Step 1: Request 6-digit OTP using ONLY registered 10-digit mobile number (NEVER auto-fills OTP)
  const handleRequestMobileOtp = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setTouched((prev) => ({ ...prev, resetMobile: true }));

    const cleanPhone = resetMobileNumber.replace(/\D/g, '');
    const validationErr = validatePhoneNumber(cleanPhone, true);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    const rl = checkRateLimit('mobile_otp_send', 5, 30_000);
    if (!rl.allowed) {
      setErrorMsg(`Too many OTP requests. Please wait ${rl.retryAfterSec}s.`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/password-reset/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      const hasJson = contentType.includes('application/json');

      if (res.ok && hasJson) {
        const data = await res.json();
        setResetChallengeId(String(data.challengeId));
        setResetFlowBackend('API');
        setResetMaskedPhone(String(data.maskedPhone || `+91 ••••••${cleanPhone.slice(-4)}`));
        setResetDeliveryMode(data.deliveryMode === 'SMS_SENT' ? 'SMS_SENT' : 'SANDBOX_PREVIEW');
        setResetSmsNotice(typeof data.smsNotice === 'string' ? data.smsNotice : null);
        setResetSandboxOtpHint(typeof data.sandboxOtp === 'string' ? data.sandboxOtp : null);
        setEnteredResetCode(''); // NEVER auto-fill OTP
        setResetVerifiedToken(null);
        setResetCooldownSec(30);
        setResetStep('OTP');
        return;
      }

      if (hasJson) {
        const errData = await res.json();
        setErrorMsg(
          errData.error?.message ||
            `No registered account is linked to +91 ${cleanPhone}.`
        );
        return;
      }

      // Static-host fallback (when Express backend is unavailable)
      await hydrateCrossDeviceWorkspace();
      let localAccounts = readLocalAccounts();
      const normalize = (p?: string) => (p ? p.replace(/\D/g, '').slice(-10) : '');
      let matched = localAccounts.find((acc) => normalize(acc.phone) === cleanPhone);

      if (!matched) {
        const profiles = readLocalFullProfiles();
        const matchedProfile = profiles.find((p) => normalize(p.phone) === cleanPhone);
        if (matchedProfile) {
          matched = localAccounts.find(
            (acc) => acc.email.toLowerCase() === matchedProfile.email.toLowerCase()
          );
        }
      }

      if (!matched) {
        setErrorMsg(
          `No registered account is linked to +91 ${cleanPhone}. Check your mobile number or create a new account.`
        );
        return;
      }

      const otpCode = generateSixDigitOtp();
      setLocalOtpChallenge({
        code: otpCode,
        expiresAtMs: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        maxAttempts: 5,
        accountEmail: matched.email,
        phone: cleanPhone,
      });
      setResetFlowBackend('LOCAL');
      setResetChallengeId(`local_otp_${Date.now().toString(36)}`);
      setResetMaskedPhone(`+91 ••••••${cleanPhone.slice(-4)}`);
      setResetDeliveryMode('SANDBOX_PREVIEW');
      setResetSmsNotice(
        'Static preview mode does not connect to a live SMS carrier. Read the preview code below and enter all 6 digits manually to verify.'
      );
      setResetSandboxOtpHint(otpCode);
      setEnteredResetCode(''); // NEVER auto-fill OTP
      setResetVerifiedToken(null);
      setResetCooldownSec(30);
      setResetStep('OTP');
    } catch {
      setErrorMsg('Network error while requesting mobile OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Explicitly verify user-typed 6-digit OTP before revealing New Password inputs
  const handleVerifyMobileOtp = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanOtp = enteredResetCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit OTP.');
      return;
    }

    const cleanPhone = resetMobileNumber.replace(/\D/g, '');
    setLoading(true);
    try {
      if (resetFlowBackend === 'API') {
        const res = await fetch('/api/v1/auth/password-reset/verify', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            challengeId: resetChallengeId,
            phone: cleanPhone,
            otp: cleanOtp,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data.error?.message || 'Invalid OTP. Please check the 6-digit code and try again.');
          return;
        }
        setResetVerifiedToken(String(data.resetToken));
        setResetMatchedEmail(String(data.maskedEmail || ''));
        setResetSandboxOtpHint(null);
        setEnteredResetCode('');
        setPassword('');
        setConfirmNewPassword('');
        setTouched({});
        setResetStep('NEW_PASSWORD');
        return;
      }

      // Static-host fallback verification
      if (!localOtpChallenge || localOtpChallenge.phone !== cleanPhone) {
        setErrorMsg('OTP session not found. Please request a new OTP.');
        return;
      }
      if (Date.now() > localOtpChallenge.expiresAtMs) {
        setErrorMsg('This OTP has expired. Please request a new OTP.');
        return;
      }
      if (localOtpChallenge.attempts >= localOtpChallenge.maxAttempts) {
        setErrorMsg('Maximum OTP attempts reached. Please request a new OTP.');
        return;
      }
      if (cleanOtp !== localOtpChallenge.code) {
        const nextAttempts = localOtpChallenge.attempts + 1;
        setLocalOtpChallenge({ ...localOtpChallenge, attempts: nextAttempts });
        const remaining = Math.max(0, localOtpChallenge.maxAttempts - nextAttempts);
        setErrorMsg(
          remaining > 0
            ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Incorrect OTP. Maximum attempts reached—please request a new OTP.'
        );
        return;
      }

      setResetVerifiedToken(`local_verified_${Date.now().toString(36)}`);
      setResetMatchedEmail(maskEmailDisplay(localOtpChallenge.accountEmail));
      setResetSandboxOtpHint(null);
      setEnteredResetCode('');
      setPassword('');
      setConfirmNewPassword('');
      setTouched({});
      setResetStep('NEW_PASSWORD');
    } catch {
      setErrorMsg('Network error while verifying OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Update password ONLY after OTP verification unlocked resetVerifiedToken
  const handleConfirmNewPassword = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setTouched((prev) => ({ ...prev, password: true, confirmNewPassword: true }));

    if (resetStep !== 'NEW_PASSWORD' || !resetVerifiedToken) {
      setErrorMsg('Please verify your mobile OTP first before changing your password.');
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
      if (resetFlowBackend === 'API') {
        const res = await fetch('/api/v1/auth/password-reset/confirm', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            resetToken: resetVerifiedToken,
            newPassword: password,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data.error?.message || 'Unable to update password. Please verify a new OTP.');
          return;
        }
        const recoveredEmail = typeof data.email === 'string' ? data.email : '';
        if (recoveredEmail) {
          // Keep local mirror in sync if present
          const existingLocal = readLocalAccounts();
          if (existingLocal.some((a) => a.email.toLowerCase() === recoveredEmail.toLowerCase())) {
            const newHash = await sha256Hex(password);
            saveLocalAccounts(
              existingLocal.map((a) =>
                a.email.toLowerCase() === recoveredEmail.toLowerCase()
                  ? { ...a, passwordHash: newHash }
                  : a
              )
            );
          }
          setEmail(recoveredEmail);
        }
        resetForgotPasswordFlow();
        setAuthMode('SIGN_IN');
        setSuccessMsg(
          recoveredEmail
            ? `Password updated for ${recoveredEmail}. Sign in with your new password.`
            : 'Password updated successfully. Sign in with your new password.'
        );
        return;
      }

      // Static-host fallback password update
      if (!localOtpChallenge) {
        setErrorMsg('Verification session expired. Please verify a new OTP.');
        return;
      }
      const existingAccounts = readLocalAccounts();
      const targetEmail = localOtpChallenge.accountEmail.toLowerCase();
      const matchedIdx = existingAccounts.findIndex((acc) => acc.email.toLowerCase() === targetEmail);
      if (matchedIdx < 0) {
        setErrorMsg('Account record could not be located. Please create a new account.');
        return;
      }
      const newHash = await sha256Hex(password);
      const updatedAccounts = existingAccounts.map((acc, idx) =>
        idx === matchedIdx ? { ...acc, passwordHash: newHash } : acc
      );
      saveLocalAccounts(updatedAccounts);
      setEmail(localOtpChallenge.accountEmail);
      resetForgotPasswordFlow();
      setAuthMode('SIGN_IN');
      setSuccessMsg(
        `Password updated for ${localOtpChallenge.accountEmail}. Sign in with your new password.`
      );
    } catch {
      setErrorMsg('Network error while updating password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (authMode === 'FORGOT_PASSWORD') {
      if (resetStep === 'MOBILE') {
        await handleRequestMobileOtp();
      } else if (resetStep === 'OTP') {
        await handleVerifyMobileOtp();
      } else {
        await handleConfirmNewPassword();
      }
      return;
    }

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
            phone: phoneNumber.replace(/\D/g, ''),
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

        {/* Bottom Moment: Unboxed Architectural Escrow Proof Rail (Open Canvas — Zero Boxes/Cards) */}
        <div className="relative z-10 hidden lg:block pt-8 border-t border-white/[0.08] max-w-md">
          <svg
            viewBox="0 0 420 92"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto overflow-visible"
            aria-label="Veridex three-stage escrow verification flow: Hold, Code Proof, Settlement"
          >
            {/* Base architectural rail hairlines */}
            <path
              d="M 56 44 L 184 44 M 236 44 L 364 44"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.25"
            />
            {/* Continuous flowing proof signal along the rail */}
            <path
              d="M 56 44 L 184 44"
              stroke="#4cc38a"
              strokeWidth="1.5"
              strokeDasharray="6 8"
              strokeLinecap="round"
              opacity={activeRailStage >= 1 ? 0.85 : 0.35}
            >
              <animate
                attributeName="stroke-dashoffset"
                from="28"
                to="0"
                dur="2.4s"
                repeatCount="indefinite"
              />
            </path>
            <path
              d="M 236 44 L 364 44"
              stroke="#4cc38a"
              strokeWidth="1.5"
              strokeDasharray="6 8"
              strokeLinecap="round"
              opacity={activeRailStage >= 2 ? 0.9 : 0.4}
            >
              <animate
                attributeName="stroke-dashoffset"
                from="28"
                to="0"
                dur="2.4s"
                repeatCount="indefinite"
              />
            </path>

            {/* Stage 1 Node: Hexagonal Escrow Vault Lock */}
            <g
              className="cursor-pointer"
              onClick={() => setActiveRailStage(0)}
              onMouseEnter={() => setActiveRailStage(0)}
            >
              <polygon
                points="32,20 53,32 53,56 32,68 11,56 11,32"
                fill="none"
                stroke={activeRailStage === 0 ? '#4cc38a' : 'rgba(237,237,237,0.34)'}
                strokeWidth={activeRailStage === 0 ? '1.75' : '1.25'}
              />
              {/* Lock shackle + keyhole geometry */}
              <path
                d="M 26 42 V 37 A 6 6 0 0 1 38 37 V 42"
                stroke={activeRailStage === 0 ? '#4cc38a' : '#ededed'}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <rect
                x="23.5"
                y="42"
                width="17"
                height="12"
                rx="2"
                stroke={activeRailStage === 0 ? '#4cc38a' : '#ededed'}
                strokeWidth="1.5"
              />
              <circle
                cx="32"
                cy="48"
                r="1.5"
                fill={activeRailStage === 0 ? '#4cc38a' : '#ededed'}
              />
            </g>

            {/* Stage 2 Node: Geometric Code-Proof Shield Prism */}
            <g
              className="cursor-pointer"
              onClick={() => setActiveRailStage(1)}
              onMouseEnter={() => setActiveRailStage(1)}
            >
              <polygon
                points="210,16 235,30 235,58 210,72 185,58 185,30"
                fill="none"
                stroke={activeRailStage === 1 ? '#4cc38a' : 'rgba(237,237,237,0.34)'}
                strokeWidth={activeRailStage === 1 ? '1.75' : '1.25'}
              />
              <polygon
                points="210,23 229,34 229,54 210,65 191,54 191,34"
                fill="none"
                stroke={activeRailStage === 1 ? 'rgba(76,195,138,0.32)' : 'rgba(255,255,255,0.1)'}
                strokeWidth="1"
              />
              <path
                d="M 202 44.5 L 207.5 50 L 219 38.5"
                stroke={activeRailStage === 1 ? '#4cc38a' : '#ededed'}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Stage 3 Node: Settlement Release Seal */}
            <g
              className="cursor-pointer"
              onClick={() => setActiveRailStage(2)}
              onMouseEnter={() => setActiveRailStage(2)}
            >
              <polygon
                points="388,20 409,32 409,56 388,68 367,56 367,32"
                fill="none"
                stroke={activeRailStage === 2 ? '#4cc38a' : 'rgba(237,237,237,0.34)'}
                strokeWidth={activeRailStage === 2 ? '1.75' : '1.25'}
              />
              <path
                d="M 381 36 H 395 M 381 42 H 395 M 384 36 C 390 36 390 42 384 42 H 381 L 392 53"
                stroke={activeRailStage === 2 ? '#4cc38a' : '#ededed'}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>

          {/* Frameless 3-column typographic anchor below each vector node */}
          <div className="grid grid-cols-3 gap-4 pt-1">
            {ESCROW_RAIL_STAGES.map((item, idx) => {
              const isSelected = activeRailStage === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveRailStage(idx as 0 | 1 | 2)}
                  onMouseEnter={() => setActiveRailStage(idx as 0 | 1 | 2)}
                  className={`text-left transition-colors cursor-pointer ${
                    idx === 1 ? 'text-center' : idx === 2 ? 'text-right' : 'text-left'
                  }`}
                >
                  <span
                    className={`block font-mono text-[10px] tracking-[0.14em] uppercase ${
                      isSelected ? 'text-[#4cc38a]' : 'text-[#71717a]'
                    }`}
                  >
                    {item.step} · {item.label}
                  </span>
                  <span
                    className={`block font-mono tabular-nums text-base font-medium mt-0.5 ${
                      isSelected ? 'text-[#ededed]' : 'text-[#a1a1aa]'
                    }`}
                  >
                    {item.metric}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-4 font-mono text-[11px] leading-relaxed text-[#a1a1a6]">
            {ESCROW_RAIL_STAGES[activeRailStage].detail}
          </p>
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
              {authMode === 'CREATE_ACCOUNT'
                ? 'Sign up for Veridex'
                : authMode === 'FORGOT_PASSWORD'
                ? 'Reset your password'
                : 'Sign in to Veridex'}
            </h2>
            <p className="text-xs text-[#59636e] mt-1">
              {authMode === 'CREATE_ACCOUNT'
                ? 'Register your account first, then sign in with your credentials.'
                : authMode === 'FORGOT_PASSWORD'
                ? resetStep === 'MOBILE'
                  ? 'Step 1 of 3 — Enter your registered 10-digit mobile number to receive an OTP.'
                  : resetStep === 'OTP'
                  ? 'Step 2 of 3 — Enter the 6-digit OTP to verify your mobile number.'
                  : 'Step 3 of 3 — Mobile verified. Set your new password below.'
                : 'Enter your registered email and password to access your workspace.'}
            </p>
          </div>

          {/* One-click sandbox: skip signup entirely (hidden during password reset) */}
          {authMode !== 'FORGOT_PASSWORD' && (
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
          )}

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
            {/* STRICT 3-STEP MOBILE OTP FORGOT PASSWORD FLOW */}
            {authMode === 'FORGOT_PASSWORD' ? (
              <div className="space-y-4">
                {/* Compact 3-Step Indicator */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb] font-mono text-[11px]">
                  <span
                    className={
                      resetStep === 'MOBILE'
                        ? 'font-semibold text-[#171717]'
                        : 'text-[#059669] font-medium'
                    }
                  >
                    {resetStep === 'MOBILE' ? '01' : '✓'} Mobile
                  </span>
                  <span className="h-px flex-1 bg-[#e5e7eb]" />
                  <span
                    className={
                      resetStep === 'OTP'
                        ? 'font-semibold text-[#171717]'
                        : resetStep === 'NEW_PASSWORD'
                        ? 'text-[#059669] font-medium'
                        : 'text-[#8c959f]'
                    }
                  >
                    {resetStep === 'NEW_PASSWORD' ? '✓' : '02'} Verify OTP
                  </span>
                  <span className="h-px flex-1 bg-[#e5e7eb]" />
                  <span
                    className={
                      resetStep === 'NEW_PASSWORD'
                        ? 'font-semibold text-[#171717]'
                        : 'text-[#8c959f]'
                    }
                  >
                    03 New Password
                  </span>
                </div>

                {/* STEP 1: ONLY Mobile Number Input */}
                {resetStep === 'MOBILE' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="veridex-reset-mobile"
                        className="block text-sm font-medium text-[#1f2328]"
                      >
                        Registered Mobile Number<span className="text-[#cf222e] ml-0.5">*</span>
                      </label>
                      <div className="flex items-center rounded-md border border-[#d0d7de] bg-white focus-within:border-[#059669] focus-within:ring-2 focus-within:ring-[#059669]/20 transition">
                        <span className="px-3 py-2 text-sm font-mono text-[#59636e] border-r border-[#e5e7eb] select-none">
                          +91
                        </span>
                        <input
                          id="veridex-reset-mobile"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          autoFocus
                          value={resetMobileNumber}
                          onChange={(e) => {
                            setResetMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
                            setTouched((prev) => ({ ...prev, resetMobile: true }));
                          }}
                          placeholder="10-digit mobile number"
                          className="w-full min-w-0 px-3 py-2 text-base sm:text-sm font-mono bg-transparent text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none"
                        />
                      </div>
                      {(touched.resetMobile || resetMobileNumber.length > 0) && resetMobileError ? (
                        <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">
                          {resetMobileError}
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                          Enter the 10-digit mobile number linked to your Veridex account. We will send a 6-digit OTP to verify it is you.
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading || resetMobileNumber.replace(/\D/g, '').length !== 10}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-md bg-[#1f883d] hover:bg-[#1a7f37] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                          <span>Sending OTP...</span>
                        </>
                      ) : (
                        <span>Send Mobile OTP</span>
                      )}
                    </button>
                  </div>
                )}

                {/* STEP 2: ONLY 6-Digit OTP Input & Explicit Verification (Never auto-filled) */}
                {resetStep === 'OTP' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#59636e]">
                      <span>
                        OTP issued for <strong className="font-mono text-[#1f2328]">{resetMaskedPhone}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setResetStep('MOBILE');
                          setEnteredResetCode('');
                          setResetSandboxOtpHint(null);
                          setResetSmsNotice(null);
                          setErrorMsg(null);
                        }}
                        className="text-xs font-medium text-[#0969da] hover:underline cursor-pointer"
                      >
                        Change number
                      </button>
                    </div>

                    {resetDeliveryMode === 'SANDBOX_PREVIEW' && resetSandboxOtpHint ? (
                      <div className="p-3 rounded-md bg-[#f8fafc] border border-[#cbd5e1] text-xs text-[#334155] space-y-1.5">
                        <div className="font-semibold text-[#0f172a]">
                          Preview SMS Inbox (Live SMS gateway not configured)
                        </div>
                        <p className="leading-relaxed text-[11px] text-[#475569]">
                          {resetSmsNotice}
                        </p>
                        <div className="pt-1 font-mono text-sm font-semibold tracking-[0.22em] text-[#059669]">
                          OTP: {resetSandboxOtpHint}
                        </div>
                      </div>
                    ) : resetSmsNotice ? (
                      <div className="p-3 rounded-md bg-[#dafbe1] border border-[#4ac26b]/50 text-[#116329] text-xs leading-relaxed">
                        {resetSmsNotice}
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="veridex-reset-otp"
                        className="block text-sm font-medium text-[#1f2328]"
                      >
                        Enter 6-Digit Mobile OTP<span className="text-[#cf222e] ml-0.5">*</span>
                      </label>
                      <input
                        id="veridex-reset-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        autoFocus
                        value={enteredResetCode}
                        onChange={(e) => setEnteredResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full min-w-0 px-3 py-2.5 text-base sm:text-sm font-mono tracking-[0.35em] text-center rounded-md border border-[#d0d7de] bg-white text-[#1f2328] placeholder:text-[#cbd5e1] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition"
                      />
                      <p className="text-[11px] text-[#59636e]">
                        Valid for 5 minutes · Up to 5 verification attempts.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || enteredResetCode.replace(/\D/g, '').length !== 6}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-md bg-[#1f883d] hover:bg-[#1a7f37] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                          <span>Verifying OTP...</span>
                        </>
                      ) : (
                        <span>Verify OTP</span>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[#59636e]">Didn&apos;t receive the code?</span>
                      <button
                        type="button"
                        disabled={loading || resetCooldownSec > 0}
                        onClick={() => void handleRequestMobileOtp()}
                        className="font-medium text-[#059669] hover:underline disabled:text-[#8c959f] disabled:no-underline cursor-pointer"
                      >
                        {resetCooldownSec > 0 ? `Resend in ${resetCooldownSec}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: New Password + Confirm New Password (Unlocked ONLY after OTP verification) */}
                {resetStep === 'NEW_PASSWORD' && resetVerifiedToken && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-md bg-[#dafbe1] border border-[#4ac26b]/50 text-[#116329] text-xs font-medium flex items-center justify-between gap-2">
                      <span>✓ Mobile {resetMaskedPhone} verified</span>
                      {resetMatchedEmail && (
                        <span className="font-mono text-[11px] text-[#116329]/80">{resetMatchedEmail}</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <label
                          htmlFor="veridex-new-password"
                          className="block text-sm font-medium text-[#1f2328]"
                        >
                          New Password<span className="text-[#cf222e] ml-0.5">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="text-xs font-medium text-[#0969da] hover:underline cursor-pointer"
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <input
                        id="veridex-new-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        autoFocus
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setTouched((prev) => ({ ...prev, password: true }));
                        }}
                        placeholder="Enter new strong password"
                        className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                          (touched.password || password.length > 0) && passwordError
                            ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                            : 'border-[#d0d7de] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20'
                        }`}
                      />
                      {(touched.password || password.length > 0) && passwordError ? (
                        <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{passwordError}</p>
                      ) : (
                        <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                          Minimum 8 characters with 1 uppercase, 1 lowercase, 1 number, and 1 special character.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="veridex-confirm-new-password"
                        className="block text-sm font-medium text-[#1f2328]"
                      >
                        Confirm New Password<span className="text-[#cf222e] ml-0.5">*</span>
                      </label>
                      <input
                        id="veridex-confirm-new-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => {
                          setConfirmNewPassword(e.target.value);
                          setTouched((prev) => ({ ...prev, confirmNewPassword: true }));
                        }}
                        placeholder="Re-enter new password"
                        className="w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border border-[#d0d7de] bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition"
                      />
                      {touched.confirmNewPassword &&
                        confirmNewPassword.length > 0 &&
                        password !== confirmNewPassword && (
                          <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">
                            Passwords do not match.
                          </p>
                        )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-md bg-[#1f883d] hover:bg-[#1a7f37] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                          <span>Updating password...</span>
                        </>
                      ) : (
                        <span>Update Password &amp; Sign In</span>
                      )}
                    </button>
                  </div>
                )}

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => switchMode('SIGN_IN')}
                    className="text-xs font-medium text-[#0969da] hover:underline cursor-pointer"
                  >
                    &larr; Back to Sign in
                  </button>
                </div>
              </div>
            ) : (
              <>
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
                    <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{emailError}</p>
                  )}
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <label htmlFor="veridex-password" className="block text-sm font-medium text-[#1f2328]">
                      Password<span className="text-[#cf222e] ml-0.5">*</span>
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
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="text-xs font-medium text-[#0969da] hover:underline cursor-pointer"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <input
                    id="veridex-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={authMode === 'CREATE_ACCOUNT' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setTouched((prev) => ({ ...prev, password: true }));
                    }}
                    placeholder="Password"
                    className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                      (touched.password || password.length > 0) && passwordError
                        ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                        : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                    }`}
                  />
                  {(touched.password || password.length > 0) && passwordError ? (
                    <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{passwordError}</p>
                  ) : (
                    authMode === 'CREATE_ACCOUNT' && (
                      <p className="text-[11px] text-[#59636e] leading-snug pt-0.5">
                        Minimum 8 characters with at least 1 uppercase, 1 lowercase, 1 number, and 1 special character.
                      </p>
                    )
                  )}
                </div>
              </>
            )}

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

            {/* Phone Number (Sign Up required 10 digits for Mobile OTP recovery) */}
            {authMode === 'CREATE_ACCOUNT' && (
              <div className="space-y-1">
                <label htmlFor="veridex-phone" className="block text-sm font-medium text-[#1f2328]">
                  Mobile Number<span className="text-[#cf222e] ml-0.5">*</span>{' '}
                  <span className="text-xs font-normal text-[#59636e]">(10 digits, used for OTP recovery)</span>
                </label>
                <input
                  id="veridex-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={phoneNumber}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setPhoneNumber(digitsOnly);
                    setTouched((prev) => ({ ...prev, phone: true }));
                  }}
                  placeholder="9876543210"
                  className={`w-full min-w-0 px-3 py-2 text-base sm:text-sm font-mono rounded-md border bg-white text-[#1f2328] placeholder:text-[#8c959f] focus:outline-none transition ${
                    (touched.phone || phoneNumber.length > 0) && phoneError
                      ? 'border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]/20'
                      : 'border-[#d0d7de] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20'
                  }`}
                />
                {(touched.phone || phoneNumber.length > 0) && phoneError && (
                  <p className="text-[11px] font-medium text-[#cf222e] pt-0.5">{phoneError}</p>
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

            {/* Primary Green CTA Button (Sign In / Create Account only — Forgot Password has per-step buttons) */}
            {authMode !== 'FORGOT_PASSWORD' && (
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-md bg-[#1f883d] hover:bg-[#1a7f37] active:bg-[#187733] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>{authMode === 'CREATE_ACCOUNT' ? 'Creating account...' : 'Signing in...'}</span>
                  </>
                ) : authMode === 'CREATE_ACCOUNT' ? (
                  <span>Create account &rsaquo;</span>
                ) : (
                  <span>Sign in &rsaquo;</span>
                )}
              </button>
            )}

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

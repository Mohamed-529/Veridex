import crypto from 'node:crypto';
import type { AppDatabase } from '../repositories/Database.ts';
import type { SessionRepository, UserRepository } from '../repositories/DomainRepositories.ts';
import type { AuditService } from './AuditService.ts';
import type { SessionTokenClaims, User, UserRole } from '../../types/domain.ts';
import { AppError } from '../middleware/errorHandler.ts';

export const TOKEN_ISSUER = 'milestoneproof-ai-server';
export const TOKEN_AUDIENCE = 'milestoneproof-ai-api';
export const DEFAULT_TOKEN_TTL_SECONDS = 3600; // 1 hour

/**
 * Non-blocking asynchronous scrypt key derivation wrapper.
 * Never blocks the Node.js event loop during login authentication.
 */
export function scryptAsync(password: string, salt: Buffer, keylen = 64): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

export async function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [saltHex, derivedHex] = parts;
  const saltBuf = Buffer.from(saltHex, 'hex');
  const expectedBuf = Buffer.from(derivedHex, 'hex');
  if (saltBuf.length === 0 || expectedBuf.length === 0) {
    return false;
  }
  const actualBuf = await scryptAsync(password, saltBuf, expectedBuf.length);
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecodeToString(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export interface AuthServiceOptions {
  secret?: string;
  nodeEnv?: string;
  enableDemoImpersonation?: boolean;
  defaultTtlSeconds?: number;
}

export class AuthService {
  private readonly db: AppDatabase;
  private readonly userRepo: UserRepository;
  private readonly sessionRepo: SessionRepository;
  private readonly auditSvc: AuditService;
  private readonly secret: string;
  private readonly nodeEnv: string;
  private readonly enableDemoImpersonation: boolean;
  private readonly defaultTtlSeconds: number;

  constructor(
    db: AppDatabase,
    userRepo: UserRepository,
    sessionRepo: SessionRepository,
    auditSvc: AuditService,
    options?: AuthServiceOptions
  ) {
    this.db = db;
    this.userRepo = userRepo;
    this.sessionRepo = sessionRepo;
    this.auditSvc = auditSvc;
    this.nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? 'development';
    this.enableDemoImpersonation =
      options?.enableDemoImpersonation ??
      (process.env.ENABLE_DEMO_IMPERSONATION !== 'false');
    this.defaultTtlSeconds = options?.defaultTtlSeconds ?? DEFAULT_TOKEN_TTL_SECONDS;

    const configuredSecret =
      options && 'secret' in options ? options.secret : process.env.AUTH_TOKEN_SECRET;

    if (configuredSecret && configuredSecret.trim().length >= 32) {
      this.secret = configuredSecret;
    } else if (this.nodeEnv === 'production') {
      throw new AppError(
        500,
        'FATAL_INSECURE_AUTH_SECRET',
        'Production environment requires AUTH_TOKEN_SECRET of at least 32 characters.'
      );
    } else {
      // Ephemeral per-process random secret for local dev/test when AUTH_TOKEN_SECRET is unset.
      this.secret = crypto.randomBytes(32).toString('hex');
    }
  }

  public isDemoModeAllowed(): boolean {
    return this.nodeEnv !== 'production' && this.enableDemoImpersonation;
  }

  public signClaims(claims: SessionTokenClaims): string {
    const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'MPAI-JWT' }));
    const payloadB64 = base64UrlEncode(JSON.stringify(claims));
    const signingInput = `${headerB64}.${payloadB64}`;
    const signatureB64 = crypto
      .createHmac('sha256', this.secret)
      .update(signingInput, 'utf8')
      .digest('base64url');
    return `${signingInput}.${signatureB64}`;
  }

  private issueSessionWithinTx(
    user: User,
    action: 'AUTH_LOGIN' | 'AUTH_DEMO_SWITCH',
    ttlSeconds = this.defaultTtlSeconds,
    customNowSec?: number
  ): { token: string; user: User; expiresAt: number; jti: string } {
    const nowSec = customNowSec ?? Math.floor(Date.now() / 1000);
    const expiresAt = nowSec + ttlSeconds;
    const jti = crypto.randomUUID();

    const claims: SessionTokenClaims = {
      jti,
      sub: user.id,
      role: user.role, // Always authoritative role from SQLite database
      iss: TOKEN_ISSUER,
      aud: TOKEN_AUDIENCE,
      iat: nowSec,
      exp: expiresAt,
    };

    const token = this.signClaims(claims);

    this.db.withTransaction(() => {
      this.sessionRepo.createSession({
        jti,
        userId: user.id,
        role: user.role,
        issuedAt: nowSec,
        expiresAt,
      });

      this.auditSvc.appendWithinTx({
        actorId: user.id,
        actorRole: user.role,
        action,
        entityType: 'AUTH_SESSION',
        entityId: jti,
        previousState: null,
        newState: 'ACTIVE',
        payload: {
          jti,
          userId: user.id,
          role: user.role,
          issuedAt: nowSec,
          expiresAt,
        },
      });
    });

    return { token, user, expiresAt, jti };
  }

  /**
   * Authenticates a user via email + password using non-blocking async scrypt,
   * resolves the user's authoritative role from SQLite, and issues a signed session token.
   * Never accepts a client-supplied role.
   */
  public async login(input: {
    email?: unknown;
    password?: unknown;
    role?: unknown;
  }): Promise<{ token: string; user: User; expiresAt: number; jti: string }> {
    if (input.role !== undefined) {
      throw new AppError(
        400,
        'ROLE_SELECTION_FORBIDDEN',
        'Clients cannot request or specify a role during authentication; roles are resolved server-side.'
      );
    }

    if (typeof input.email !== 'string' || typeof input.password !== 'string') {
      throw new AppError(400, 'INVALID_LOGIN_PAYLOAD', 'Both email and password are required.');
    }

    const email = input.email.trim().toLowerCase();
    const password = input.password;
    if (!email || !password) {
      throw new AppError(400, 'INVALID_LOGIN_PAYLOAD', 'Both email and password are required.');
    }

    const userWithPwd = this.userRepo.findByEmailWithPassword(email);
    if (!userWithPwd || !userWithPwd.isActive) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const passwordValid = await verifyPasswordAsync(password, userWithPwd.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const { passwordHash: _omitted, ...safeUser } = userWithPwd;
    return this.issueSessionWithinTx(safeUser, 'AUTH_LOGIN');
  }

  /**
   * Registers a new Client or Developer and issues an authenticated session token.
   */
  public async register(input: {
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    password?: unknown;
    role?: unknown;
  }): Promise<{ token: string; user: User; expiresAt: number; jti: string }> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const roleInput = typeof input.role === 'string' ? input.role.trim().toUpperCase() : 'CLIENT';
    const rawPhone = typeof input.phone === 'string' ? input.phone.replace(/\D/g, '') : '';
    const normalizedPhone =
      rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;

    if (!name || name.length < 2) {
      throw new AppError(400, 'INVALID_NAME', 'Name must be at least 2 characters.');
    }
    if (!email || !email.includes('@') || !email.includes('.')) {
      throw new AppError(400, 'INVALID_EMAIL', 'A valid email address is required.');
    }
    if (normalizedPhone.length > 0 && !/^\d{10}$/.test(normalizedPhone)) {
      throw new AppError(400, 'INVALID_PHONE', 'Mobile number must be exactly 10 numeric digits.');
    }
    const isStrongPassword =
      password.length >= 15 ||
      (password.length >= 8 && /[a-z]/.test(password) && /\d/.test(password));
    if (!isStrongPassword) {
      throw new AppError(
        400,
        'WEAK_PASSWORD',
        'Password must be at least 15 characters OR at least 8 characters including a number and a lowercase letter.'
      );
    }
    if (roleInput !== 'CLIENT' && roleInput !== 'DEVELOPER') {
      throw new AppError(400, 'INVALID_ROLE', 'Registration role must be CLIENT or DEVELOPER.');
    }

    const existing = this.userRepo.findByEmailWithPassword(email);
    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email address already exists.');
    }

    const passwordHash = await hashPasswordAsync(password);
    const userId = `${roleInput.toLowerCase()}_${Date.now().toString(36)}`;
    const createdAt = new Date().toISOString();

    const createdUser = this.userRepo.create({
      id: userId,
      name,
      email,
      phone: normalizedPhone || null,
      passwordHash,
      role: roleInput as 'CLIENT' | 'DEVELOPER',
      isActive: true,
      isDemoAccount: false,
      createdAt,
    });

    return this.issueSessionWithinTx(createdUser, 'AUTH_LOGIN');
  }

  /**
   * Issues a demo persona session token ONLY when NODE_ENV !== 'production'
   * AND ENABLE_DEMO_IMPERSONATION === 'true'.
   * Rejects any client-supplied role and verifies is_demo_account === 1 in SQLite.
   */
  public demoSwitch(input: {
    userId?: unknown;
    role?: unknown;
  }): { token: string; user: User; expiresAt: number; jti: string } {
    if (!this.isDemoModeAllowed()) {
      throw new AppError(
        403,
        'DEMO_MODE_DISABLED',
        'Demo persona switching is disabled in production or when ENABLE_DEMO_IMPERSONATION is not enabled.'
      );
    }

    if (input.role !== undefined) {
      throw new AppError(
        400,
        'ROLE_SELECTION_FORBIDDEN',
        'Demo persona switch cannot specify a custom role; role is resolved from the database.'
      );
    }

    if (typeof input.userId !== 'string' || !input.userId.trim()) {
      throw new AppError(400, 'INVALID_DEMO_SWITCH_PAYLOAD', 'A valid demo userId is required.');
    }

    const user = this.userRepo.findById(input.userId.trim());
    if (!user || !user.isActive || !user.isDemoAccount) {
      throw new AppError(404, 'DEMO_USER_NOT_FOUND', 'Requested demo persona does not exist.');
    }

    return this.issueSessionWithinTx(user, 'AUTH_DEMO_SWITCH');
  }

  /**
   * Verifies a Bearer token's HMAC-SHA256 signature, issuer, audience, expiration,
   * active session jti in SQLite (not revoked), and returns the live User record from SQLite.
   */
  public verifyTokenAndResolveActor(
    token: string,
    nowSec = Math.floor(Date.now() / 1000)
  ): { user: User; claims: SessionTokenClaims } {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AppError(401, 'MALFORMED_AUTH_TOKEN', 'Authentication token format is invalid.');
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSigBuf = crypto
      .createHmac('sha256', this.secret)
      .update(signingInput, 'utf8')
      .digest();

    let providedSigBuf: Buffer;
    try {
      providedSigBuf = Buffer.from(signatureB64, 'base64url');
    } catch {
      throw new AppError(401, 'INVALID_TOKEN_SIGNATURE', 'Token signature encoding is invalid.');
    }

    if (
      providedSigBuf.length !== expectedSigBuf.length ||
      !crypto.timingSafeEqual(providedSigBuf, expectedSigBuf)
    ) {
      throw new AppError(
        401,
        'INVALID_TOKEN_SIGNATURE',
        'Token signature verification failed (tampered token or invalidated server secret).'
      );
    }

    let header: { alg?: string; typ?: string };
    let claims: SessionTokenClaims;
    try {
      header = JSON.parse(base64UrlDecodeToString(headerB64));
      claims = JSON.parse(base64UrlDecodeToString(payloadB64));
    } catch {
      throw new AppError(401, 'MALFORMED_AUTH_TOKEN', 'Token header or payload is not valid JSON.');
    }

    if (header.alg !== 'HS256' || header.typ !== 'MPAI-JWT') {
      throw new AppError(401, 'INVALID_TOKEN_HEADER', 'Unsupported token algorithm or type.');
    }

    if (claims.iss !== TOKEN_ISSUER || claims.aud !== TOKEN_AUDIENCE) {
      throw new AppError(
        401,
        'INVALID_TOKEN_CLAIMS',
        'Token issuer (iss) or audience (aud) validation failed.'
      );
    }

    if (typeof claims.exp !== 'number' || typeof claims.iat !== 'number' || !claims.jti || !claims.sub) {
      throw new AppError(401, 'INVALID_TOKEN_CLAIMS', 'Token is missing mandatory claims.');
    }

    if (nowSec >= claims.exp) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired.');
    }

    const session = this.sessionRepo.findByJti(claims.jti);
    if (!session) {
      throw new AppError(401, 'SESSION_NOT_FOUND', 'Token session is not registered on the server.');
    }

    if (session.revokedAt !== null) {
      throw new AppError(401, 'TOKEN_REVOKED', 'Authentication token has been revoked.');
    }

    const liveUser = this.userRepo.findById(claims.sub);
    if (!liveUser || !liveUser.isActive) {
      throw new AppError(401, 'ACTOR_INACTIVE_OR_MISSING', 'Authenticated user is no longer active.');
    }

    // Enforce live database role as single source of truth
    const resolvedRole: UserRole = liveUser.role;
    return {
      user: { ...liveUser, role: resolvedRole },
      claims: { ...claims, role: resolvedRole },
    };
  }

  public logout(jti: string, actor: User): void {
    const nowIso = new Date().toISOString();
    this.db.withTransaction(() => {
      const revoked = this.sessionRepo.revokeByJti(jti, 'USER_LOGOUT', nowIso);
      if (revoked) {
        this.auditSvc.appendWithinTx({
          actorId: actor.id,
          actorRole: actor.role,
          action: 'AUTH_LOGOUT',
          entityType: 'AUTH_SESSION',
          entityId: jti,
          previousState: 'ACTIVE',
          newState: 'REVOKED',
          payload: { jti, userId: actor.id, reason: 'USER_LOGOUT' },
          timestamp: nowIso,
        });
      }
    });
  }

  private normalizeTenDigitPhone(raw: unknown): string {
    if (typeof raw !== 'string') {
      throw new AppError(400, 'INVALID_PHONE', 'Please enter a valid 10-digit mobile number.');
    }
    const digits = raw.replace(/\D/g, '');
    const clean = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (!/^\d{10}$/.test(clean) || /^(\d)\1{9}$/.test(clean)) {
      throw new AppError(400, 'INVALID_PHONE', 'Please enter a valid 10-digit mobile number.');
    }
    return clean;
  }

  private hashOtp(challengeId: string, phone: string, otp: string): string {
    return crypto
      .createHmac('sha256', this.secret)
      .update(`pwd-reset-otp:${challengeId}:${phone}:${otp}`, 'utf8')
      .digest('hex');
  }

  private hashResetToken(resetToken: string): string {
    return crypto.createHash('sha256').update(resetToken, 'utf8').digest('hex');
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return email;
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}${'*'.repeat(Math.max(2, local.length - prefix.length))}@${domain}`;
  }

  private async dispatchSmsOtp(
    cleanPhone: string,
    otpCode: string
  ): Promise<{ deliveryMode: 'SMS_SENT' | 'SANDBOX_PREVIEW'; provider: string }> {
    const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();

    if (twilioSid && twilioToken && twilioFrom) {
      const form = new URLSearchParams({
        To: `+91${cleanPhone}`,
        From: twilioFrom,
        Body: `Veridex verification code: ${otpCode}. Valid for 5 minutes. Do not share this OTP.`,
      });
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`, 'utf8').toString('base64');
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      if (!res.ok) {
        throw new AppError(
          502,
          'SMS_DELIVERY_FAILED',
          'Unable to deliver SMS OTP through the configured Twilio gateway. Please try again.'
        );
      }
      return { deliveryMode: 'SMS_SENT', provider: 'twilio' };
    }

    const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
    if (fast2SmsKey) {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: otpCode,
          numbers: cleanPhone,
        }),
      });
      if (!res.ok) {
        throw new AppError(
          502,
          'SMS_DELIVERY_FAILED',
          'Unable to deliver SMS OTP through the configured Fast2SMS gateway. Please try again.'
        );
      }
      return { deliveryMode: 'SMS_SENT', provider: 'fast2sms' };
    }

    return { deliveryMode: 'SANDBOX_PREVIEW', provider: 'sandbox_preview' };
  }

  /**
   * Step 1 of Forgot Password:
   * Accepts ONLY the registered 10-digit mobile number, issues a hashed 6-digit OTP
   * with 5-minute TTL and max 5 verification attempts. Never unlocks password change yet.
   */
  public async requestPasswordResetOtp(
    input: { phone?: unknown },
    nowSec = Math.floor(Date.now() / 1000)
  ): Promise<{
    challengeId: string;
    maskedPhone: string;
    expiresInSec: number;
    deliveryMode: 'SMS_SENT' | 'SANDBOX_PREVIEW';
    smsNotice: string;
    sandboxOtp?: string;
  }> {
    const cleanPhone = this.normalizeTenDigitPhone(input.phone);

    const recentCountRow = this.db.raw
      .prepare(
        `SELECT COUNT(*) AS cnt FROM password_reset_challenges
         WHERE phone = ? AND expires_at > ?`
      )
      .get(cleanPhone, nowSec) as { cnt: number } | undefined;

    if (Number(recentCountRow?.cnt ?? 0) >= 5) {
      throw new AppError(
        429,
        'OTP_RATE_LIMITED',
        'Too many OTP requests for this mobile number. Please wait a few minutes before retrying.'
      );
    }

    const matchedUser = this.userRepo.findByPhone(cleanPhone);
    if (!matchedUser) {
      throw new AppError(
        404,
        'ACCOUNT_NOT_FOUND_FOR_MOBILE',
        `No registered account is linked to +91 ${cleanPhone}. Check your mobile number or create a new account.`
      );
    }

    const challengeId = `otp_${crypto.randomUUID().replace(/-/g, '')}`;
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = this.hashOtp(challengeId, cleanPhone, otpCode);
    const expiresInSec = 300;
    const expiresAt = nowSec + expiresInSec;
    const nowIso = new Date(nowSec * 1000).toISOString();

    const smsResult = await this.dispatchSmsOtp(cleanPhone, otpCode);

    this.db.withTransaction(() => {
      // Invalidate any previous unverified/unused challenges for this phone
      this.db.raw
        .prepare(
          `UPDATE password_reset_challenges
           SET consumed_at = ?
           WHERE phone = ? AND consumed_at IS NULL`
        )
        .run(nowSec, cleanPhone);

      this.db.raw
        .prepare(
          `INSERT INTO password_reset_challenges (
            id, user_id, phone, otp_hash, expires_at, attempts, max_attempts, created_at
          ) VALUES (?, ?, ?, ?, ?, 0, 5, ?)`
        )
        .run(challengeId, matchedUser.id, cleanPhone, otpHash, expiresAt, nowIso);

      this.auditSvc.appendWithinTx({
        actorId: matchedUser.id,
        actorRole: matchedUser.role,
        action: 'PASSWORD_RESET_OTP_REQUESTED',
        entityType: 'AUTH_SESSION',
        entityId: challengeId,
        previousState: null,
        newState: 'OTP_SENT',
        payload: {
          challengeId,
          maskedPhone: `+91 ••••••${cleanPhone.slice(-4)}`,
          deliveryMode: smsResult.deliveryMode,
          provider: smsResult.provider,
          expiresAt,
        },
        timestamp: nowIso,
      });
    });

    const maskedPhone = `+91 ••••••${cleanPhone.slice(-4)}`;
    const allowSandboxPreview =
      smsResult.deliveryMode === 'SANDBOX_PREVIEW' &&
      process.env.ALLOW_SANDBOX_OTP_PREVIEW !== 'false';

    return {
      challengeId,
      maskedPhone,
      expiresInSec,
      deliveryMode: smsResult.deliveryMode,
      smsNotice:
        smsResult.deliveryMode === 'SMS_SENT'
          ? `A 6-digit verification OTP has been sent via SMS to ${maskedPhone}.`
          : `SMS gateway credentials (Twilio / Fast2SMS) are not configured on this server. Use the preview SMS code shown below and type it manually to verify.`,
      ...(allowSandboxPreview ? { sandboxOtp: otpCode } : {}),
    };
  }

  /**
   * Step 2 of Forgot Password:
   * Verifies the 6-digit OTP typed by the user using timing-safe comparison.
   * Only on exact match does it issue a single-use short-lived resetToken unlocking Step 3.
   */
  public verifyPasswordResetOtp(
    input: { challengeId?: unknown; phone?: unknown; otp?: unknown },
    nowSec = Math.floor(Date.now() / 1000)
  ): {
    verified: true;
    resetToken: string;
    maskedEmail: string;
    expiresInSec: number;
  } {
    const challengeId = typeof input.challengeId === 'string' ? input.challengeId.trim() : '';
    const cleanPhone = this.normalizeTenDigitPhone(input.phone);
    const otp = typeof input.otp === 'string' ? input.otp.replace(/\D/g, '') : '';

    if (!challengeId) {
      throw new AppError(400, 'INVALID_OTP_CHALLENGE', 'Please request a mobile OTP first.');
    }
    if (!/^\d{6}$/.test(otp)) {
      throw new AppError(400, 'INVALID_OTP_FORMAT', 'Please enter the exact 6-digit OTP.');
    }

    const row = this.db.raw
      .prepare(
        `SELECT id, user_id, phone, otp_hash, expires_at, attempts, max_attempts, consumed_at
         FROM password_reset_challenges
         WHERE id = ? AND phone = ? AND consumed_at IS NULL`
      )
      .get(challengeId, cleanPhone) as
      | {
          id: string;
          user_id: string;
          phone: string;
          otp_hash: string;
          expires_at: number;
          attempts: number;
          max_attempts: number;
          consumed_at: number | null;
        }
      | undefined;

    if (!row) {
      throw new AppError(
        400,
        'OTP_CHALLENGE_NOT_FOUND',
        'OTP session not found or already used. Please request a new OTP.'
      );
    }

    if (nowSec > Number(row.expires_at)) {
      throw new AppError(400, 'OTP_EXPIRED', 'This OTP has expired. Please request a new OTP.');
    }

    const attempts = Number(row.attempts);
    const maxAttempts = Number(row.max_attempts);
    if (attempts >= maxAttempts) {
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS_EXCEEDED',
        'Maximum OTP attempts reached. Please request a new OTP.'
      );
    }

    const providedHashBuf = Buffer.from(this.hashOtp(challengeId, cleanPhone, otp), 'hex');
    const storedHashBuf = Buffer.from(String(row.otp_hash), 'hex');
    const isMatch =
      providedHashBuf.length === storedHashBuf.length &&
      crypto.timingSafeEqual(providedHashBuf, storedHashBuf);

    if (!isMatch) {
      const nextAttempts = attempts + 1;
      this.db.raw
        .prepare('UPDATE password_reset_challenges SET attempts = ? WHERE id = ?')
        .run(nextAttempts, challengeId);
      const remaining = Math.max(0, maxAttempts - nextAttempts);
      throw new AppError(
        400,
        'INVALID_OTP',
        remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Incorrect OTP. Maximum attempts reached—please request a new OTP.'
      );
    }

    const user = this.userRepo.findById(String(row.user_id));
    if (!user || !user.isActive) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Associated account is no longer active.');
    }

    const resetToken = crypto.randomBytes(32).toString('base64url');
    const resetTokenHash = this.hashResetToken(resetToken);
    const resetTtlSec = 300;
    const resetTokenExpiresAt = nowSec + resetTtlSec;
    const nowIso = new Date(nowSec * 1000).toISOString();

    this.db.withTransaction(() => {
      this.db.raw
        .prepare(
          `UPDATE password_reset_challenges
           SET verified_at = ?, reset_token_hash = ?, reset_token_expires_at = ?
           WHERE id = ?`
        )
        .run(nowSec, resetTokenHash, resetTokenExpiresAt, challengeId);

      this.auditSvc.appendWithinTx({
        actorId: user.id,
        actorRole: user.role,
        action: 'PASSWORD_RESET_OTP_VERIFIED',
        entityType: 'AUTH_SESSION',
        entityId: challengeId,
        previousState: 'OTP_SENT',
        newState: 'OTP_VERIFIED',
        payload: { challengeId, verifiedAt: nowSec, resetTokenExpiresAt },
        timestamp: nowIso,
      });
    });

    return {
      verified: true,
      resetToken,
      maskedEmail: this.maskEmail(user.email),
      expiresInSec: resetTtlSec,
    };
  }

  /**
   * Step 3 of Forgot Password:
   * Only succeeds with a verified, unexpired, single-use resetToken issued after OTP verification.
   * Updates the scrypt password hash, consumes the token, and revokes existing active sessions.
   */
  public async confirmPasswordReset(
    input: { resetToken?: unknown; newPassword?: unknown },
    nowSec = Math.floor(Date.now() / 1000)
  ): Promise<{ ok: true; email: string }> {
    const resetToken = typeof input.resetToken === 'string' ? input.resetToken.trim() : '';
    const newPassword = typeof input.newPassword === 'string' ? input.newPassword : '';

    if (!resetToken) {
      throw new AppError(
        400,
        'OTP_VERIFICATION_REQUIRED',
        'Please verify your mobile OTP before setting a new password.'
      );
    }

    const isStrongPassword =
      newPassword.length >= 15 ||
      (newPassword.length >= 8 &&
        /[A-Z]/.test(newPassword) &&
        /[a-z]/.test(newPassword) &&
        /\d/.test(newPassword) &&
        /[^A-Za-z0-9]/.test(newPassword));

    if (!isStrongPassword) {
      throw new AppError(
        400,
        'WEAK_PASSWORD',
        'New password must be at least 8 characters with uppercase, lowercase, a number, and a special character.'
      );
    }

    const tokenHash = this.hashResetToken(resetToken);
    const challenge = this.db.raw
      .prepare(
        `SELECT id, user_id, verified_at, reset_token_expires_at, consumed_at
         FROM password_reset_challenges
         WHERE reset_token_hash = ?`
      )
      .get(tokenHash) as
      | {
          id: string;
          user_id: string;
          verified_at: number | null;
          reset_token_expires_at: number | null;
          consumed_at: number | null;
        }
      | undefined;

    if (
      !challenge ||
      challenge.verified_at === null ||
      challenge.consumed_at !== null ||
      challenge.reset_token_expires_at === null ||
      nowSec > Number(challenge.reset_token_expires_at)
    ) {
      throw new AppError(
        400,
        'INVALID_OR_EXPIRED_RESET_TOKEN',
        'OTP verification session has expired or was already used. Please verify a new OTP.'
      );
    }

    const user = this.userRepo.findById(String(challenge.user_id));
    if (!user || !user.isActive) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Account is no longer active.');
    }

    const newPasswordHash = await hashPasswordAsync(newPassword);
    const nowIso = new Date(nowSec * 1000).toISOString();

    this.db.withTransaction(() => {
      const consumed = this.db.raw
        .prepare(
          `UPDATE password_reset_challenges
           SET consumed_at = ?
           WHERE id = ? AND consumed_at IS NULL`
        )
        .run(nowSec, challenge.id);

      if (Number(consumed.changes) !== 1) {
        throw new AppError(
          400,
          'INVALID_OR_EXPIRED_RESET_TOKEN',
          'This reset verification was already used. Please request a new OTP.'
        );
      }

      this.userRepo.updatePasswordHash(user.id, newPasswordHash);
      this.sessionRepo.revokeAllForUser(user.id, 'PASSWORD_RESET', nowIso);

      this.auditSvc.appendWithinTx({
        actorId: user.id,
        actorRole: user.role,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'AUTH_SESSION',
        entityId: challenge.id,
        previousState: 'OTP_VERIFIED',
        newState: 'CONSUMED',
        payload: { challengeId: challenge.id, userId: user.id, sessionsRevoked: true },
        timestamp: nowIso,
      });
    });

    return { ok: true, email: user.email };
  }
}

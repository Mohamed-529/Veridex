import crypto from 'node:crypto';
import type {
  CurrencyCode,
  PayPalTransactionRecord,
  PayPalTransactionStatus,
  PaymentStatus,
  User,
} from '../../types/domain.ts';
import type { AppDatabase } from '../repositories/Database.ts';
import type {
  ContractRepository,
  EvaluationRepository,
  HumanApprovalRepository,
  MilestoneRepository,
  PaymentTransactionRepository,
  RazorpayWebhookEventRepository,
} from '../repositories/DomainRepositories.ts';
import type { SettlementPolicyService } from './SettlementPolicyService.ts';
import type { AuditService } from './AuditService.ts';
import { AppError } from '../middleware/errorHandler.ts';

const RAZORPAY_NON_ESCROW_DISCLOSURE =
  'Razorpay Test Mode manual-capture authorization (payment_capture: 0) places a temporary gateway authorization hold and is NOT custodial escrow or automated bank payout.';

export interface RazorpayServiceOptions {
  keyId?: string;
  keySecret?: string;
  webhookSecret?: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  requestTimeoutMs?: number;
}

export interface RazorpayCheckoutPayload {
  keyId: string;
  orderId: string;
  amount: number;
  currency: CurrencyCode;
  name: string;
  description: string;
  notes: Record<string, string>;
}

export interface RazorpayOrderResult {
  transaction: PayPalTransactionRecord;
  checkout: RazorpayCheckoutPayload;
}

export interface VerifyRazorpayPaymentInput {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayReconcileResult {
  milestoneId: string;
  contractId: string;
  transaction: PayPalTransactionRecord;
  providerStatus: string;
  inSync: boolean;
  reconciledAt: string;
}

export interface RazorpayWebhookResult {
  eventId: string;
  eventType: string;
  verified: boolean;
  duplicate: boolean;
  status: 'PROCESSED' | 'DUPLICATE_IGNORED' | 'IGNORED_UNMATCHED';
  transactionId: string | null;
}

function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  const normExpected = expectedHex.trim().toLowerCase();
  const normActual = actualHex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(normExpected) || !/^[0-9a-f]+$/.test(normActual)) {
    return false;
  }
  const a = Buffer.from(normExpected, 'hex');
  const b = Buffer.from(normActual, 'hex');
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Genuine Razorpay Test Mode Payment Service (`RazorpayService`).
 *
 * Financial Safety Rules:
 * 1. Never exposes RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET to clients.
 * 2. Never trusts client-supplied payment amounts or statuses — computes integer
 *    subunits strictly from SQLite milestone/approval/policy records and verifies
 *    with Razorpay REST API (`GET /v1/payments/{id}`).
 * 3. Uses `payment_capture: 0` (manual capture) so funds are NEVER captured before
 *    explicit human review approval (`HUMAN_APPROVAL` = `APPROVE`).
 * 4. Enforces constant-time HMAC-SHA256 verification on both Checkout callbacks
 *    and inbound `POST /api/v1/webhooks/razorpay` events with persistent deduplication.
 * 5. Never fabricates fake orders, signatures, or captures when credentials are missing.
 */
export class RazorpayService {
  private readonly db: AppDatabase;
  private readonly contractRepo: ContractRepository;
  private readonly milestoneRepo: MilestoneRepository;
  private readonly evaluationRepo: EvaluationRepository;
  private readonly approvalRepo: HumanApprovalRepository;
  private readonly paymentRepo: PaymentTransactionRepository;
  private readonly webhookRepo: RazorpayWebhookEventRepository;
  private readonly settlementPolicyService: SettlementPolicyService;
  private readonly auditService: AuditService;
  private readonly options?: RazorpayServiceOptions;

  constructor(
    db: AppDatabase,
    contractRepo: ContractRepository,
    milestoneRepo: MilestoneRepository,
    evaluationRepo: EvaluationRepository,
    approvalRepo: HumanApprovalRepository,
    paymentRepo: PaymentTransactionRepository,
    webhookRepo: RazorpayWebhookEventRepository,
    settlementPolicyService: SettlementPolicyService,
    auditService: AuditService,
    options?: RazorpayServiceOptions
  ) {
    this.db = db;
    this.contractRepo = contractRepo;
    this.milestoneRepo = milestoneRepo;
    this.evaluationRepo = evaluationRepo;
    this.approvalRepo = approvalRepo;
    this.paymentRepo = paymentRepo;
    this.webhookRepo = webhookRepo;
    this.settlementPolicyService = settlementPolicyService;
    this.auditService = auditService;
    this.options = options;
  }

  private getKeyId(): string | undefined {
    const raw = this.options?.keyId ?? process.env.RAZORPAY_KEY_ID;
    if (!raw || !raw.trim() || raw.includes('YOUR_RAZORPAY')) {
      return undefined;
    }
    return raw.trim();
  }

  private getKeySecret(): string | undefined {
    const raw = this.options?.keySecret ?? process.env.RAZORPAY_KEY_SECRET;
    if (!raw || !raw.trim() || raw.includes('YOUR_RAZORPAY')) {
      return undefined;
    }
    return raw.trim();
  }

  private getWebhookSecret(): string | undefined {
    const raw = this.options?.webhookSecret ?? process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!raw || !raw.trim() || raw.includes('YOUR_RAZORPAY')) {
      return undefined;
    }
    return raw.trim();
  }

  private getApiBaseUrl(): string {
    return (this.options?.apiBaseUrl ?? 'https://api.razorpay.com/v1').replace(/\/$/, '');
  }

  private getFetch(): typeof fetch {
    return this.options?.fetchImpl ?? fetch;
  }

  private getTimeoutMs(): number {
    return this.options?.requestTimeoutMs ?? 12_000;
  }

  public isConfigured(): boolean {
    return Boolean(this.getKeyId() && this.getKeySecret());
  }

  public isWebhookSecretConfigured(): boolean {
    return Boolean(this.getWebhookSecret());
  }

  private requireCredentials(): { keyId: string; keySecret: string } {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    if (!keyId || !keySecret) {
      throw new AppError(
        503,
        'RAZORPAY_NOT_CONFIGURED',
        'Razorpay Test Mode credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.'
      );
    }
    return { keyId, keySecret };
  }

  private async callRazorpayApi<T = Record<string, unknown>>(
    method: 'GET' | 'POST',
    apiPath: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const { keyId, keySecret } = this.requireCredentials();
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.getTimeoutMs());

    try {
      const res = await this.getFetch()(`${this.getApiBaseUrl()}${apiPath}`, {
        method,
        headers: {
          Authorization: authHeader,
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      if (text) {
        try {
          parsed = JSON.parse(text) as Record<string, unknown>;
        } catch {
          parsed = { rawText: text.slice(0, 500) };
        }
      }

      if (!res.ok) {
        const errObj =
          parsed.error && typeof parsed.error === 'object'
            ? (parsed.error as Record<string, unknown>)
            : null;
        const description =
          (errObj && typeof errObj.description === 'string' && errObj.description) ||
          `Razorpay API returned HTTP ${res.status}.`;
        const status = res.status >= 400 && res.status < 500 ? 422 : 502;
        throw new AppError(status, 'RAZORPAY_API_ERROR', description, {
          httpStatus: res.status,
          razorpayErrorCode: errObj?.code ?? null,
        });
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      throw new AppError(
        502,
        'RAZORPAY_GATEWAY_UNAVAILABLE',
        `Unable to reach Razorpay API (${apiPath}): ${msg}`
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Step 1: Client creates a genuine Razorpay Test Mode Order (`payment_capture: 0`)
   * using the exact server-side milestone budget from SQLite.
   */
  public async createOrder(
    actor: User,
    milestoneId: string,
    idempotencyKey?: string
  ): Promise<RazorpayOrderResult> {
    if (actor.role !== 'CLIENT') {
      throw new AppError(
        403,
        'FORBIDDEN_ROLE',
        'Only the Contract Client may create a Razorpay milestone payment order.'
      );
    }

    const milestone = this.milestoneRepo.findById(milestoneId);
    if (!milestone) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', `Milestone '${milestoneId}' was not found.`);
    }

    const contract = this.contractRepo.findById(milestone.contractId);
    if (!contract) {
      throw new AppError(404, 'CONTRACT_NOT_FOUND', `Contract '${milestone.contractId}' was not found.`);
    }

    if (contract.clientId !== actor.id) {
      throw new AppError(
        403,
        'FORBIDDEN_NOT_CONTRACT_CLIENT',
        'Only the Client who owns this contract may initiate payment orders.'
      );
    }

    if (contract.status === 'DRAFT' || contract.status === 'CANCELLED') {
      throw new AppError(
        409,
        'CONTRACT_NOT_ACTIVE',
        `Cannot create payment order while contract '${contract.id}' is in '${contract.status}' status.`
      );
    }

    if (milestone.status === 'SETTLED' || milestone.paymentStatus === 'CAPTURED') {
      throw new AppError(
        409,
        'MILESTONE_ALREADY_SETTLED',
        `Milestone '${milestoneId}' has already been captured and settled.`
      );
    }

    const { keyId } = this.requireCredentials();
    const resolvedKey =
      idempotencyKey?.trim() || `rzp_order_${milestoneId}_${crypto.randomUUID().slice(0, 12)}`;

    const existingByKey = this.paymentRepo.findByIdempotencyKey(resolvedKey);
    if (existingByKey && existingByKey.provider === 'RAZORPAY' && existingByKey.providerOrderId) {
      return {
        transaction: existingByKey,
        checkout: {
          keyId,
          orderId: existingByKey.providerOrderId,
          amount: existingByKey.authorizedAmountCents,
          currency: existingByKey.currency,
          name: 'Veridex — Milestone Verification',
          description: `${contract.title} — ${milestone.title}`,
          notes: {
            contractId: contract.id,
            milestoneId: milestone.id,
          },
        },
      };
    }

    const amountSubunits = milestone.agreedAmountCents;
    if (!Number.isInteger(amountSubunits) || amountSubunits <= 0) {
      throw new AppError(
        400,
        'INVALID_MONETARY_AMOUNT',
        'Milestone agreedAmountCents must be a positive integer.'
      );
    }

    const receipt = `vdx_${milestone.id.slice(-14)}_${Date.now().toString(36)}`.slice(0, 40);
    const orderResp = await this.callRazorpayApi<Record<string, unknown>>('POST', '/orders', {
      amount: amountSubunits,
      currency: contract.currency,
      receipt,
      payment_capture: 0,
      notes: {
        contractId: contract.id,
        milestoneId: milestone.id,
        platform: 'Veridex',
      },
    });

    const providerOrderId = typeof orderResp.id === 'string' ? orderResp.id : null;
    if (!providerOrderId) {
      throw new AppError(
        502,
        'INVALID_RAZORPAY_RESPONSE',
        'Razorpay order creation response did not include an order id.'
      );
    }

    const nowIso = new Date().toISOString();
    const txRecord: PayPalTransactionRecord = {
      id: `tx_rzp_${crypto.randomUUID().slice(0, 12)}`,
      milestoneId: milestone.id,
      approvalId: null,
      provider: 'RAZORPAY',
      providerOrderId,
      providerPaymentId: null,
      providerCaptureId: null,
      providerStatus: typeof orderResp.status === 'string' ? orderResp.status : 'created',
      signatureVerified: false,
      verifiedWithProviderAt: null,
      paypalOrderId: null,
      paypalAuthorizationId: null,
      paypalCaptureId: null,
      idempotencyKey: resolvedKey,
      authorizedAmountCents: amountSubunits,
      capturedAmountCents: 0,
      currency: contract.currency,
      status: 'ORDER_CREATED',
      executionMode: 'RAZORPAY_TEST_MODE',
      nonEscrowDisclosure: RAZORPAY_NON_ESCROW_DISCLOSURE,
      authExpiresAt: null,
      rawPaypalResponse: {
        provider: 'RAZORPAY',
        executionMode: 'RAZORPAY_TEST_MODE',
        order: orderResp,
      },
      updatedAt: nowIso,
    };

    this.db.withTransaction(() => {
      this.paymentRepo.insert(txRecord);
      this.milestoneRepo.updatePaymentStatus(
        milestone.id,
        'ORDER_CREATED',
        null,
        nowIso
      );
      this.auditService.appendWithinTx({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'RAZORPAY_ORDER_CREATED',
        entityType: 'PAYMENT',
        entityId: txRecord.id,
        contractId: contract.id,
        milestoneId: milestone.id,
        previousState: milestone.paymentStatus,
        newState: 'ORDER_CREATED',
        payload: {
          provider: 'RAZORPAY',
          providerOrderId,
          amountSubunits,
          currency: contract.currency,
          paymentCaptureMode: 0,
          idempotencyKey: resolvedKey,
        },
        timestamp: nowIso,
      });
    });

    return {
      transaction: txRecord,
      checkout: {
        keyId,
        orderId: providerOrderId,
        amount: amountSubunits,
        currency: contract.currency,
        name: 'Veridex — Milestone Verification',
        description: `${contract.title} — ${milestone.title}`,
        notes: {
          contractId: contract.id,
          milestoneId: milestone.id,
        },
      },
    };
  }

  /**
   * Step 2: Verifies Checkout.js callback cryptographically (constant-time HMAC-SHA256)
   * AND independently fetches payment state from Razorpay (`GET /v1/payments/{id}`).
   */
  public async verifyPayment(
    actor: User,
    milestoneId: string,
    input: VerifyRazorpayPaymentInput
  ): Promise<PayPalTransactionRecord> {
    if (actor.role !== 'CLIENT') {
      throw new AppError(
        403,
        'FORBIDDEN_ROLE',
        'Only the Contract Client may verify a Razorpay Checkout payment.'
      );
    }

    const milestone = this.milestoneRepo.findById(milestoneId);
    if (!milestone) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', `Milestone '${milestoneId}' was not found.`);
    }

    const contract = this.contractRepo.findById(milestone.contractId);
    if (!contract) {
      throw new AppError(404, 'CONTRACT_NOT_FOUND', `Contract '${milestone.contractId}' was not found.`);
    }

    if (contract.clientId !== actor.id) {
      throw new AppError(
        403,
        'FORBIDDEN_NOT_CONTRACT_CLIENT',
        'Only the Client who owns this contract may verify payments for it.'
      );
    }

    const orderId = typeof input?.razorpay_order_id === 'string' ? input.razorpay_order_id.trim() : '';
    const paymentId =
      typeof input?.razorpay_payment_id === 'string' ? input.razorpay_payment_id.trim() : '';
    const signature =
      typeof input?.razorpay_signature === 'string' ? input.razorpay_signature.trim() : '';

    if (!orderId || !paymentId || !signature) {
      throw new AppError(
        400,
        'INVALID_RAZORPAY_VERIFY_PAYLOAD',
        'razorpay_order_id, razorpay_payment_id, and razorpay_signature are all required.'
      );
    }

    const existingTx = this.paymentRepo.findByProviderOrderId(orderId);
    if (!existingTx || existingTx.provider !== 'RAZORPAY' || existingTx.milestoneId !== milestone.id) {
      throw new AppError(
        404,
        'RAZORPAY_ORDER_NOT_FOUND',
        `No Razorpay order '${orderId}' belongs to milestone '${milestone.id}'.`
      );
    }

    const { keySecret } = this.requireCredentials();
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!timingSafeHexEquals(expectedSignature, signature)) {
      throw new AppError(
        401,
        'INVALID_RAZORPAY_SIGNATURE',
        'Razorpay payment signature verification failed (HMAC-SHA256 mismatch).'
      );
    }

    // Independently fetch payment from Razorpay API — never trust frontend status claims
    const paymentResp = await this.callRazorpayApi<Record<string, unknown>>(
      'GET',
      `/payments/${encodeURIComponent(paymentId)}`
    );

    const providerOrderId = typeof paymentResp.order_id === 'string' ? paymentResp.order_id : '';
    const providerAmount = Number(paymentResp.amount ?? -1);
    const providerCurrency =
      typeof paymentResp.currency === 'string' ? paymentResp.currency.toUpperCase() : '';
    const providerStatus =
      typeof paymentResp.status === 'string' ? paymentResp.status.toLowerCase() : 'unknown';

    if (providerOrderId !== orderId) {
      throw new AppError(
        422,
        'RAZORPAY_ORDER_MISMATCH',
        `Razorpay payment '${paymentId}' belongs to order '${providerOrderId}', not '${orderId}'.`
      );
    }

    if (providerAmount !== existingTx.authorizedAmountCents) {
      throw new AppError(
        422,
        'RAZORPAY_AMOUNT_MISMATCH',
        `Razorpay payment amount (${providerAmount}) does not match expected milestone order amount (${existingTx.authorizedAmountCents}).`
      );
    }

    if (providerCurrency !== contract.currency) {
      throw new AppError(
        422,
        'RAZORPAY_CURRENCY_MISMATCH',
        `Razorpay payment currency (${providerCurrency}) does not match contract currency (${contract.currency}).`
      );
    }

    if (providerStatus !== 'authorized' && providerStatus !== 'captured') {
      throw new AppError(
        422,
        'RAZORPAY_PAYMENT_NOT_AUTHORIZED',
        `Razorpay payment '${paymentId}' is in status '${providerStatus}' and cannot be verified as authorized.`
      );
    }

    const nowIso = new Date().toISOString();
    const nextTxStatus: PayPalTransactionStatus =
      providerStatus === 'captured' ? 'CAPTURED' : 'AUTHORIZED';
    const nextPaymentStatus: PaymentStatus =
      providerStatus === 'captured' ? 'CAPTURED' : 'AUTHORIZED';

    const updatedTx: PayPalTransactionRecord = {
      ...existingTx,
      providerPaymentId: paymentId,
      providerCaptureId: providerStatus === 'captured' ? paymentId : existingTx.providerCaptureId,
      providerStatus,
      signatureVerified: true,
      verifiedWithProviderAt: nowIso,
      capturedAmountCents:
        providerStatus === 'captured' ? providerAmount : existingTx.capturedAmountCents,
      status: nextTxStatus,
      rawPaypalResponse: {
        ...existingTx.rawPaypalResponse,
        provider: 'RAZORPAY',
        executionMode: 'RAZORPAY_TEST_MODE',
        verifiedPayment: paymentResp,
      },
      updatedAt: nowIso,
    };

    this.db.withTransaction(() => {
      this.paymentRepo.update(updatedTx);
      this.milestoneRepo.updatePaymentStatus(
        milestone.id,
        nextPaymentStatus,
        null,
        nowIso
      );
      this.auditService.appendWithinTx({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'RAZORPAY_PAYMENT_VERIFIED',
        entityType: 'PAYMENT',
        entityId: updatedTx.id,
        contractId: contract.id,
        milestoneId: milestone.id,
        previousState: existingTx.status,
        newState: nextTxStatus,
        payload: {
          provider: 'RAZORPAY',
          providerOrderId: orderId,
          providerPaymentId: paymentId,
          providerStatus,
          amountSubunits: providerAmount,
          currency: contract.currency,
          signatureVerified: true,
          verifiedWithProviderAt: nowIso,
        },
        timestamp: nowIso,
      });
    });

    return updatedTx;
  }

  /**
   * Step 3: Human-approval-gated capture of an authorized Razorpay Test Mode payment.
   * Strictly blocked unless a persisted HUMAN_APPROVAL (`APPROVE`) exists and deterministic
   * policy caps are satisfied.
   */
  public async capturePayment(
    actor: User,
    milestoneId: string,
    idempotencyKey?: string
  ): Promise<PayPalTransactionRecord> {
    if (actor.role !== 'CLIENT' && actor.role !== 'REVIEWER') {
      throw new AppError(
        403,
        'FORBIDDEN_ROLE',
        'Only the Contract Client or assigned Reviewer may capture an approved milestone payment.'
      );
    }

    const milestone = this.milestoneRepo.findById(milestoneId);
    if (!milestone) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', `Milestone '${milestoneId}' was not found.`);
    }

    const contract = this.contractRepo.findById(milestone.contractId);
    if (!contract) {
      throw new AppError(404, 'CONTRACT_NOT_FOUND', `Contract '${milestone.contractId}' was not found.`);
    }

    if (actor.id !== contract.clientId && actor.id !== contract.reviewerId) {
      throw new AppError(
        403,
        'FORBIDDEN_NOT_AUTHORIZED_APPROVER',
        `User '${actor.id}' is not the Client or Reviewer on contract '${contract.id}'.`
      );
    }

    const latestApproval = this.approvalRepo.findLatestByMilestoneId(milestone.id);
    if (
      !latestApproval ||
      latestApproval.decision !== 'APPROVE' ||
      milestone.status !== 'APPROVED'
    ) {
      throw new AppError(
        409,
        'HUMAN_APPROVAL_REQUIRED',
        'Razorpay payment capture is blocked until a Human Reviewer records an APPROVE decision on this milestone.'
      );
    }

    const latestEval = this.evaluationRepo.findById(latestApproval.evaluationId);
    if (!latestEval || latestEval.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'EVALUATION_NOT_FOUND',
        'Cannot capture payment without the completed evaluation linked to the human approval.'
      );
    }

    const policy = this.settlementPolicyService.evaluateMilestonePolicy(
      milestone,
      contract.policyRules,
      latestEval,
      latestEval.evaluatedAt,
      contract.currency
    );

    const captureAmountCents = latestApproval.approvedAmountCents;
    this.settlementPolicyService.validateApprovedAmount({
      milestone,
      policyCalculation: policy,
      approvedAmountCents: captureAmountCents,
    });

    const tx = this.paymentRepo.findLatestByMilestoneAndProvider(milestone.id, 'RAZORPAY');
    if (!tx || !tx.providerPaymentId || !tx.signatureVerified) {
      throw new AppError(
        409,
        'RAZORPAY_AUTHORIZATION_REQUIRED',
        'No signature-verified and provider-verified Razorpay authorized payment exists for this milestone.'
      );
    }

    if (tx.status === 'CAPTURED') {
      return tx;
    }

    if (captureAmountCents > tx.authorizedAmountCents) {
      throw new AppError(
        422,
        'CAPTURE_EXCEEDS_AUTHORIZED_AMOUNT',
        `Approved capture amount (${captureAmountCents}) exceeds authorized Razorpay amount (${tx.authorizedAmountCents}).`
      );
    }

    const captureResp = await this.callRazorpayApi<Record<string, unknown>>(
      'POST',
      `/payments/${encodeURIComponent(tx.providerPaymentId)}/capture`,
      {
        amount: captureAmountCents,
        currency: contract.currency,
      }
    );

    const captureStatus =
      typeof captureResp.status === 'string' ? captureResp.status.toLowerCase() : 'unknown';
    if (captureStatus !== 'captured') {
      throw new AppError(
        502,
        'RAZORPAY_CAPTURE_NOT_CONFIRMED',
        `Razorpay capture returned status '${captureStatus}' instead of 'captured'.`
      );
    }

    const nowIso = new Date().toISOString();
    const updatedTx: PayPalTransactionRecord = {
      ...tx,
      approvalId: latestApproval.id,
      providerCaptureId:
        typeof captureResp.id === 'string' ? captureResp.id : tx.providerPaymentId,
      providerStatus: captureStatus,
      capturedAmountCents: captureAmountCents,
      status: 'CAPTURED',
      verifiedWithProviderAt: nowIso,
      rawPaypalResponse: {
        ...tx.rawPaypalResponse,
        provider: 'RAZORPAY',
        executionMode: 'RAZORPAY_TEST_MODE',
        captureIdempotencyKey: idempotencyKey ?? null,
        capture: captureResp,
      },
      updatedAt: nowIso,
    };

    this.db.withTransaction(() => {
      this.paymentRepo.update(updatedTx);
      this.milestoneRepo.updatePaymentStatus(milestone.id, 'CAPTURED', 'SETTLED', nowIso);
      this.auditService.appendWithinTx({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'RAZORPAY_PAYMENT_CAPTURED',
        entityType: 'PAYMENT',
        entityId: updatedTx.id,
        contractId: contract.id,
        milestoneId: milestone.id,
        previousState: tx.status,
        newState: 'CAPTURED',
        payload: {
          provider: 'RAZORPAY',
          providerOrderId: updatedTx.providerOrderId,
          providerPaymentId: updatedTx.providerPaymentId,
          providerCaptureId: updatedTx.providerCaptureId,
          approvalId: latestApproval.id,
          capturedAmountCents: captureAmountCents,
          currency: contract.currency,
        },
        timestamp: nowIso,
      });
    });

    return updatedTx;
  }

  /**
   * Queries Razorpay REST API directly for the authoritative state of the latest
   * Razorpay transaction on a milestone and reconciles SQLite state if needed.
   */
  public async reconcilePayment(
    actor: User,
    milestoneId: string
  ): Promise<RazorpayReconcileResult> {
    const milestone = this.milestoneRepo.findById(milestoneId);
    if (!milestone) {
      throw new AppError(404, 'MILESTONE_NOT_FOUND', `Milestone '${milestoneId}' was not found.`);
    }
    const contract = this.contractRepo.findById(milestone.contractId);
    if (!contract) {
      throw new AppError(404, 'CONTRACT_NOT_FOUND', `Contract '${milestone.contractId}' was not found.`);
    }
    if (
      actor.id !== contract.clientId &&
      actor.id !== contract.developerId &&
      actor.id !== contract.reviewerId
    ) {
      throw new AppError(
        403,
        'FORBIDDEN_NOT_CONTRACT_PARTY',
        `Actor '${actor.id}' is not a party to contract '${contract.id}'.`
      );
    }

    const tx = this.paymentRepo.findLatestByMilestoneAndProvider(milestone.id, 'RAZORPAY');
    if (!tx || (!tx.providerPaymentId && !tx.providerOrderId)) {
      throw new AppError(
        404,
        'RAZORPAY_TRANSACTION_NOT_FOUND',
        `No Razorpay transaction found for milestone '${milestone.id}'.`
      );
    }

    let remotePayment: Record<string, unknown> | null = null;
    if (tx.providerPaymentId) {
      remotePayment = await this.callRazorpayApi<Record<string, unknown>>(
        'GET',
        `/payments/${encodeURIComponent(tx.providerPaymentId)}`
      );
    } else if (tx.providerOrderId) {
      const orderPayments = await this.callRazorpayApi<{ items?: Array<Record<string, unknown>> }>(
        'GET',
        `/orders/${encodeURIComponent(tx.providerOrderId)}/payments`
      );
      remotePayment = Array.isArray(orderPayments.items) && orderPayments.items.length > 0
        ? orderPayments.items[0]
        : null;
    }

    const nowIso = new Date().toISOString();
    const providerStatus =
      remotePayment && typeof remotePayment.status === 'string'
        ? remotePayment.status.toLowerCase()
        : tx.providerStatus ?? 'created';

    let mappedStatus: PayPalTransactionStatus = tx.status;
    let mappedPaymentStatus: PaymentStatus = milestone.paymentStatus;
    let capturedAmountCents = tx.capturedAmountCents;

    if (providerStatus === 'captured') {
      mappedStatus = 'CAPTURED';
      mappedPaymentStatus = 'CAPTURED';
      capturedAmountCents =
        remotePayment && Number.isInteger(Number(remotePayment.amount))
          ? Number(remotePayment.amount)
          : tx.authorizedAmountCents;
    } else if (providerStatus === 'authorized') {
      mappedStatus = 'AUTHORIZED';
      mappedPaymentStatus = 'AUTHORIZED';
    } else if (providerStatus === 'failed') {
      mappedStatus = 'FAILED';
      mappedPaymentStatus = 'FAILED';
    } else if (providerStatus === 'refunded') {
      mappedStatus = 'VOIDED';
      mappedPaymentStatus = 'VOIDED';
    }

    const inSync = mappedStatus === tx.status && providerStatus === tx.providerStatus;
    const updatedTx: PayPalTransactionRecord = {
      ...tx,
      providerPaymentId:
        tx.providerPaymentId ??
        (remotePayment && typeof remotePayment.id === 'string' ? remotePayment.id : null),
      providerStatus,
      capturedAmountCents,
      status: mappedStatus,
      verifiedWithProviderAt: nowIso,
      rawPaypalResponse: {
        ...tx.rawPaypalResponse,
        provider: 'RAZORPAY',
        executionMode: 'RAZORPAY_TEST_MODE',
        lastReconcilePayment: remotePayment,
      },
      updatedAt: nowIso,
    };

    this.db.withTransaction(() => {
      this.paymentRepo.update(updatedTx);
      this.milestoneRepo.updatePaymentStatus(
        milestone.id,
        mappedPaymentStatus,
        null,
        nowIso
      );
      this.auditService.appendWithinTx({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'RAZORPAY_RECONCILIATION_COMPLETED',
        entityType: 'PAYMENT',
        entityId: updatedTx.id,
        contractId: contract.id,
        milestoneId: milestone.id,
        previousState: tx.status,
        newState: mappedStatus,
        payload: {
          provider: 'RAZORPAY',
          providerStatus,
          inSync,
          providerPaymentId: updatedTx.providerPaymentId,
        },
        timestamp: nowIso,
      });
    });

    return {
      milestoneId: milestone.id,
      contractId: contract.id,
      transaction: updatedTx,
      providerStatus,
      inSync,
      reconciledAt: nowIso,
    };
  }

  /**
   * Inbound `POST /api/v1/webhooks/razorpay` handler:
   * - Fails closed (503) if RAZORPAY_WEBHOOK_SECRET is not configured.
   * - Constant-time HMAC-SHA256 verification over raw request body.
   * - Persistent replay deduplication in `razorpay_webhook_events`.
   * - Never bypasses human approval to trigger payment capture.
   */
  public async handleWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string
  ): Promise<RazorpayWebhookResult> {
    const webhookSecret = this.getWebhookSecret();
    if (!webhookSecret) {
      throw new AppError(
        503,
        'RAZORPAY_WEBHOOK_NOT_CONFIGURED',
        'RAZORPAY_WEBHOOK_SECRET is not configured on the server; webhook processing fails closed.'
      );
    }

    const rawSigHeader = headers['x-razorpay-signature'] ?? headers['X-Razorpay-Signature'];
    const signature = Array.isArray(rawSigHeader) ? rawSigHeader[0] : rawSigHeader;
    if (!signature || typeof signature !== 'string' || !signature.trim()) {
      throw new AppError(
        401,
        'MISSING_RAZORPAY_WEBHOOK_SIGNATURE',
        'Missing X-Razorpay-Signature header.'
      );
    }

    const payloadSha256 = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody, 'utf8')
      .digest('hex');

    if (!timingSafeHexEquals(expectedSig, signature)) {
      throw new AppError(
        401,
        'INVALID_RAZORPAY_WEBHOOK_SIGNATURE',
        'Razorpay webhook signature verification failed.'
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      throw new AppError(400, 'INVALID_WEBHOOK_JSON', 'Webhook body must be valid JSON.');
    }

    const eventType = typeof parsed.event === 'string' ? parsed.event : 'unknown';
    const rawEventIdHeader = headers['x-razorpay-event-id'] ?? headers['X-Razorpay-Event-Id'];
    const headerEventId = Array.isArray(rawEventIdHeader) ? rawEventIdHeader[0] : rawEventIdHeader;
    const eventId =
      (headerEventId && headerEventId.trim()) ||
      `rzp_evt_${crypto.createHash('sha256').update(`${eventType}:${payloadSha256}`).digest('hex').slice(0, 24)}`;

    const existingEvent = this.webhookRepo.findByEventId(eventId);
    if (existingEvent) {
      return {
        eventId,
        eventType,
        verified: true,
        duplicate: true,
        status: 'DUPLICATE_IGNORED',
        transactionId: existingEvent.reconciledTransactionId,
      };
    }

    const nowIso = new Date().toISOString();
    this.webhookRepo.create({
      eventId,
      eventType,
      signatureStatus: 'SUCCESS',
      processingStatus: 'PROCESSING',
      processingResult: null,
      reconciledTransactionId: null,
      payloadSha256,
      errorMessage: null,
      receivedAt: nowIso,
      updatedAt: nowIso,
    });

    const payloadObj =
      parsed.payload && typeof parsed.payload === 'object'
        ? (parsed.payload as Record<string, unknown>)
        : {};
    const paymentEntity =
      payloadObj.payment &&
      typeof payloadObj.payment === 'object' &&
      (payloadObj.payment as Record<string, unknown>).entity &&
      typeof (payloadObj.payment as Record<string, unknown>).entity === 'object'
        ? ((payloadObj.payment as Record<string, unknown>).entity as Record<string, unknown>)
        : null;

    const paymentId =
      paymentEntity && typeof paymentEntity.id === 'string' ? paymentEntity.id : null;
    const orderId =
      paymentEntity && typeof paymentEntity.order_id === 'string' ? paymentEntity.order_id : null;

    const tx =
      (paymentId ? this.paymentRepo.findByProviderPaymentId(paymentId) : null) ??
      (orderId ? this.paymentRepo.findByProviderOrderId(orderId) : null);

    if (!tx) {
      this.webhookRepo.update({
        eventId,
        eventType,
        signatureStatus: 'SUCCESS',
        processingStatus: 'PROCESSED',
        processingResult: 'IGNORED_UNMATCHED_ORDER',
        reconciledTransactionId: null,
        payloadSha256,
        errorMessage: null,
        receivedAt: nowIso,
        updatedAt: new Date().toISOString(),
      });
      return {
        eventId,
        eventType,
        verified: true,
        duplicate: false,
        status: 'IGNORED_UNMATCHED',
        transactionId: null,
      };
    }

    // Independently verify payment with Razorpay API when configured
    let authoritativeStatus =
      paymentEntity && typeof paymentEntity.status === 'string'
        ? paymentEntity.status.toLowerCase()
        : tx.providerStatus ?? 'unknown';
    let verifiedEntity: Record<string, unknown> | null = paymentEntity;

    if (paymentId && this.isConfigured()) {
      try {
        const fetched = await this.callRazorpayApi<Record<string, unknown>>(
          'GET',
          `/payments/${encodeURIComponent(paymentId)}`
        );
        verifiedEntity = fetched;
        if (typeof fetched.status === 'string') {
          authoritativeStatus = fetched.status.toLowerCase();
        }
      } catch {
        // Keep verified webhook entity status if provider lookup temporarily fails
      }
    }

    const milestone = this.milestoneRepo.findById(tx.milestoneId);
    const contract = milestone ? this.contractRepo.findById(milestone.contractId) : null;

    let nextTxStatus: PayPalTransactionStatus = tx.status;
    let nextPaymentStatus: PaymentStatus = milestone?.paymentStatus ?? 'ORDER_CREATED';
    let capturedAmountCents = tx.capturedAmountCents;

    if (authoritativeStatus === 'authorized') {
      nextTxStatus = 'AUTHORIZED';
      nextPaymentStatus = 'AUTHORIZED';
    } else if (authoritativeStatus === 'captured') {
      nextTxStatus = 'CAPTURED';
      nextPaymentStatus = 'CAPTURED';
      const amt = Number(verifiedEntity?.amount ?? tx.authorizedAmountCents);
      capturedAmountCents = Number.isInteger(amt) && amt > 0 ? amt : tx.authorizedAmountCents;
    } else if (authoritativeStatus === 'failed') {
      nextTxStatus = 'FAILED';
      nextPaymentStatus = 'FAILED';
    } else if (authoritativeStatus === 'refunded') {
      nextTxStatus = 'VOIDED';
      nextPaymentStatus = 'VOIDED';
    }

    const updateNow = new Date().toISOString();
    const updatedTx: PayPalTransactionRecord = {
      ...tx,
      providerPaymentId: tx.providerPaymentId ?? paymentId,
      providerStatus: authoritativeStatus,
      capturedAmountCents,
      status: nextTxStatus,
      verifiedWithProviderAt: updateNow,
      rawPaypalResponse: {
        ...tx.rawPaypalResponse,
        provider: 'RAZORPAY',
        executionMode: 'RAZORPAY_TEST_MODE',
        lastWebhookEventId: eventId,
        lastWebhookEventType: eventType,
      },
      updatedAt: updateNow,
    };

    this.db.withTransaction(() => {
      this.paymentRepo.update(updatedTx);
      if (milestone) {
        this.milestoneRepo.updatePaymentStatus(
          milestone.id,
          nextPaymentStatus,
          null,
          updateNow
        );
      }
      this.webhookRepo.update({
        eventId,
        eventType,
        signatureStatus: 'SUCCESS',
        processingStatus: 'PROCESSED',
        processingResult: `RECONCILED_${nextTxStatus}`,
        reconciledTransactionId: updatedTx.id,
        payloadSha256,
        errorMessage: null,
        receivedAt: nowIso,
        updatedAt: updateNow,
      });
      if (contract && milestone) {
        this.auditService.appendWithinTx({
          actorId: contract.clientId,
          actorRole: 'SYSTEM',
          action: 'RAZORPAY_WEBHOOK_VERIFIED',
          entityType: 'PAYMENT',
          entityId: updatedTx.id,
          contractId: contract.id,
          milestoneId: milestone.id,
          previousState: tx.status,
          newState: nextTxStatus,
          payload: {
            provider: 'RAZORPAY',
            eventId,
            eventType,
            providerPaymentId: updatedTx.providerPaymentId,
            providerStatus: authoritativeStatus,
          },
          timestamp: updateNow,
        });
      }
    });

    return {
      eventId,
      eventType,
      verified: true,
      duplicate: false,
      status: 'PROCESSED',
      transactionId: updatedTx.id,
    };
  }
}

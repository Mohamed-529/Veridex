import fs from 'node:fs';
import path from 'node:path';
import type { AuthService } from '../services/AuthService.ts';
import type { AuthController } from '../controllers/AuthController.ts';
import type { ContractController } from '../controllers/ContractController.ts';
import type { EvidenceController } from '../controllers/EvidenceController.ts';
import type { ReviewController } from '../controllers/ReviewController.ts';
import type { ScheduleController } from '../controllers/ScheduleController.ts';
import type { PaymentController } from '../controllers/PaymentController.ts';
import type { DisputeController } from '../controllers/DisputeController.ts';
import type { AppDatabase } from '../repositories/Database.ts';
import type { MongoPersistenceService } from '../services/MongoPersistenceService.ts';
import { createAuthMiddleware, requireRole } from '../middleware/authMiddleware.ts';
import { OPENAPI_REQUEST_SCHEMAS, validateRequestSchema } from '../middleware/validateRequest.ts';
import type { RequestHandler } from '../middleware/errorHandler.ts';

export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  pattern: string;
  handlers: RequestHandler[];
}

export class ApiRouter {
  public readonly routes: RouteDefinition[] = [];

  public get(pattern: string, ...handlers: RequestHandler[]): void {
    this.routes.push({ method: 'GET', pattern, handlers });
  }

  public post(pattern: string, ...handlers: RequestHandler[]): void {
    this.routes.push({ method: 'POST', pattern, handlers });
  }
}

export function createApiRouter(params: {
  authService: AuthService;
  authController: AuthController;
  contractController: ContractController;
  evidenceController: EvidenceController;
  reviewController: ReviewController;
  scheduleController: ScheduleController;
  paymentController: PaymentController;
  disputeController: DisputeController;
  db?: AppDatabase;
  mongoPersistence?: MongoPersistenceService;
}): ApiRouter {
  const router = new ApiRouter();
  const {
    authService,
    authController,
    contractController,
    evidenceController,
    reviewController,
    scheduleController,
    paymentController,
    disputeController,
    db,
    mongoPersistence,
  } = params;
  const authenticate = createAuthMiddleware(authService);

  // Public health check with engine latency
  router.get('/health', (_req, res) => {
    let pingLatencyMs = 0;
    try {
      if (db) {
        pingLatencyMs = db.ping().latencyMs;
      }
    } catch {
      // Ignore ping failure in liveness check
    }

    res.status(200).json({
      status: 'ok',
      service: 'milestoneproof-ai-api',
      version: '1.0.0',
      runtime: process.version,
      databaseLatencyMs: pingLatencyMs,
      capabilities: {
        sqlitePersistence: true,
        hmacSessionAuth: true,
        hashChainedAudit: true,
        demoImpersonationEnabled: authService.isDemoModeAllowed(),
        geminiConfigured: Boolean(
          process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
        ),
        paypalConfigured: Boolean(
          (process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET) ||
          (process.env.PAYPAL_ACCESS_TOKEN && process.env.PAYPAL_ACCESS_TOKEN.trim().length > 0)
        ),
        paypalWebhookConfigured: Boolean(
          process.env.PAYPAL_WEBHOOK_ID &&
            process.env.PAYPAL_WEBHOOK_ID.trim().length > 0 &&
            process.env.PAYPAL_WEBHOOK_ID !== 'YOUR_PAYPAL_WEBHOOK_ID'
        ),
        githubConfigured: Boolean(
          process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN !== 'MY_GITHUB_TOKEN'
        ),
        githubWebhookConfigured: Boolean(
          process.env.GITHUB_WEBHOOK_SECRET &&
            process.env.GITHUB_WEBHOOK_SECRET !== 'MY_GITHUB_WEBHOOK_SECRET'
        ),
        razorpayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID &&
            process.env.RAZORPAY_KEY_SECRET &&
            !process.env.RAZORPAY_KEY_ID.includes('YOUR_RAZORPAY') &&
            !process.env.RAZORPAY_KEY_SECRET.includes('YOUR_RAZORPAY')
        ),
        razorpayWebhookConfigured: Boolean(
          process.env.RAZORPAY_WEBHOOK_SECRET &&
            process.env.RAZORPAY_WEBHOOK_SECRET.trim().length > 0 &&
            !process.env.RAZORPAY_WEBHOOK_SECRET.includes('YOUR_RAZORPAY')
        ),
        mongodbPersistenceConfigured: Boolean(
          mongoPersistence?.isEnabled() || process.env.MONGODB_URI?.trim()
        ),
        mongodbConnected: Boolean(mongoPersistence?.getStatus().connected),
      },
      persistence: mongoPersistence
        ? mongoPersistence.getStatus()
        : {
            configured: Boolean(process.env.MONGODB_URI?.trim()),
            connected: false,
          },
    });
  });

  // Public deep operational readiness probe
  router.get('/ready', (_req, res) => {
    let dbStatus = { ok: true, latencyMs: 0 };
    let migrationVersion = 0;
    try {
      if (db) {
        dbStatus = db.ping();
        const row = db.raw.prepare('SELECT MAX(version) as v FROM schema_migrations;').get() as { v?: number };
        migrationVersion = row?.v ?? 0;
      }
    } catch (dbErr) {
      res.status(503).json({
        status: 'not_ready',
        service: 'milestoneproof-ai-api',
        ready: false,
        error: dbErr instanceof Error ? dbErr.message : String(dbErr),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const mem = process.memoryUsage();
    res.status(200).json({
      status: 'ready',
      service: 'milestoneproof-ai-api',
      ready: true,
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        engine: mongoPersistence?.getStatus().connected ? 'node:sqlite+mongodb-atlas' : 'node:sqlite',
        pingLatencyMs: dbStatus.latencyMs,
        migrationVersion,
        healthy: dbStatus.ok,
        mongodbAtlas: mongoPersistence?.getStatus() ?? null,
      },
      memory: {
        rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
        heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Public OpenAPI 3.0.3 contract discovery endpoints (YAML & JSON)
  router.get('/openapi.yaml', (_req, res) => {
    const yamlPath = path.resolve(process.cwd(), 'openapi.yaml');
    const yamlContent = fs.readFileSync(yamlPath, 'utf8');
    if (res.sendText) {
      res.status(200);
      res.sendText(yamlContent, 'text/yaml; charset=utf-8');
    } else {
      res.status(200).json({ openapiYaml: yamlContent });
    }
  });

  router.get('/openapi.json', (_req, res) => {
    res.status(200).json({
      openapi: '3.0.3',
      info: {
        title: 'MilestoneProof AI — Evidence-to-Settlement Orchestration API',
        version: '1.0.0',
      },
      specificationFile: '/api/v1/openapi.yaml',
      registeredRequestSchemas: Object.keys(OPENAPI_REQUEST_SCHEMAS),
      tags: [
        'System',
        'Auth',
        'Users',
        'Contracts',
        'Evidence',
        'Evaluations',
        'SettlementPolicy',
        'Approvals',
        'Payments',
        'Audit',
      ],
    });
  });

  // Public authentication endpoints
  router.post('/auth/register', authController.register);
  router.post('/auth/login', authController.login);
  router.post('/auth/demo-switch', authController.demoSwitch);
  router.post('/auth/password-reset/request', authController.requestPasswordResetOtp);
  router.post('/auth/password-reset/verify', authController.verifyPasswordResetOtp);
  router.post('/auth/password-reset/confirm', authController.confirmPasswordReset);

  // Protected authentication endpoints
  router.get('/auth/me', authenticate, authController.me);
  router.post('/auth/logout', authenticate, authController.logout);

  // Protected domain endpoints
  router.get('/users', authenticate, contractController.listUsers);
  router.get('/users/developers', authenticate, contractController.listDevelopers);
  router.get('/contracts', authenticate, contractController.listContracts);
  router.get('/contracts/:id', authenticate, contractController.getContract);
  router.post(
    '/contracts',
    authenticate,
    requireRole(['CLIENT']),
    contractController.createContract
  );
  router.post(
    '/contracts/parse-spec',
    authenticate,
    requireRole(['CLIENT']),
    contractController.parseSpec
  );
  router.post(
    '/contracts/:id/activate',
    authenticate,
    requireRole(['CLIENT']),
    contractController.activateContract
  );
  router.post(
    '/contracts/:id/accept',
    authenticate,
    requireRole(['DEVELOPER']),
    contractController.acceptContract
  );
  router.post(
    '/contracts/:id/reset-demo',
    authenticate,
    contractController.resetDemoContract
  );
  router.get(
    '/contracts/:id/audit/replay',
    authenticate,
    contractController.replayContractAudit
  );
  router.get(
    '/contracts/:id/audit/verify',
    authenticate,
    contractController.verifyContractAudit
  );

  // Protected Phase 5 Bryntum Gantt Evidence-Aware Software Delivery Control Tower endpoints
  router.get('/contracts/:id/schedule', authenticate, scheduleController.getContractSchedule);
  router.post(
    '/contracts/:id/schedule/analyze-risk',
    authenticate,
    scheduleController.analyzeScheduleRisk
  );
  router.post(
    '/contracts/:id/schedule/proposals/:proposalId/review',
    authenticate,
    scheduleController.reviewProposal
  );
  router.post(
    '/contracts/:id/schedule/demo-scenario',
    authenticate,
    scheduleController.loadDemoScenario
  );
  router.post(
    '/contracts/:id/schedule/baseline',
    authenticate,
    scheduleController.captureBaseline
  );
  router.get(
    '/contracts/:id/schedule/impact',
    authenticate,
    scheduleController.getDownstreamImpact
  );
  router.post(
    '/contracts/:id/schedule/validate-dependencies',
    authenticate,
    scheduleController.validateDependencies
  );

  // Protected Phase 3 Evidence Ingestion & Multi-Agent AI Evaluation endpoints
  router.post(
    '/milestones/:id/evidence',
    authenticate,
    requireRole(['DEVELOPER']),
    evidenceController.submitEvidence
  );
  router.get('/milestones/:id/evidence', authenticate, evidenceController.listEvidence);
  router.post(
    '/milestones/:id/evidence/verify',
    authenticate,
    evidenceController.verifyProvenance
  );
  router.post(
    '/milestones/:id/evidence/verify-provenance',
    authenticate,
    evidenceController.verifyProvenance
  );
  router.get(
    '/milestones/:id/evidence/provenance',
    authenticate,
    evidenceController.getProvenance
  );
  router.post('/milestones/:id/evaluate', authenticate, evidenceController.evaluateMilestone);
  router.get('/milestones/:id/evaluations', authenticate, evidenceController.listEvaluations);
  router.post(
    '/milestones/:id/policy-preview',
    authenticate,
    validateRequestSchema('PolicyPreviewRequest'),
    evidenceController.previewPolicy
  );

  // Protected Evidence Passport endpoints
  router.get(
    '/contracts/:contractId/milestones/:milestoneId/evidence-passport',
    authenticate,
    evidenceController.getEvidencePassport
  );
  router.get(
    '/milestones/:milestoneId/evidence-passport',
    authenticate,
    evidenceController.getEvidencePassport
  );
  router.post(
    '/contracts/:contractId/milestones/:milestoneId/evidence-passport/runtime-validate',
    authenticate,
    evidenceController.validateRuntime
  );
  router.post(
    '/milestones/:milestoneId/evidence-passport/runtime-validate',
    authenticate,
    evidenceController.validateRuntime
  );

  // Protected Dispute Evidence Pack endpoints
  router.post(
    '/contracts/:contractId/milestones/:milestoneId/dispute-pack',
    authenticate,
    disputeController.generateDisputePack
  );
  router.get(
    '/contracts/:contractId/dispute-packs/:packId',
    authenticate,
    disputeController.getDisputePack
  );
  router.get(
    '/contracts/:contractId/dispute-packs/:packId/verify',
    authenticate,
    disputeController.verifyDisputePack
  );
  router.get(
    '/contracts/:contractId/dispute-packs/:packId/export',
    authenticate,
    disputeController.exportDisputePack
  );
  router.get(
    '/contracts/:contractId/milestones/:milestoneId/dispute-pack/verify',
    authenticate,
    (req, res, next) => {
      // Alias that looks up the latest pack for the milestone and verifies it
      try {
        const { contractId, milestoneId } = req.params;
        const pack = db?.raw.prepare('SELECT id FROM dispute_evidence_packs WHERE contract_id = ? AND milestone_id = ? ORDER BY created_at DESC LIMIT 1').get(contractId, milestoneId) as { id?: string } | undefined;
        if (!pack || !pack.id) {
          res.status(404).json({ error: { code: 'DISPUTE_PACK_NOT_FOUND', message: 'No dispute pack found for this milestone. Please generate one first.' } });
          return;
        }
        req.params.packId = pack.id;
        disputeController.verifyDisputePack(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );
  router.get(
    '/contracts/:contractId/milestones/:milestoneId/dispute-pack/export',
    authenticate,
    (req, res, next) => {
      try {
        const { contractId, milestoneId } = req.params;
        const pack = db?.raw.prepare('SELECT id FROM dispute_evidence_packs WHERE contract_id = ? AND milestone_id = ? ORDER BY created_at DESC LIMIT 1').get(contractId, milestoneId) as { id?: string } | undefined;
        if (!pack || !pack.id) {
          res.status(404).json({ error: { code: 'DISPUTE_PACK_NOT_FOUND', message: 'No dispute pack found for this milestone. Please generate one first.' } });
          return;
        }
        req.params.packId = pack.id;
        disputeController.exportDisputePack(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

  // Protected Phase 4 Human Review Workflow & Financial Decision Ledger endpoints
  router.get('/milestones/:id/review', authenticate, reviewController.getReviewDetails);
  router.post('/milestones/:id/review', authenticate, reviewController.submitReview);

  // Global search endpoint for projects, milestones, evidence, and audit logs
  router.get('/search', authenticate, (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      if (!q || !db) {
        res.status(200).json({ results: { contracts: [], milestones: [], evidence: [], auditLogs: [] } });
        return;
      }

      // Contracts matching query
      const contracts = db.raw.prepare(`
        SELECT id, title, description, total_budget_cents as totalBudgetCents, status
        FROM contracts
        WHERE LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(id) LIKE ?
        LIMIT 10
      `).all(`%${q}%`, `%${q}%`, `%${q}%`);

      // Milestones matching query
      const milestones = db.raw.prepare(`
        SELECT id, contract_id as contractId, title, description, agreed_amount_cents as agreedAmountCents, status, payment_status as paymentStatus
        FROM milestones
        WHERE LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(id) LIKE ?
        LIMIT 10
      `).all(`%${q}%`, `%${q}%`, `%${q}%`);

      // Evidence submissions matching query
      const evidence = db.raw.prepare(`
        SELECT id, milestone_id as milestoneId, attempt_number as attemptNumber, commit_sha as commitSha, pr_url as prUrl, submitted_at as submittedAt
        FROM evidence_submissions
        WHERE LOWER(commit_sha) LIKE ? OR LOWER(pr_url) LIKE ? OR LOWER(developer_notes) LIKE ?
        LIMIT 10
      `).all(`%${q}%`, `%${q}%`, `%${q}%`);

      // Audit logs matching query
      const auditLogs = db.raw.prepare(`
        SELECT id, timestamp, actor_id as actorId, actor_role as actorRole, action, entity_type as entityType, entity_id as entityId, entry_hash as entryHash
        FROM audit_logs
        WHERE LOWER(action) LIKE ? OR LOWER(actor_id) LIKE ? OR LOWER(entry_hash) LIKE ?
        LIMIT 10
      `).all(`%${q}%`, `%${q}%`, `%${q}%`);

      res.status(200).json({
        query: q,
        results: { contracts, milestones, evidence, auditLogs }
      });
    } catch (err) {
      res.status(500).json({ error: { code: 'SEARCH_FAILED', message: err instanceof Error ? err.message : 'Search error' } });
    }
  });
  router.post(
    '/milestones/:id/review/approve',
    authenticate,
    reviewController.approveMilestone
  );
  router.post(
    '/milestones/:id/review/reject',
    authenticate,
    reviewController.rejectMilestone
  );
  router.post(
    '/milestones/:id/review/request-changes',
    authenticate,
    reviewController.requestChanges
  );
  router.get('/ledger', authenticate, reviewController.getLedger);

  // Protected Phase 5 PayPal Orders API v2 Settlement Engine endpoints
  router.post(
    '/milestones/:id/paypal/order',
    authenticate,
    paymentController.createOrder
  );
  router.post(
    '/milestones/:id/paypal/authorize',
    authenticate,
    paymentController.authorizeOrder
  );
  router.post(
    '/milestones/:id/paypal/capture',
    authenticate,
    paymentController.captureAuthorization
  );
  router.get(
    '/milestones/:id/paypal/transactions',
    authenticate,
    paymentController.listTransactions
  );
  router.get(
    '/milestones/:id/paypal/order-details',
    authenticate,
    paymentController.getOrderDetails
  );
  router.get(
    '/milestones/:id/paypal/reconcile',
    authenticate,
    paymentController.reconcilePayment
  );
  router.post(
    '/milestones/:id/paypal/reconcile',
    authenticate,
    paymentController.reconcilePayment
  );

  // Protected Razorpay Test Mode Payment & Settlement endpoints
  router.post(
    '/milestones/:id/razorpay/order',
    authenticate,
    requireRole(['CLIENT']),
    paymentController.createRazorpayOrder
  );
  router.post(
    '/milestones/:id/razorpay/verify',
    authenticate,
    requireRole(['CLIENT']),
    paymentController.verifyRazorpayPayment
  );
  router.post(
    '/milestones/:id/razorpay/capture',
    authenticate,
    requireRole(['CLIENT', 'REVIEWER']),
    paymentController.captureRazorpayPayment
  );
  router.get(
    '/milestones/:id/razorpay/reconcile',
    authenticate,
    paymentController.reconcileRazorpayPayment
  );
  router.post(
    '/milestones/:id/razorpay/reconcile',
    authenticate,
    paymentController.reconcileRazorpayPayment
  );

  // Public (signature-verified) PayPal Sandbox, Razorpay Test Mode & GitHub Webhook endpoints
  router.post('/webhooks/paypal', paymentController.handleWebhook);
  router.post('/webhooks/razorpay', paymentController.handleRazorpayWebhook);
  router.post('/webhooks/github', evidenceController.handleGitHubWebhook);

  // Protected tamper-evident audit endpoints
  router.get('/audit', authenticate, contractController.listAuditLogs);
  router.get('/audit/verify', authenticate, contractController.verifyAuditChain);

  return router;
}

/**
 * Shared Domain Models & Data Transfer Objects (DTOs) — MilestoneProof AI
 * All monetary amounts are represented in integer cents (e.g., $2,500.00 = 250000)
 * to guarantee decimal-safe financial arithmetic.
 */

export type UserRole = 'CLIENT' | 'DEVELOPER' | 'REVIEWER';
export type AuditActorRole = UserRole | 'SYSTEM';
export type CurrencyCode = 'USD' | 'INR';
export type PaymentProvider = 'PAYPAL' | 'RAZORPAY';

export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export type MilestoneStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'SUBMITTED'
  | 'EVALUATING'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REVISION_REQUESTED'
  | 'REJECTED'
  | 'SETTLED'
  | 'PAY_FAILED';

export type PaymentStatus =
  | 'NOT_READY'
  | 'ORDER_CREATED'
  | 'AUTHORIZED'
  | 'CAPTURE_PENDING'
  | 'CAPTURED'
  | 'SIMULATED_ORDER_CREATED'
  | 'SIMULATED_AUTHORIZED'
  | 'SIMULATED_CAPTURED'
  | 'SIMULATED_PARTIALLY_CAPTURED'
  | 'VOIDED'
  | 'FAILED'
  | 'EXPIRED';

export type RequiredProofType =
  | 'CODE_COMMIT'
  | 'PULL_REQUEST'
  | 'CI_TESTS'
  | 'SECURITY_SCAN'
  | 'API_DOCS'
  | 'RUNTIME_VALIDATION'
  | 'DEPLOYMENT_PREVIEW';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
  isDemoAccount: boolean;
  createdAt: string;
}

export interface UserWithPasswordRow extends User {
  passwordHash: string;
}

export interface SessionTokenClaims {
  jti: string;
  sub: string;
  role: UserRole;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

export interface AuthSessionRecord {
  jti: string;
  userId: string;
  role: UserRole;
  issuedAt: number;
  expiresAt: number;
  revokedAt: string | null;
  revokeReason: string | null;
}

export interface ContractPolicyRules {
  requirePassingCi: boolean;
  requireSecurityScan: boolean;
  maxAllowedCriticalVulns: number;
  maxAllowedHighVulns: number;
  allowPartialPayout: boolean;
  latePenaltyDailyBps: number; // Basis points per day (e.g., 100 bps = 1.00% per late day)
}

export interface AcceptanceCriterion {
  id: string;
  title: string;
  description: string;
  requiredProofType: RequiredProofType;
}

export interface Milestone {
  id: string;
  contractId: string;
  sequenceOrder: number;
  title: string;
  description: string;
  agreedAmountCents: number;
  startDateIso?: string;
  deadlineIso: string;
  baselineStartIso?: string;
  baselineEndIso?: string;
  assignedDeveloperId?: string;
  dependencyMilestoneIds: string[];
  acceptanceCriteria: AcceptanceCriterion[];
  status: MilestoneStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Contract {
  id: string;
  title: string;
  description: string;
  totalBudgetCents: number;
  currency: CurrencyCode;
  clientId: string;
  developerId: string;
  reviewerId: string;
  policyRules: ContractPolicyRules;
  status: ContractStatus;
  version: number;
  developerAcceptedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  milestones?: Milestone[];
}

export interface CreateMilestoneInput {
  sequenceOrder: number;
  title: string;
  description: string;
  agreedAmountCents: number;
  deadlineIso: string;
  dependencyMilestoneIds?: string[];
  acceptanceCriteria: AcceptanceCriterion[];
}

export interface CreateContractInput {
  title: string;
  description: string;
  totalBudgetCents: number;
  currency: CurrencyCode;
  developerId: string;
  reviewerId?: string;
  policyRules: ContractPolicyRules;
  milestones: CreateMilestoneInput[];
}

export interface ParseSpecInput {
  content?: string;
  rawText?: string;
  fileName?: string;
  fileType?: string;
  figmaUrl?: string;
  referenceWebsiteUrl?: string;
  githubRepoOrIssueUrl?: string;
  prompt?: string;
}

export interface ParsedMilestoneSpec {
  sequenceOrder: number;
  title: string;
  description: string;
  agreedAmountCents: number;
  deadlineIso: string;
  acceptanceCriteria: AcceptanceCriterion[];
}

export interface ParsedContractSpec {
  title: string;
  description: string;
  totalBudgetCents: number;
  currency: CurrencyCode;
  policyRules: ContractPolicyRules;
  milestones: ParsedMilestoneSpec[];
  metadata: {
    sourceType: 'FILE_UPLOAD' | 'MANUAL_SPEC' | 'AI_QUICK_SPEC';
    fileName?: string;
    promptInjectionDetected: boolean;
    referenceUrls: {
      figmaUrl?: string;
      referenceWebsiteUrl?: string;
      githubRepoOrIssueUrl?: string;
    };
    modelUsed: string;
  };
}

export interface ParsedContractSpecResponse {
  spec: ParsedContractSpec;
}

export interface AuditLogEntry {
  seq: number;
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: AuditActorRole;
  action: string;
  entityType: 'CONTRACT' | 'MILESTONE' | 'EVIDENCE' | 'EVALUATION' | 'APPROVAL' | 'PAYMENT' | 'AUTH_SESSION' | 'SYSTEM';
  entityId: string;
  contractId: string | null;
  milestoneId: string | null;
  previousState: string | null;
  newState: string | null;
  payload: Record<string, unknown>;
  previousHash: string;
  entryHash: string;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  verifiedCount: number;
  genesisHash: string;
  headHash: string;
  failedSeq?: number;
  reason?:
    | 'MISSING_GENESIS_ENTRY'
    | 'INVALID_GENESIS_PREVIOUS_HASH'
    | 'SEQUENCE_GAP_DETECTED'
    | 'BROKEN_PREVIOUS_HASH_LINK'
    | 'ENTRY_HASH_MISMATCH'
    | 'INVALID_PAYLOAD_JSON';
  details?: string;
}

/**
 * ============================================================================
 * AUDIT REPLAY ENGINE — Types & Schemas
 * ============================================================================
 */

export type ReplayMode = 'FULL' | 'PARTIAL' | 'VERIFY_ONLY';

export type ReplayStatus =
  | 'SUCCESS'
  | 'CRYPTOGRAPHIC_FAILURE'
  | 'LIFECYCLE_INCONSISTENCY'
  | 'INCOMPLETE_HISTORY'
  | 'EMPTY_HISTORY'
  | 'UNSUPPORTED_EVENTS_DETECTED';

export type ReplayFindingSeverity = 'ERROR' | 'WARNING' | 'INFO';

export type ReplayFindingCategory =
  | 'CRYPTOGRAPHIC_INTEGRITY'
  | 'SEQUENCE_INTEGRITY'
  | 'LIFECYCLE_TRANSITION'
  | 'EVENT_ORDERING'
  | 'PREDECESSOR_DEPENDENCY'
  | 'ENTITY_REFERENCE'
  | 'UNSUPPORTED_EVENT';

export interface ReplayFinding {
  category: ReplayFindingCategory;
  severity: ReplayFindingSeverity;
  code: string;
  message: string;
  seq?: number;
  entityId?: string;
  details?: Record<string, unknown>;
}

export interface ReconstructedContractState {
  id: string;
  status: ContractStatus;
  title?: string;
  totalBudgetCents: number;
  milestoneCount: number;
  activeMilestones: number;
  settledMilestones: number;
  totalSettledCents: number;
  activatedAt?: string;
  completedAt?: string;
}

export interface ReconstructedMilestoneState {
  id: string;
  contractId: string;
  sequenceOrder: number;
  title: string;
  agreedAmountCents: number;
  status: MilestoneStatus;
  paymentStatus: PaymentStatus;
  latestSubmissionId?: string;
  latestEvaluationId?: string;
  latestApprovalId?: string;
  settledAmountCents: number;
  paypalOrderId?: string;
  evidenceSubmissionsCount: number;
  evaluationsCount: number;
  approvalsCount: number;
  historyTransitions: Array<{
    seq: number;
    action: string;
    from: string | null;
    to: string | null;
    timestamp: string;
  }>;
}

export interface ReplayEventOutcome {
  seq: number;
  id: string;
  timestamp: string;
  action: string;
  entityType: string;
  entityId: string;
  applied: boolean;
  previousState: string | null;
  newState: string | null;
  findings: string[];
}

export interface AuditReplayResult {
  contractId: string;
  mode: ReplayMode;
  status: ReplayStatus;
  isCryptographicallyValid: boolean;
  isLogicallyConsistent: boolean;
  totalEventsProcessed: number;
  startSeq: number | null;
  endSeq: number | null;
  targetSeq?: number;
  verificationSummary: {
    eventsInspected: number;
    chainValid: boolean;
    hashErrorsCount: number;
    lifecycleErrorsCount: number;
    warningsCount: number;
  };
  findings: ReplayFinding[];
  eventOutcomes: ReplayEventOutcome[];
  reconstructedState?: {
    contract: ReconstructedContractState;
    milestones: Record<string, ReconstructedMilestoneState>;
  };
  warnings: string[];
}

/**
 * ============================================================================
 * PHASE 3 — Evidence Intelligence Engine & Multi-Agent Evaluation Schemas
 * ============================================================================
 */

export interface CiExecutionReport {
  provider: string;
  runUrl?: string;
  status: 'SUCCESS' | 'FAILURE' | 'UNAVAILABLE';
  totalTests: number;
  passedTests: number;
  failedTests: number;
  coveragePct: number;
  changedFiles?: string[];
  buildDurationSeconds?: number;
  logSummary: string;
}

export interface SecurityFindingItem {
  id: string;
  packageName: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  cvssScore: number;
  description: string;
}

export interface SecurityScanReport {
  scanner: string;
  scannerVersion: string;
  status: 'COMPLETED' | 'UNAVAILABLE';
  findings: SecurityFindingItem[];
}

export interface SubmitEvidenceInput {
  repoUrl: string;
  branch: string;
  commitSha: string;
  prUrl: string;
  prStatus: 'MERGED' | 'OPEN' | 'CLOSED';
  ciReport: CiExecutionReport;
  securityScan: SecurityScanReport;
  developerNotes?: string;
}

export interface EvidenceReference {
  evidenceId: string;
  sourceType: 'COMMIT' | 'PULL_REQUEST' | 'CI_REPORT' | 'SECURITY_SCAN';
  label: string;
  verifiedUrl?: string;
  excerpt: string;
}

export interface EvidenceSubmission {
  id: string;
  milestoneId: string;
  attemptNumber: number;
  submittedBy: string;
  repoUrl: string;
  branch: string;
  commitSha: string;
  prUrl: string;
  prStatus: 'MERGED' | 'OPEN' | 'CLOSED';
  ciReport: CiExecutionReport;
  securityScan: SecurityScanReport;
  developerNotes: string;
  submittedAt: string;
  payloadSha256?: string;
  payloadHashAlgorithm?: 'SHA-256';
  canonicalizationVersion?: string;
  payloadHashedAt?: string;
  provenanceStatus?: EvidenceProvenanceStatus;
  canonicalReferences?: EvidenceReference[];
}

export interface CriterionVerificationResult {
  criterionId: string;
  status: 'VERIFIED' | 'PARTIAL' | 'UNVERIFIED' | 'CONTRADICTED';
  confidence: number;
  evidenceCitations: string[];
  explanation: string;
}

export interface EvidenceAnalysis {
  agentName: 'EvidenceAgent';
  model: string;
  isMock: boolean;
  criteriaResults: CriterionVerificationResult[];
  verifiedCount: number;
  totalCount: number;
  missingEvidence: string[];
  factualObservations: string[];
  evidenceReferences: EvidenceReference[];
}

export interface RiskAssessment {
  agentName: 'RiskAgent';
  model: string;
  isMock: boolean;
  scannerStatus: 'AVAILABLE' | 'UNAVAILABLE';
  overallRiskSeverity: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  criticalVulnCount: number;
  highVulnCount: number;
  ciBuildPassed: boolean;
  findings: SecurityFindingItem[];
  suspiciousSignals: string[];
  contradictions: string[];
  missingTestSignals: string[];
  promptInjectionDetected: boolean;
  promptInjectionIndicators: string[];
  summary: string;
}

export type ReviewRecommendedOutcome = 'PASS' | 'FAIL' | 'NEEDS_HUMAN_REVIEW';
export type ArbitratorRecommendationCode =
  | 'RECOMMEND_APPROVAL'
  | 'RECOMMEND_HOLD'
  | 'RECOMMEND_REJECTION';

export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface HumanReviewRequirement {
  required: true;
  reviewType: string;
  notes: string;
}

export interface ReviewSynthesis {
  agentName: 'ArbitratorAgent';
  model: string;
  isMock: boolean;
  recommendedOutcome: ReviewRecommendedOutcome;
  recommendation: ArbitratorRecommendationCode;
  confidenceLevel: ConfidenceLevel;
  confidenceScore: number;
  evidenceReferences: string[];
  reasoningSummary: string;
  missingInformation: string[];
  riskFlags: string[];
  humanReviewRequirement: HumanReviewRequirement;
  disagreements: string[];
  rationale: string;
  advisoryNotice: string;
  isAdvisoryOnly: true;
}

export interface PolicyCalculationResult {
  engineVersion: string;
  agreedAmountCents: number;
  verifiedCriteriaRatio: number;
  grossEligibleCents?: number;
  deductionCents?: number;
  gatesTripped: string[];
  blockingReasons?: string[];
  gateBlocked: boolean;
  lateDays: number;
  latePenaltyCents: number;
  permittedAmountCents: number;
  currency: CurrencyCode;
  formulaExplanation: string;
}

export interface EvaluationRun {
  id: string;
  milestoneId: string;
  submissionId: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  evaluationMode: 'LIVE_GEMINI' | 'DETERMINISTIC_MOCK' | 'DETERMINISTIC_FALLBACK';
  isMockEvaluation: boolean;
  evidenceAnalysis: EvidenceAnalysis;
  riskAnalysis: RiskAssessment;
  arbitratorRecommendation: ReviewSynthesis;
  policyCalculation: PolicyCalculationResult;
  evaluatedAt: string;
}

/**
 * ============================================================================
 * PHASE 4 — Settlement Policy Engine, Human Review & Financial Decision Ledger
 * ============================================================================
 */

export type HumanReviewDecision = 'APPROVE' | 'REQUEST_REVISIONS' | 'REJECT';
export type HumanReviewActionInputDecision =
  | 'APPROVE'
  | 'REQUEST_REVISIONS'
  | 'NEEDS_CHANGES'
  | 'REJECT';

export interface HumanApprovalRecord {
  id: string;
  milestoneId: string;
  evaluationId: string;
  reviewerId: string;
  reviewerRole?: UserRole;
  decision: HumanReviewDecision;
  approvedAmountCents: number;
  isOverride: boolean;
  justification: string;
  policyEngineVersion?: string;
  decidedAt: string;
}

export interface SubmitReviewInput {
  evaluationId?: string;
  decision: HumanReviewActionInputDecision;
  approvedAmountCents?: number;
  justification: string;
}

export interface MilestoneReviewDetails {
  contract: Omit<Contract, 'milestones'>;
  milestone: Milestone;
  stateMachineStatus: MilestoneStatus | 'NEEDS_CHANGES';
  latestSubmission: EvidenceSubmission | null;
  latestEvaluation: EvaluationRun | null;
  latestProvenance?: EvidenceProvenanceVerificationRecord | null;
  policyCalculation: PolicyCalculationResult | null;
  approvals: HumanApprovalRecord[];
  allowedActions: {
    canApprove: boolean;
    canReject: boolean;
    canRequestChanges: boolean;
    maxPermittedAmountCents: number;
    blockingReasons: string[];
  };
}

export interface FinancialLedgerRow {
  milestoneId: string;
  contractId: string;
  contractTitle: string;
  milestoneTitle: string;
  sequenceOrder: number;
  developerId?: string | null;
  deadlineIso?: string | null;
  submittedAtIso?: string | null;
  evidenceType?: 'CODE_COMMIT' | 'PULL_REQUEST' | 'CI_TESTS' | 'SECURITY_SCAN' | 'NONE';
  milestoneStatus: MilestoneStatus;
  stateMachineStatus: MilestoneStatus | 'NEEDS_CHANGES';
  submissionId: string | null;
  attemptNumber: number | null;
  provenanceStatus?: EvidenceProvenanceStatus;
  evaluationId: string | null;
  verifiedRatioPct: number;
  riskSeverity: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'UNAVAILABLE';
  aiRecommendation: ArbitratorRecommendationCode | 'PENDING';
  policyEngineVersion: string | null;
  gateBlocked: boolean;
  blockingReasons: string[];
  agreedAmountCents: number;
  permittedAmountCents: number | null;
  approvedAmountCents: number | null;
  approvalId: string | null;
  reviewerId: string | null;
  reviewerDecision: HumanReviewDecision | null;
  decidedAt: string | null;
  paymentEligible: boolean;
  paymentStatus: PaymentStatus;
  paymentExecutionMode?: 'PAYPAL_SANDBOX' | 'RAZORPAY_TEST_MODE' | 'SANDBOX_SIMULATION' | 'NONE';
  auditEventCount: number;
  auditTrailIds: string[];
  latestAuditEntryHash: string | null;
  updatedAt: string;
}

/**
 * ============================================================================
 * PHASE 5 — Primary Sponsor Integrations:
 *   A. Bryntum Gantt Evidence-Aware Software Delivery Control Tower
 *   B. APIMatic SDK & PayPal Orders API v2 Settlement Engine
 * ============================================================================
 */

export type ScheduleHealthStatus =
  | 'COMPLETED'
  | 'ON_TRACK'
  | 'AT_RISK'
  | 'OVERDUE'
  | 'BLOCKED_BY_DEPENDENCY';

export interface BryntumBaselineItem {
  startDate: string;
  endDate: string;
  label: string;
}

export interface ContractScheduleTask {
  id: string;
  milestoneId: string;
  sequenceOrder: number;
  name: string;
  startDate: string;
  endDate: string;
  duration: number;
  durationUnit: 'day';
  percentDone: number;
  baselineStartDate: string;
  baselineEndDate: string;
  baselines: BryntumBaselineItem[];
  actualSubmittedAt: string | null;
  status: MilestoneStatus;
  paymentStatus: PaymentStatus;
  scheduleHealth: ScheduleHealthStatus;
  critical: boolean;
  isOverdue: boolean;
  isAtRisk: boolean;
  isBlockedByDependency: boolean;
  blockingMilestoneIds: string[];
  lateDays: number;
  baselineVarianceDays: number;
  agreedAmountCents: number;
  permittedAmountCents: number | null;
  approvedAmountCents: number | null;
  assignedDeveloperId: string;
  assignedDeveloperName: string;
  evidenceStatus: 'NONE' | 'SUBMITTED' | 'VERIFIED' | 'CONTRADICTED_OR_INCOMPLETE';
  ciStatus: 'NONE' | 'SUCCESS' | 'FAILURE' | 'UNAVAILABLE';
  evaluationStatus: 'NONE' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  riskSeverity: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'UNAVAILABLE';
  evidenceReferences: string[];
  riskExplanation: string;
  children?: ContractScheduleTask[];
  parentId?: string | null;
  acceptanceCriterionId?: string | null;
  requiredProofType?: RequiredProofType;
  leaf?: boolean;
  expanded?: boolean;
}

export interface ContractScheduleDependency {
  id: string;
  fromTask: string;
  toTask: string;
  fromEvent: string;
  toEvent: string;
  type: number; // 2 = Finish-to-Start (FS) in Bryntum Gantt
  lag: number;
  lagUnit: 'day';
  isBlocking: boolean;
}

export interface ContractScheduleResource {
  id: string;
  name: string;
  role: UserRole;
}

export interface ContractScheduleAssignment {
  id: string;
  event: string;
  resource: string;
  units: number;
}

export interface ScheduleDownstreamCascade {
  milestoneId: string;
  milestoneTitle: string;
  previousStartDate: string;
  previousEndDate: string;
  proposedStartDate: string;
  proposedEndDate: string;
  shiftDays: number;
}

export type ScheduleProposalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ScheduleRecoveryProposal {
  id: string;
  contractId: string;
  milestoneId: string;
  milestoneTitle: string;
  proposedBy: string;
  status: ScheduleProposalStatus;
  currentStartDate: string;
  currentEndDate: string;
  baselineStartDate: string;
  baselineEndDate: string;
  proposedStartDate: string;
  proposedEndDate: string;
  delayDays: number;
  riskSummary: string;
  aiRationale: string;
  supportingEvidenceIds: string[];
  downstreamCascades: ScheduleDownstreamCascade[];
  preservesContractualAmountCents: number;
  decidedBy: string | null;
  decidedByRole: UserRole | null;
  decidedAt: string | null;
  decisionReason: string | null;
  createdAt: string;
}

export interface ContractScheduleResponse {
  contractId: string;
  contractTitle: string;
  referenceTimeIso: string;
  tasks: ContractScheduleTask[];
  dependencies: ContractScheduleDependency[];
  resources: ContractScheduleResource[];
  assignments: ContractScheduleAssignment[];
  criticalPathTaskIds: string[];
  proposals: ScheduleRecoveryProposal[];
  summary: {
    totalMilestones: number;
    completedCount: number;
    overdueCount: number;
    atRiskCount: number;
    blockedByDependencyCount: number;
    criticalPathCount: number;
    pendingProposalsCount: number;
  };
}

export type PayPalTransactionStatus =
  | 'ORDER_CREATED'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'PARTIALLY_CAPTURED_VOIDED'
  | 'SIMULATED_ORDER_CREATED'
  | 'SIMULATED_AUTHORIZED'
  | 'SIMULATED_CAPTURED'
  | 'SIMULATED_PARTIALLY_CAPTURED'
  | 'ORDER_CREATION_PENDING'
  | 'AUTHORIZATION_PENDING'
  | 'CAPTURE_PENDING'
  | 'AUTHORIZATION_FAILED'
  | 'CAPTURE_FAILED'
  | 'REQUIRES_RECONCILIATION'
  | 'UNKNOWN_OUTCOME'
  | 'VOIDED'
  | 'FAILED'
  | 'EXPIRED';

export type PayPalReconciliationOutcome =
  | 'IN_SYNC'
  | 'RECONCILED_LOCAL_UPDATED'
  | 'MANUAL_INTERVENTION_REQUIRED'
  | 'REMOTE_RECORD_NOT_FOUND'
  | 'REQUIRES_RECONCILIATION';

export interface PayPalReconciliationReport {
  milestoneId: string;
  contractId: string;
  localTransaction: {
    id: string;
    status: PayPalTransactionStatus;
    authorizedAmountCents: number;
    capturedAmountCents: number;
    paypalOrderId: string | null;
    paypalAuthorizationId: string | null;
    paypalCaptureId: string | null;
    updatedAt: string;
  } | null;
  remotePayPalRecord: {
    orderId: string | null;
    authorizationId: string | null;
    captureId: string | null;
    status: string | null;
    authorizedAmountCents: number | null;
    capturedAmountCents: number | null;
    createTime: string | null;
    updateTime: string | null;
  } | null;
  outcome: PayPalReconciliationOutcome;
  discrepancies: string[];
  actionTaken: string;
  reconciledAt: string;
  reconciledBy: {
    id: string;
    role: string;
  };
}

export type PayPalExecutionMode = 'PAYPAL_SANDBOX' | 'RAZORPAY_TEST_MODE' | 'SANDBOX_SIMULATION';

export interface PayPalTransactionRecord {
  id: string;
  milestoneId: string;
  approvalId: string | null;
  provider?: PaymentProvider;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  providerCaptureId?: string | null;
  providerStatus?: string | null;
  signatureVerified?: boolean;
  verifiedWithProviderAt?: string | null;
  paypalOrderId: string | null;
  paypalAuthorizationId: string | null;
  paypalCaptureId: string | null;
  idempotencyKey: string;
  authorizedAmountCents: number;
  capturedAmountCents: number;
  currency: CurrencyCode;
  status: PayPalTransactionStatus;
  executionMode: PayPalExecutionMode;
  nonEscrowDisclosure: string;
  authExpiresAt: string | null;
  rawPaypalResponse: Record<string, unknown>;
  updatedAt: string;
}

export type PayPalWebhookVerificationStatus = 'SUCCESS' | 'FAILURE' | 'UNVERIFIED';

export type PayPalWebhookProcessingStatus =
  | 'PROCESSING'
  | 'PROCESSED'
  | 'FAILED'
  | 'REJECTED';

export interface PayPalWebhookEventRecord {
  eventId: string;
  eventType: string;
  transmissionId: string | null;
  verificationStatus: PayPalWebhookVerificationStatus;
  processingStatus: PayPalWebhookProcessingStatus;
  processingResult: string | null;
  reconciledTransactionId: string | null;
  errorMessage: string | null;
  receivedAt: string;
  updatedAt: string;
}

export interface RazorpayWebhookEventRecord {
  eventId: string;
  eventType: string;
  signatureStatus: PayPalWebhookVerificationStatus;
  processingStatus: PayPalWebhookProcessingStatus;
  processingResult: string | null;
  reconciledTransactionId: string | null;
  payloadSha256: string;
  errorMessage: string | null;
  receivedAt: string;
  updatedAt: string;
}

export interface GitHubChangedFileDiff {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string;
  truncated: boolean;
}

export interface GitHubInspectedSourceFile {
  path: string;
  size: number;
  sha: string | null;
  excerpt: string;
  truncated: boolean;
}

export interface GitHubCodeInspectionSummary {
  inspectedAt: string;
  status: 'INSPECTED' | 'PARTIAL' | 'RATE_LIMITED' | 'UNAVAILABLE';
  reason: string;
  prFilesCount: number;
  changedFiles: GitHubChangedFileDiff[];
  repoTreeSample: string[];
  sourceFiles: GitHubInspectedSourceFile[];
  rateLimitRemaining: number | null;
  rateLimitResetIso: string | null;
}

/**
 * ============================================================================
 * PHASE 7 — Evidence Provenance & Independent GitHub Verification
 * ============================================================================
 */

export type EvidenceProvenanceStatus =
  | 'VERIFIED'
  | 'MISMATCH_DETECTED'
  | 'PARTIALLY_VERIFIED'
  | 'UNVERIFIED_UNAVAILABLE'
  | 'TAMPERED_PAYLOAD'
  | 'PENDING';

export type VerificationResultStatus =
  | 'VERIFIED'
  | 'FAILED'
  | 'UNAVAILABLE'
  | 'PENDING';

export type GitHubArtifactVerificationState =
  | 'VERIFIED'
  | 'FAILED'
  | 'MISMATCH'
  | 'NOT_FOUND'
  | 'UNAVAILABLE'
  | 'PENDING'
  | 'NOT_APPLICABLE';

export interface EvidenceVerificationResultItem {
  attemptId: string;
  evidenceId: string;
  verificationType:
    | 'REPOSITORY'
    | 'COMMIT'
    | 'PULL_REQUEST'
    | 'WORKFLOW_RUN'
    | 'PAYLOAD_INTEGRITY';
  provider: 'GITHUB_REST_API' | 'LOCAL_CRYPTO_SHA256' | 'INTERNAL_CANONICAL_HASH' | 'GITHUB';
  status: VerificationResultStatus;
  reason: string;
  errorCode: string | null;
  resourceId: string | null;
  expectedCommitSha: string | null;
  actualCommitSha: string | null;
  providerTimestamp: string | null;
  verifiedAt: string;
  evidenceContentHash: string;
}

export interface GitHubRepositoryVerification {
  status: GitHubArtifactVerificationState;
  owner: string;
  repo: string;
  canonicalFullName: string | null;
  repositoryId: number | null;
  visibility: string | null;
  defaultBranch: string | null;
  htmlUrl: string | null;
  details: string;
}

export interface GitHubCommitVerification {
  status: GitHubArtifactVerificationState;
  submittedSha: string;
  canonicalSha: string | null;
  belongsToRepository: boolean;
  authorLogin: string | null;
  committerDate: string | null;
  messageHeadline: string | null;
  changedFiles: string[];
  changedFilesMatchSubmitted: boolean;
  htmlUrl: string | null;
  details: string;
}

export interface GitHubPullRequestVerification {
  status: GitHubArtifactVerificationState;
  prNumber: number | null;
  belongsToRepository: boolean;
  state: 'open' | 'closed' | null;
  merged: boolean | null;
  actualPrStatus: 'MERGED' | 'OPEN' | 'CLOSED' | null;
  statusMatchesSubmitted: boolean;
  headSha: string | null;
  mergeCommitSha: string | null;
  referencesSubmittedCommit: boolean;
  baseRef: string | null;
  headRef: string | null;
  htmlUrl: string | null;
  details: string;
}

export interface GitHubWorkflowRunVerification {
  status: GitHubArtifactVerificationState;
  runId: number | null;
  workflowName: string | null;
  headBranch?: string | null;
  eventType?: string | null;
  runStatus: string | null;
  conclusion: string | null;
  headSha: string | null;
  matchesSubmittedCommit: boolean;
  statusMatchesSubmittedCi: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  htmlUrl: string | null;
  details: string;
}

export interface EvidenceIntegrityVerification {
  payloadHashMatches: boolean;
  expectedPayloadSha256: string;
  actualPayloadSha256: string;
  hashAlgorithm?: 'SHA-256';
  canonicalizationVersion?: string;
  hashedAt?: string;
  details: string;
}

export interface EvidenceProvenanceVerificationRecord {
  id: string;
  submissionId: string;
  milestoneId: string;
  contractId: string;
  verificationMode: 'GITHUB_REST_API' | 'UNCONFIGURED_UNAVAILABLE';
  overallStatus: EvidenceProvenanceStatus;
  verificationStatus?: VerificationResultStatus;
  eligibleForBoundaryReview: boolean;
  blockingReasons: string[];
  discrepancies: string[];
  integrity: EvidenceIntegrityVerification;
  repository: GitHubRepositoryVerification;
  commit: GitHubCommitVerification;
  pullRequest: GitHubPullRequestVerification;
  workflowRun: GitHubWorkflowRunVerification;
  results?: EvidenceVerificationResultItem[];
  verifiedBy: string;
  verifiedAt: string;
}

export type GitHubWebhookSignatureStatus = 'SUCCESS' | 'FAILURE' | 'UNVERIFIED';

export type GitHubWebhookProcessingStatus =
  | 'PROCESSING'
  | 'PROCESSED'
  | 'FAILED'
  | 'REJECTED';

export interface GitHubWebhookEventRecord {
  deliveryId: string;
  eventType: string;
  action: string | null;
  repositoryFullName: string | null;
  commitSha: string | null;
  providerTimestamp?: string | null;
  signatureStatus: GitHubWebhookSignatureStatus;
  processingStatus: GitHubWebhookProcessingStatus;
  processingResult: string | null;
  matchedSubmissionId: string | null;
  payloadSha256: string;
  errorMessage: string | null;
  receivedAt: string;
  updatedAt: string;
}







/**
 * ============================================================================
 * PROMPT 2/8 — Evidence Passport Domain Models
 * Traceable, Verifiable Engineering Evidence Record for Contract Milestones
 * ============================================================================
 */

export type PassportVerificationStatus =
  | 'VERIFIED'
  | 'FAILED'
  | 'UNVERIFIED'
  | 'UNAVAILABLE'
  | 'NOT_APPLICABLE';

export type CommitSignatureStatus =
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'INVALID'
  | 'UNSUPPORTED'
  | 'UNAVAILABLE';

export type AttestationVerificationStatus =
  | 'VERIFIED'
  | 'FAILED'
  | 'UNVERIFIED'
  | 'UNAVAILABLE'
  | 'NOT_APPLICABLE';

export type RuntimeValidationStatus =
  | 'PASSED'
  | 'FAILED'
  | 'SKIPPED'
  | 'BLOCKED_SECURITY'
  | 'UNAVAILABLE'
  | 'NOT_APPLICABLE';

export type CriterionMappingStatus =
  | 'VERIFIED'
  | 'FAILED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'CONFLICTING_EVIDENCE';

export interface EvidencePassportIdentity {
  passportId: string;
  contractId: string;
  milestoneId: string;
  milestoneTitle: string;
  agreedAmountCents: number;
  criteriaVersion: number;
  criteriaHash: string;
  createdAt: string;
  evaluatedAt: string | null;
  overallStatus: 'VERIFIED' | 'FAILED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED' | 'NEEDS_REVIEW';
}

export interface CommitAuthorMetadata {
  name: string | null;
  email: string | null;
  login: string | null;
  date: string | null;
}

export interface CommitSignatureVerificationInfo {
  status: CommitSignatureStatus;
  verified: boolean;
  signerKeyId?: string | null;
  signatureType?: string | null;
  reason?: string | null;
  signaturePayload?: string | null;
  details: string;
  limitationsNotice: string;
}

export interface EvidencePassportSourceIdentity {
  repoUrl: string;
  repoOwner: string;
  repoName: string;
  commitSha: string;
  commitShortSha: string;
  branch: string;
  prNumber: number | null;
  prUrl: string | null;
  prStatus: 'MERGED' | 'OPEN' | 'CLOSED' | null;
  author: CommitAuthorMetadata;
  committer: CommitAuthorMetadata;
  signature: CommitSignatureVerificationInfo;
  status: PassportVerificationStatus;
}

export interface EvidencePassportCiCd {
  provider: string;
  workflowId: string | number | null;
  workflowName: string | null;
  runId: number | null;
  runUrl: string | null;
  associatedCommitSha: string | null;
  commitMatchesSource: boolean;
  status: string | null;
  conclusion: string | null;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  coveragePct: number;
  changedFiles: string[];
  artifacts: Array<{ name: string; sizeBytes?: number; digest?: string }>;
  verificationStatus: PassportVerificationStatus;
  details: string;
}

export interface EvidencePassportProvenance {
  attestationSupported: boolean;
  artifactDigestSha256: string | null;
  verificationStatus: AttestationVerificationStatus;
  sourceRepo: string | null;
  sourceCommit: string | null;
  workflowIdentity: string | null;
  predicateType: string | null;
  verifiedAt: string | null;
  details: string;
  limitationsNotice: string;
}

export interface RuntimeSmokeCheckItem {
  name: string;
  targetUrl: string;
  expectedStatus: number;
  actualStatus: number | null;
  status: 'PASSED' | 'FAILED' | 'BLOCKED_SSRF' | 'TIMEOUT' | 'UNAVAILABLE';
  responseTimeMs: number | null;
  details: string;
}

export interface EvidencePassportRuntime {
  runtimeValidationEnabled: boolean;
  previewUrl: string | null;
  healthEndpoint: string | null;
  overallStatus: RuntimeValidationStatus;
  smokeChecks: RuntimeSmokeCheckItem[];
  securityChecks: {
    ssrfValidated: boolean;
    ipBlocked: boolean;
    redirectsRestricted: boolean;
    dnsResolvedIps: string[];
  };
  validatedAt: string | null;
  details: string;
  limitationsNotice: string;
}

export interface CriterionEvidenceMappingItem {
  criterionId: string;
  criterionTitle: string;
  description: string;
  requiredProofType: string;
  status: CriterionMappingStatus;
  confidenceScore: number;
  supportingEvidence: {
    prRef?: string | null;
    commitSha?: string | null;
    fileReferences?: string[];
    ciTestSummary?: string | null;
    runtimeSmokeTest?: string | null;
    aiObservation?: string | null;
    evidenceCitationIds: string[];
  };
  discrepancyDetails?: string | null;
  findings: string[];
}

export type EvidenceGraphNodeType =
  | 'CRITERION'
  | 'SOURCE_COMMIT'
  | 'PULL_REQUEST'
  | 'CI_WORKFLOW'
  | 'BUILD_ARTIFACT'
  | 'RUNTIME_CHECK'
  | 'AI_EVALUATION'
  | 'HUMAN_DECISION'
  | 'AUDIT_EVENT';

export interface EvidenceGraphNode {
  id: string;
  type: EvidenceGraphNodeType;
  label: string;
  hash: string;
  status: PassportVerificationStatus;
  metadata: Record<string, unknown>;
}

export interface EvidenceGraphEdge {
  fromId: string;
  toId: string;
  relationship: string;
  isValid: boolean;
}

export interface EvidenceGraph {
  nodes: EvidenceGraphNode[];
  edges: EvidenceGraphEdge[];
  graphIntegrityValid: boolean;
}

export interface EvidencePassport {
  id: string;
  identity: EvidencePassportIdentity;
  sourceIdentity: EvidencePassportSourceIdentity;
  ciCd: EvidencePassportCiCd;
  buildProvenance: EvidencePassportProvenance;
  runtimeValidation: EvidencePassportRuntime;
  criteriaMapping: CriterionEvidenceMappingItem[];
  criteriaSummary: {
    total: number;
    verified: number;
    failed: number;
    insufficient: number;
    conflicting: number;
  };
  graph: EvidenceGraph;
  aiSummary: {
    evidenceAgent?: {
      model: string;
      isMock: boolean;
      coverageSummary: string;
      missingProof: string[];
    };
    riskAgent?: {
      model: string;
      isMock: boolean;
      overallRisk: string;
      promptInjectionDetected: boolean;
      flags: string[];
    };
    reviewSynthesizer?: {
      model: string;
      recommendation: string;
      advisoryOnly: true;
      disagreementSummary: string[];
    };
  };
  settlementAuditTrace: {
    permittedAmountCents: number;
    gateBlocked: boolean;
    blockingReasons: string[];
    humanReviewRequired: boolean;
    humanApproval: {
      decision?: string;
      approvedAmountCents?: number;
      decidedBy?: string;
      decidedAt?: string;
    } | null;
    auditEventReferences: string[];
  };
  passportDigestSha256: string;
  isCryptographicallyValid: boolean;
}

export type DisputePackStatus =
  | 'INITIALIZED'
  | 'COMPLETE'
  | 'INCOMPLETE_EVIDENCE'
  | 'CORRUPTED_INTEGRITY';

export type DisputeTimelineEventCategory =
  | 'CONTRACT_MILESTONE'
  | 'SUBMISSION'
  | 'VERIFICATION'
  | 'AI_ADVISORY'
  | 'SETTLEMENT_POLICY'
  | 'HUMAN_DECISION'
  | 'PAYMENT'
  | 'AUDIT_ANCHOR'
  | 'DISPUTE';

export interface DisputeTimelineEvent {
  id: string;
  seq?: number;
  timestamp: string;
  category: DisputeTimelineEventCategory;
  action: string;
  actorId: string;
  actorRole: string;
  summary: string;
  referenceId?: string;
  details?: Record<string, unknown>;
}

export interface DisputeEvidencePack {
  id: string;
  schemaVersion: 'mpai-dispute-pack-v1';
  contractId: string;
  milestoneId: string;
  disputeStatus: DisputePackStatus;

  contractSummary: {
    title: string;
    description: string;
    clientId: string;
    developerId: string;
    reviewerId: string;
    totalBudgetCents: number;
    currency: string;
    status: string;
    version: number;
  };

  milestoneSummary: {
    sequenceOrder: number;
    title: string;
    description: string;
    agreedAmountCents: number;
    deadlineIso: string;
    status: string;
    paymentStatus: string;
    acceptanceCriteria: AcceptanceCriterion[];
  };

  evidenceSubmissions: {
    totalSubmissions: number;
    latestSubmission: EvidenceSubmission | null;
    submissionHistory: Array<{
      id: string;
      attemptNumber: number;
      submittedAt: string;
      commitSha: string;
      branch: string;
      prUrl: string;
      prStatus: string;
      payloadSha256: string;
      ciStatus: string;
      securityFindingsCount: number;
    }>;
  };

  provenanceAndVerification: {
    provenanceStatus: string;
    commitVerified: boolean;
    commitSigner?: string | null;
    ciWorkflowValid: boolean;
    ciRunUrl?: string | null;
    provenanceRecordId?: string | null;
  };

  passportSummary: {
    available: boolean;
    passportId?: string;
    overallStatus?: string;
    passportDigestSha256?: string;
    isCryptographicallyValid?: boolean;
    criteriaSummary?: {
      total: number;
      verified: number;
      failed: number;
      insufficient: number;
      conflicting: number;
    };
    graphNodesCount?: number;
    graphEdgesCount?: number;
  };

  auditReplaySummary: {
    replayed: boolean;
    isCryptographicallyValid: boolean;
    isLogicallyConsistent: boolean;
    totalEventsInspected: number;
    replayStatus: string;
    findingsCount: number;
    findings: Array<{
      category: string;
      severity: string;
      code: string;
      message: string;
    }>;
  };

  aiAdvisoryAssessment: {
    available: boolean;
    isAdvisory: true; // MANDATORY INVARIANT: AI recommendations are strictly advisory
    advisoryDisclaimer: string;
    evidenceAgentFindings?: {
      model: string;
      verifiedCount: number;
      totalCount: number;
      missingEvidence: string[];
    };
    riskAgentFindings?: {
      model: string;
      overallRiskSeverity: string;
      promptInjectionDetected: boolean;
      suspiciousSignals: string[];
    };
    reviewSynthesizerRecommendation?: {
      model: string;
      recommendedOutcome: string;
      disagreements: string[];
      reasoning: string;
    };
  };

  settlementOutcome: {
    evaluated: boolean;
    permittedAmountCents: number;
    penaltyCents: number;
    gateBlocked: boolean;
    blockingReasons: string[];
    calculationTimestamp?: string;
  };

  humanApprovalHistory: {
    recorded: boolean;
    latestDecision?: string;
    approvedAmountCents?: number;
    reviewerId?: string;
    decidedAt?: string;
    justification?: string;
    isOverride?: boolean;
    allDecisions: Array<{
      id: string;
      decision: string;
      approvedAmountCents: number;
      reviewerId: string;
      decidedAt: string;
      justification: string;
    }>;
  };

  paymentLifecycleHistory: {
    recorded: boolean;
    latestStatus?: string;
    transactions: Array<{
      id: string;
      paypalOrderId: string | null;
      paypalAuthorizationId: string | null;
      paypalCaptureId: string | null;
      authorizedAmountCents: number;
      capturedAmountCents: number;
      currency: string;
      status: string;
      executionMode: string;
      updatedAt: string;
    }>;
  };

  timeline: DisputeTimelineEvent[];

  integrity: {
    packContentDigestSha256: string;
    auditEventReferences: string[];
    packDigestSha256: string;
    isCryptographicallyValid: boolean;
    generatedAt: string;
    generatedBy: string;
  };
}

export interface DisputePackSummary {
  id: string;
  contractId: string;
  milestoneId: string;
  schemaVersion: string;
  disputeStatus: DisputePackStatus;
  packDigestSha256: string;
  generatedBy: string;
  generatedAt: string;
  timelineEventCount: number;
  isCryptographicallyValid: boolean;
}

export interface DisputePackVerificationResult {
  packId: string;
  contractId: string;
  milestoneId: string;
  schemaVersion: string;
  disputeStatus: DisputePackStatus;
  storedDigest: string;
  computedDigest: string;
  isDigestValid: boolean;
  isAuditAnchored: boolean;
  auditAnchorEntryHash?: string;
  isPassportValid: boolean;
  isAuditReplayValid: boolean;
  verifiedAt: string;
}


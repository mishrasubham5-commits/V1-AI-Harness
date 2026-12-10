export type ProviderId = 'gemini' | 'openai' | 'anthropic';
export type VaultKeyId = ProviderId | 'tavily';
export type InternalVaultSlot = VaultKeyId | 'gmail_oauth' | 'gmail_imap';
export type WebSearchMode = 'auto' | 'on' | 'off';
export type ThemeMode = 'dark' | 'light';
export type WorkspaceView = 'chat' | 'daily-brief' | 'eval-lab' | 'knowledge' | 'usage' | 'apps' | 'settings';
export type TokenSource = 'reported' | 'unavailable';

export interface ModelOption {
  id: string;
  name: string;
  provider: ProviderId;
  description: string;
  supportsTools: boolean;
}

export interface EncryptedEnvelope {
  provider: InternalVaultSlot;
  iv: string;
  authTag: string;
  ciphertext: string;
  keyHint: string;
  status: 'connected' | 'invalid' | 'disconnected';
  errorMessage: string;
  updatedAt: string;
}

export interface EncryptedCredentialRecord extends EncryptedEnvelope {
  id?: string;
  ownerId: string;
}

export interface ConnectedAppRecord {
  ownerId: string;
  appId: 'gmail' | 'tavily';
  connected: boolean;
  accountLabel: string;
  authMethod: 'oauth' | 'app_password' | 'api_key' | 'none';
  permissionsScope: string;
  updatedAt?: unknown;
}

export interface KeyStatus {
  provider: VaultKeyId;
  status: 'connected' | 'invalid' | 'disconnected';
  keyHint: string;
  errorMessage: string;
  updatedAt: string;
  encryptedEnvelope?: EncryptedEnvelope;
}

export interface CitationItem {
  id: string;
  type: 'web' | 'document' | 'gmail';
  title: string;
  source: string;
}

export interface GmailEmailPreview {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  bodyText: string;
  isUnread: boolean;
}

export interface GmailConnectionStatus {
  connected: boolean;
  email: string;
  authMethod: 'oauth' | 'app_password' | 'none';
  hasOfflineRefresh?: boolean;
  scopes?: string[];
  errorMessage: string;
  updatedAt: string;
  encryptedEnvelope?: EncryptedEnvelope;
}

export interface MessageAttachment {
  id: string;
  name: string;
  fileType: 'pdf' | 'docx' | 'txt';
  sizeBytes: number;
  scope: 'temporary' | 'permanent';
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  provider: ProviderId | 'user';
  model: string;
  toolsUsed: string[];
  citations: CitationItem[];
  attachments: MessageAttachment[];
  tokenCount: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  tokenSource?: TokenSource;
  estimatedCostUsd?: number | null;
  estimatedCostInr?: number | null;
  costAvailable?: boolean;
  toolCallCount?: number;
  executedAtIso?: string;
  latencyMs: number;
  createdAt?: unknown;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  provider: ProviderId;
  model: string;
  summary: string;
  summaryUpToMessageCount: number;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  ownerId: string;
  aboutYou: string;
  communicationStyle: string;
  responseFormat: string;
  aiRole: string;
  additionalInstructions: string;
}

export type DocumentStatus = 'uploading' | 'processing' | 'indexed' | 'completed' | 'failed';

export interface DocumentRecord {
  id: string;
  ownerId: string;
  name: string;
  fileType: 'pdf' | 'docx' | 'txt';
  sizeBytes: number;
  scope: 'temporary' | 'permanent';
  conversationId: string;
  status: DocumentStatus;
  chunkCount: number;
  pageCount: number;
  errorMessage: string;
  storagePath?: string;
  indexMode?: 'gemini' | 'openai' | 'lexical';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DocumentChunkRecord {
  chunkId: string;
  ownerId?: string;
  documentId: string;
  documentName: string;
  scope: 'temporary' | 'permanent';
  conversationId: string;
  pageOrSection: string;
  text: string;
  embedding: number[];
  embeddingProvider: 'gemini' | 'openai' | 'lexical';
  createdAt?: unknown;
}

export interface BriefEmailReference {
  messageId: string;
  subject: string;
  from: string;
  date: string;
}

export interface BriefImportantEmail {
  title: string;
  summary: string;
  importance: 'high' | 'medium';
  requiredAction: string;
  deadline: string;
  reference: BriefEmailReference;
}

export interface BriefFinancialItem {
  kind: 'payment' | 'refund' | 'insurance' | 'subscription';
  merchant: string;
  amount: number;
  currency: string;
  dateLabel: string;
  statusNote: string;
  referenceId: string;
  duplicateCount: number;
  duplicateMessageIds: string[];
  reference: BriefEmailReference;
}

export interface BriefCurrencyTotals {
  currency: string;
  paymentsTotal: number;
  refundsTotal: number;
  insuranceTotal: number;
  subscriptionsTotal: number;
  netOutflow: number;
}

export interface BriefFinancialSection {
  disclaimer: string;
  payments: BriefFinancialItem[];
  refunds: BriefFinancialItem[];
  insurance: BriefFinancialItem[];
  subscriptions: BriefFinancialItem[];
  totalsByCurrency: BriefCurrencyTotals[];
  deduplicatedDuplicatesCount: number;
}

export interface BriefCareerItem {
  organization: string;
  roleOrTopic: string;
  summary: string;
  nextStep: string;
  reference: BriefEmailReference;
}

export interface BriefUpcomingEvent {
  title: string;
  whenLabel: string;
  category: 'deadline' | 'meeting' | 'renewal' | 'event';
  summary: string;
  reference: BriefEmailReference;
}

export interface BriefCategoryCount {
  category: string;
  count: number;
  unreadCount: number;
}

export interface BriefSkippedEmail {
  id: string;
  subject: string;
  from: string;
  date: string;
  reason: 'spam_or_trash' | 'otp_or_verification' | 'sensitive_security_code' | 'volume_cap' | 'empty_content';
  detail: string;
}

export interface DailyBriefReport {
  id: string;
  ownerId: string;
  briefDate: string;
  timezone: string;
  title: string;
  status: 'ready' | 'no_emails' | 'failed';
  kpis: {
    totalEmails: number;
    importantEmails: number;
    requiredActions: number;
    detectedPayments: number;
  };
  executiveSummary: string;
  importantEmails: BriefImportantEmail[];
  financialUpdates: BriefFinancialSection;
  careerOpportunities: BriefCareerItem[];
  upcomingEvents: BriefUpcomingEvent[];
  categories: BriefCategoryCount[];
  skippedEmails: BriefSkippedEmail[];
  skippedCount: number;
  emailsAnalysed: number;
  provider: ProviderId | 'system';
  model: string;
  executedAtIso: string;
  latencyMs: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  tokenCount: number;
  tokenSource: TokenSource;
  estimatedCostUsd?: number | null;
  estimatedCostInr?: number | null;
  costAvailable: boolean;
  summaryMarkdown: string;
  topics: string[];
  sourceCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BriefScheduleConfig {
  uid?: string;
  ownerId?: string;
  enabled: boolean;
  timeHHMM: string;
  timezone: string;
  recurringConsent: boolean;
  consentAtIso: string;
  defaultProvider: ProviderId;
  defaultModel: string;
  lastRunDate: string;
  lastStatus: 'idle' | 'ready' | 'no_emails' | 'failed';
  lastError: string;
  updatedAtIso?: string;
}

export type EvalProviderId = 'openai' | 'gemini';
export type EvalWinnerChoice = 'openai' | 'gemini' | 'tie' | 'none';
export type EvalCostStatus = 'known' | 'partial' | 'unavailable';

export type CrossEvalCriterionKey =
  | 'correctness'
  | 'relevance'
  | 'clarity'
  | 'completeness'
  | 'instruction_following';

export type CrossEvalCriterionStatus = 'scored' | 'uncertain' | 'unverifiable';

export interface CrossEvalCriterionResult {
  key: CrossEvalCriterionKey;
  label: 'Correctness' | 'Relevance' | 'Clarity' | 'Completeness' | 'Instruction following';
  status: CrossEvalCriterionStatus;
  score: number | null;
  note: string;
}

export interface EvaluationModelRun {
  provider: EvalProviderId;
  model: string;
  status: 'success' | 'error';
  responseText: string;
  errorMessage: string;
  executedAtIso: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  tokenCount: number;
  tokenSource: TokenSource;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costAvailable: boolean;
  wordCount: number;
}

export interface CrossModelReview {
  reviewerProvider: EvalProviderId;
  reviewerModel: string;
  targetProvider: EvalProviderId;
  targetModel: string;
  status: 'success' | 'error';
  errorMessage: string;
  executedAtIso: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  tokenSource: TokenSource;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costAvailable: boolean;
  criteria: CrossEvalCriterionResult[];
  overallScoreOutOf10: number | null;
  scoredCriteriaCount: number;
  unverifiableCriteriaCount: number;
  strengths: string[];
  weaknesses: string[];
  summary: string;
  assessmentNotice: string;
}

export interface CrossEvaluationBundle {
  executedAtIso: string;
  reviewOfOpenAi: CrossModelReview; // Performed by Gemini
  reviewOfGemini: CrossModelReview; // Performed by OpenAI
}

export interface EvaluationPerformanceSummary {
  fasterModel: EvalWinnerChoice;
  lowerCostModel: EvalWinnerChoice;
  moreTokenEfficientModel: EvalWinnerChoice;
  higherPeerReviewModel: EvalWinnerChoice;
  peerReviewComparable: boolean;
  peerReviewComparisonNote: string;
  openaiComparisonCostInr: number | null;
  openaiComparisonCostUsd: number | null;
  geminiComparisonCostInr: number | null;
  geminiComparisonCostUsd: number | null;
  comparisonCostInr: number | null;
  comparisonCostUsd: number | null;
  comparisonCostStatus: EvalCostStatus;
  geminiReviewCostInr: number | null;
  openaiReviewCostInr: number | null;
  crossEvalCostInr: number | null;
  crossEvalCostUsd: number | null;
  crossEvalCostStatus: EvalCostStatus;
  totalTokensConsumed: number | null;
  totalTokensPartial: boolean;
  totalCostInr: number | null;
  totalCostUsd: number | null;
  totalCostStatus: EvalCostStatus;
}

export interface EvaluationResult {
  id: string;
  ownerId: string;
  title: string;
  promptText: string;
  openaiRun: EvaluationModelRun;
  geminiRun: EvaluationModelRun;
  crossEvaluation: CrossEvaluationBundle | null;
  summary: EvaluationPerformanceSummary;
  executedAtIso: string;
  createdAtIso?: string;
  updatedAtIso?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsageLogRecord {
  id?: string;
  ownerId: string;
  action: 'chat' | 'document_upload' | 'gmail_sync' | 'web_search' | 'evaluation' | 'daily_brief';
  provider: 'gemini' | 'openai' | 'anthropic' | 'tavily' | 'gmail' | 'system';
  model: string;
  status: 'success' | 'error';
  tokenCount: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  tokenSource?: TokenSource;
  estimatedCostUsd?: number | null;
  estimatedCostInr?: number | null;
  costAvailable?: boolean;
  toolCallCount?: number;
  executedAtIso?: string;
  latencyMs: number;
  toolsUsed: string[];
  errorMessage: string;
  createdAt?: unknown;
}

export interface ServerConfigStatus {
  tavilyConfigured: boolean;
  persistentEncryptionSecret: boolean;
  envEncryptionSecretConfigured?: boolean;
  gmailConfigured: boolean;
  gmailStatus: string;
  gmailPublicOAuthEnabled?: boolean;
  gmailLiveAccessAllowed?: boolean;
  gmailAccessReason?: string;
  offlineOAuthConfigured?: boolean;
  schedulerConfigured?: boolean;
  gmailAppPasswordSupported?: boolean;
}

export type UsageFeature = 'chat' | 'daily_brief' | 'evaluation' | 'knowledge_base';

export type UsageOperation =
  | 'chat_completion'
  | 'history_summarization'
  | 'email_analysis'
  | 'web_research'
  | 'eval_comparison'
  | 'eval_cross_review'
  | 'document_embedding'
  | 'scanned_pdf_ocr';

export type UsageProviderId = ProviderId | 'tavily';
export type UsageCostStatus = 'known' | 'unavailable';
export type ExecutionCostStatus = 'known' | 'partial' | 'unavailable';
export type UsageExecutionStatus = 'success' | 'partial' | 'error' | 'no_emails';
export type UsageDashboardRange = 'today' | '7d' | '30d' | 'month' | 'all';

export interface PricingSnapshot {
  modelId: string;
  provider: UsageProviderId;
  kind: 'text' | 'embedding' | 'search';
  inputUsdPer1M: number | null;
  cachedInputUsdPer1M: number | null;
  cacheWriteUsdPer1M: number | null;
  outputUsdPer1M: number | null;
  embeddingUsdPer1M: number | null;
  usdPerCredit: number | null;
  effectiveDate: string;
  pricingSource: string;
}

export interface ModelPricingEntry extends PricingSnapshot {
  notes?: string;
}

export interface ExchangeRateSnapshot {
  base: 'USD';
  quote: 'INR';
  rate: number;
  effectiveDate: string;
  fetchedAtIso: string;
  source: 'env_override' | 'frankfurter_ecb_cached' | 'reference_fallback';
}

export interface ProviderInvocationRecord {
  invocationId: string;
  executionId: string;
  uid: string;
  feature: UsageFeature;
  operation: UsageOperation;
  provider: UsageProviderId;
  model: string;
  timestamp: string;
  durationMs: number;
  uncachedInputTokens: number | null;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  inputTokens: number | null;
  outputTokens: number | null;
  reasoningTokens: number;
  totalTokens: number | null;
  searchCredits: number | null;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  pricingSnapshot: PricingSnapshot | null;
  exchangeRateSnapshot: ExchangeRateSnapshot;
  executionStatus: 'success' | 'error';
  costStatus: UsageCostStatus;
  unavailableReason?: string;
}

export interface ExecutionUsageRecord {
  executionId: string;
  uid: string;
  feature: UsageFeature;
  title: string;
  executedAtIso: string;
  durationMs: number;
  executionStatus: UsageExecutionStatus;
  invocationIds: string[];
  invocationCount: number;
  reportedInputTokens: number | null;
  reportedOutputTokens: number | null;
  reportedTotalTokens: number | null;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  searchCredits: number;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costStatus: ExecutionCostStatus;
  unknownCostInvocationsCount: number;
  providers: UsageProviderId[];
  models: string[];
  operations: UsageOperation[];
}

export interface ReconciledSpendBucket {
  key: string;
  label: string;
  requestsCount: number;
  invocationsCount: number;
  knownCostInvocationsCount: number;
  unknownCostInvocationsCount: number;
  reportedTokens: number;
  searchCredits: number;
  estimatedCostUsd: number;
  estimatedCostInr: number;
}

export interface DailySpendPoint {
  date: string;
  label: string;
  requestsCount: number;
  invocationsCount: number;
  unknownCostInvocationsCount: number;
  reportedTokens: number;
  estimatedCostUsd: number;
  estimatedCostInr: number;
}

export interface ExecutionHistoryItem extends ExecutionUsageRecord {
  invocations: ProviderInvocationRecord[];
}

export interface UsageDashboardSummary {
  range: UsageDashboardRange;
  disclaimer: string;
  currency: 'INR';
  totalEstimatedCostInr: number;
  totalEstimatedCostUsd: number;
  totalRequests: number;
  totalInvocations: number;
  knownCostRequestsCount: number;
  unknownCostRequestsCount: number;
  knownCostInvocationsCount: number;
  unknownCostInvocationsCount: number;
  averageKnownCostPerRequestInr: number | null;
  averageKnownCostPerRequestUsd: number | null;
  totalReportedTokens: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCachedInputTokens: number;
  totalReasoningTokens: number;
  totalSearchCredits: number;
  dailySeries: DailySpendPoint[];
  byFeature: ReconciledSpendBucket[];
  byProvider: ReconciledSpendBucket[];
  byOperation: ReconciledSpendBucket[];
  recentExecutions: ExecutionHistoryItem[];
  activeExchangeRate: ExchangeRateSnapshot;
  pricingRegistry: ModelPricingEntry[];
}

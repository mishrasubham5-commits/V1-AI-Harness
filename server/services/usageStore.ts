import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getUsdToInrSnapshot,
  listPricingRegistryEntries,
  type CostStatus,
  type ExchangeRateSnapshot,
  type ModelPricingEntry,
  type PricingSnapshot,
  type UsageProviderId,
} from './pricingRegistry.ts';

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

export type UsageExecutionStatus = 'success' | 'partial' | 'error' | 'no_emails';
export type ExecutionCostStatus = 'known' | 'partial' | 'unavailable';
export type UsageDashboardRange = 'today' | '7d' | '30d' | 'month' | 'all';

export interface ProviderInvocationInput {
  invocationId?: string;
  feature: UsageFeature;
  operation: UsageOperation;
  provider: UsageProviderId;
  model: string;
  timestamp?: string;
  durationMs: number;
  uncachedInputTokens: number | null;
  cachedInputTokens?: number | null;
  cacheWriteTokens?: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  reasoningTokens?: number | null;
  totalTokens: number | null;
  searchCredits?: number | null;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  pricingSnapshot: PricingSnapshot | null;
  exchangeRateSnapshot: ExchangeRateSnapshot;
  executionStatus: 'success' | 'error';
  costStatus: CostStatus;
  unavailableReason?: string;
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
  costStatus: CostStatus;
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
  date: string; // YYYY-MM-DD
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

interface UserUsageLedger {
  uid: string;
  executions: Record<string, ExecutionUsageRecord>;
  invocations: Record<string, ProviderInvocationRecord>;
}

const USAGE_DIR = path.resolve(process.cwd(), 'data', 'usage');
const MAX_EXECUTIONS_PER_USER = 500;
const MAX_INVOCATIONS_PER_USER = 2500;

export const USAGE_ESTIMATE_DISCLAIMER =
  'All INR and USD figures are estimated API costs calculated from provider-reported usage metadata and stored pricing/FX snapshots — not official provider invoices.';

const FEATURE_LABELS: Record<UsageFeature, string> = {
  chat: 'AI Chat',
  daily_brief: 'Daily Brief',
  evaluation: 'AI Evaluation Lab',
  knowledge_base: 'Knowledge Base',
};

const PROVIDER_LABELS: Record<UsageProviderId, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic Claude',
  tavily: 'Tavily Web Search',
};

const OPERATION_LABELS: Record<UsageOperation, string> = {
  chat_completion: 'Chat Completion',
  history_summarization: 'History Summarization',
  email_analysis: 'Email Analysis',
  web_research: 'Web Research',
  eval_comparison: 'Model Comparison',
  eval_cross_review: 'Cross-Model Peer Review',
  document_embedding: 'Document Embedding',
  scanned_pdf_ocr: 'Scanned PDF OCR',
};

function validateUid(uid: string): void {
  if (!/^[a-zA-Z0-9_\-]+$/.test(uid) || uid.length > 128) {
    throw new Error('Invalid user identifier.');
  }
}

function resolveUserUsageFile(uid: string): string {
  validateUid(uid);
  if (!fs.existsSync(USAGE_DIR)) {
    fs.mkdirSync(USAGE_DIR, { recursive: true, mode: 0o700 });
  }
  const resolved = path.resolve(USAGE_DIR, `${uid}.json`);
  if (!resolved.startsWith(USAGE_DIR + path.sep)) {
    throw new Error('Invalid usage store path.');
  }
  return resolved;
}

function readUserLedger(uid: string): UserUsageLedger {
  const filePath = resolveUserUsageFile(uid);
  if (!fs.existsSync(filePath)) {
    return { uid, executions: {}, invocations: {} };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<UserUsageLedger>;
    return {
      uid,
      executions: parsed.executions && typeof parsed.executions === 'object' ? parsed.executions : {},
      invocations: parsed.invocations && typeof parsed.invocations === 'object' ? parsed.invocations : {},
    };
  } catch {
    return { uid, executions: {}, invocations: {} };
  }
}

function writeUserLedger(ledger: UserUsageLedger): void {
  const filePath = resolveUserUsageFile(ledger.uid);
  const executionEntries = Object.values(ledger.executions)
    .sort((a, b) => b.executedAtIso.localeCompare(a.executedAtIso))
    .slice(0, MAX_EXECUTIONS_PER_USER);

  const retainedExecIds = new Set(executionEntries.map((e) => e.executionId));
  const nextExecutions: Record<string, ExecutionUsageRecord> = {};
  for (const ex of executionEntries) {
    nextExecutions[ex.executionId] = ex;
  }

  const nextInvocations: Record<string, ProviderInvocationRecord> = {};
  const retainedInvocations = Object.values(ledger.invocations)
    .filter((inv) => retainedExecIds.has(inv.executionId))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_INVOCATIONS_PER_USER);

  for (const inv of retainedInvocations) {
    nextInvocations[inv.invocationId] = inv;
  }

  const normalizedLedger: UserUsageLedger = {
    uid: ledger.uid,
    executions: nextExecutions,
    invocations: nextInvocations,
  };

  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(normalizedLedger, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function roundUsd(value: number): number {
  return Number(value.toFixed(10));
}

function roundInr(value: number): number {
  return Number(value.toFixed(8));
}

function rebuildExecutionFromInvocations(params: {
  uid: string;
  executionId: string;
  feature: UsageFeature;
  title: string;
  executedAtIso: string;
  durationMs: number;
  executionStatus: UsageExecutionStatus;
  invocations: ProviderInvocationRecord[];
}): ExecutionUsageRecord {
  const { uid, executionId, feature, title, executedAtIso, durationMs, executionStatus, invocations } = params;

  let hasAnyInput = false;
  let hasAnyOutput = false;
  let hasAnyTotal = false;
  let sumInput = 0;
  let sumOutput = 0;
  let sumTotal = 0;
  let sumCached = 0;
  let sumCacheWrite = 0;
  let sumReasoning = 0;
  let sumCredits = 0;

  let knownCostUsd = 0;
  let knownCostInr = 0;
  let knownCostCount = 0;
  let unknownCostCount = 0;

  const providerSet = new Set<UsageProviderId>();
  const modelSet = new Set<string>();
  const operationSet = new Set<UsageOperation>();
  const invocationIds: string[] = [];

  for (const inv of invocations) {
    invocationIds.push(inv.invocationId);
    providerSet.add(inv.provider);
    if (inv.model) modelSet.add(inv.model);
    operationSet.add(inv.operation);

    if (typeof inv.inputTokens === 'number') {
      hasAnyInput = true;
      sumInput += inv.inputTokens;
    }
    if (typeof inv.outputTokens === 'number') {
      hasAnyOutput = true;
      sumOutput += inv.outputTokens;
    }
    const invTotal =
      typeof inv.totalTokens === 'number'
        ? inv.totalTokens
        : typeof inv.inputTokens === 'number' && typeof inv.outputTokens === 'number'
          ? inv.inputTokens + inv.outputTokens
          : null;
    if (invTotal !== null) {
      hasAnyTotal = true;
      sumTotal += invTotal;
    }

    sumCached += inv.cachedInputTokens || 0;
    sumCacheWrite += inv.cacheWriteTokens || 0;
    sumReasoning += inv.reasoningTokens || 0;
    sumCredits += typeof inv.searchCredits === 'number' ? inv.searchCredits : 0;

    if (inv.costStatus === 'known' && typeof inv.estimatedCostInr === 'number' && typeof inv.estimatedCostUsd === 'number') {
      knownCostCount++;
      knownCostUsd += inv.estimatedCostUsd;
      knownCostInr += inv.estimatedCostInr;
    } else {
      unknownCostCount++;
    }
  }

  let costStatus: ExecutionCostStatus = 'unavailable';
  if (invocations.length > 0 && unknownCostCount === 0 && knownCostCount > 0) {
    costStatus = 'known';
  } else if (knownCostCount > 0 && unknownCostCount > 0) {
    costStatus = 'partial';
  }

  return {
    executionId,
    uid,
    feature,
    title: title.trim().slice(0, 180) || FEATURE_LABELS[feature],
    executedAtIso,
    durationMs: Math.max(0, Math.round(durationMs)),
    executionStatus,
    invocationIds,
    invocationCount: invocations.length,
    reportedInputTokens: hasAnyInput ? sumInput : null,
    reportedOutputTokens: hasAnyOutput ? sumOutput : null,
    reportedTotalTokens: hasAnyTotal ? sumTotal : null,
    cachedInputTokens: sumCached,
    cacheWriteTokens: sumCacheWrite,
    reasoningTokens: sumReasoning,
    searchCredits: sumCredits,
    estimatedCostUsd: knownCostCount > 0 ? roundUsd(knownCostUsd) : null,
    estimatedCostInr: knownCostCount > 0 ? roundInr(knownCostInr) : null,
    costStatus,
    unknownCostInvocationsCount: unknownCostCount,
    providers: Array.from(providerSet),
    models: Array.from(modelSet),
    operations: Array.from(operationSet),
  };
}

/**
 * Records an authoritative parent execution and its deduplicated child provider invocations.
 * Calling this repeatedly with the same executionId / invocationId will never double count.
 * Persisted pricingSnapshot and exchangeRateSnapshot remain immutable once saved.
 */
export function recordUsageExecution(params: {
  uid: string;
  executionId: string;
  feature: UsageFeature;
  title: string;
  executedAtIso?: string;
  durationMs: number;
  executionStatus: UsageExecutionStatus;
  invocations: ProviderInvocationInput[];
}): ExecutionUsageRecord {
  validateUid(params.uid);
  const ledger = readUserLedger(params.uid);
  const existingExec = ledger.executions[params.executionId];
  const executedAtIso = existingExec?.executedAtIso || params.executedAtIso || new Date().toISOString();

  for (let i = 0; i < params.invocations.length; i++) {
    const rawInv = params.invocations[i];
    const invocationId =
      rawInv.invocationId?.trim() ||
      `${params.executionId}::inv_${i}_${rawInv.provider}_${rawInv.operation}`;

    // Preserve previously stored immutable snapshot/cost if invocation already exists
    if (ledger.invocations[invocationId]) {
      continue;
    }

    const record: ProviderInvocationRecord = {
      invocationId,
      executionId: params.executionId,
      uid: params.uid,
      feature: rawInv.feature,
      operation: rawInv.operation,
      provider: rawInv.provider,
      model: rawInv.model,
      timestamp: rawInv.timestamp || executedAtIso,
      durationMs: Math.max(0, Math.round(rawInv.durationMs)),
      uncachedInputTokens: rawInv.uncachedInputTokens,
      cachedInputTokens: rawInv.cachedInputTokens ?? 0,
      cacheWriteTokens: rawInv.cacheWriteTokens ?? 0,
      inputTokens: rawInv.inputTokens,
      outputTokens: rawInv.outputTokens,
      reasoningTokens: rawInv.reasoningTokens ?? 0,
      totalTokens: rawInv.totalTokens,
      searchCredits: typeof rawInv.searchCredits === 'number' ? rawInv.searchCredits : null,
      estimatedCostUsd: rawInv.estimatedCostUsd,
      estimatedCostInr: rawInv.estimatedCostInr,
      pricingSnapshot: rawInv.pricingSnapshot ? { ...rawInv.pricingSnapshot } : null,
      exchangeRateSnapshot: { ...rawInv.exchangeRateSnapshot },
      executionStatus: rawInv.executionStatus,
      costStatus: rawInv.costStatus,
      ...(rawInv.unavailableReason ? { unavailableReason: rawInv.unavailableReason } : {}),
    };

    ledger.invocations[invocationId] = record;
  }

  const executionInvocations = Object.values(ledger.invocations).filter(
    (inv) => inv.executionId === params.executionId && inv.uid === params.uid
  );

  const aggregated = rebuildExecutionFromInvocations({
    uid: params.uid,
    executionId: params.executionId,
    feature: existingExec?.feature ?? params.feature,
    title: existingExec?.title ?? params.title,
    executedAtIso,
    durationMs: existingExec ? Math.max(existingExec.durationMs, params.durationMs) : params.durationMs,
    executionStatus: params.executionStatus,
    invocations: executionInvocations,
  });

  ledger.executions[params.executionId] = aggregated;
  writeUserLedger(ledger);
  return aggregated;
}

export function createExecutionId(prefix = 'exec'): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

function getDateKeyInOffset(timestampMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(timestampMs - tzOffsetMinutes * 60_000);
  return shifted.toISOString().slice(0, 10);
}

function getRangeBounds(range: UsageDashboardRange, nowMs: number, tzOffsetMinutes: number): {
  startMs: number | null;
  endMs: number;
} {
  if (range === 'all') {
    return { startMs: null, endMs: nowMs };
  }

  const shiftedNow = new Date(nowMs - tzOffsetMinutes * 60_000);
  const year = shiftedNow.getUTCFullYear();
  const month = shiftedNow.getUTCMonth();
  const day = shiftedNow.getUTCDate();

  const startOfTodayShiftedMs = Date.UTC(year, month, day, 0, 0, 0, 0);
  const startOfTodayMs = startOfTodayShiftedMs + tzOffsetMinutes * 60_000;

  if (range === 'today') {
    return { startMs: startOfTodayMs, endMs: nowMs };
  }
  if (range === '7d') {
    return { startMs: startOfTodayMs - 6 * 24 * 60 * 60 * 1000, endMs: nowMs };
  }
  if (range === '30d') {
    return { startMs: startOfTodayMs - 29 * 24 * 60 * 60 * 1000, endMs: nowMs };
  }
  // 'month'
  const startOfMonthShiftedMs = Date.UTC(year, month, 1, 0, 0, 0, 0);
  return { startMs: startOfMonthShiftedMs + tzOffsetMinutes * 60_000, endMs: nowMs };
}

function formatShortDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function accumulateBucket(
  map: Map<string, ReconciledSpendBucket>,
  key: string,
  label: string,
  inv: ProviderInvocationRecord,
  isNewExecutionForKey: boolean
): void {
  let bucket = map.get(key);
  if (!bucket) {
    bucket = {
      key,
      label,
      requestsCount: 0,
      invocationsCount: 0,
      knownCostInvocationsCount: 0,
      unknownCostInvocationsCount: 0,
      reportedTokens: 0,
      searchCredits: 0,
      estimatedCostUsd: 0,
      estimatedCostInr: 0,
    };
    map.set(key, bucket);
  }

  if (isNewExecutionForKey) {
    bucket.requestsCount += 1;
  }
  bucket.invocationsCount += 1;
  bucket.reportedTokens += inv.totalTokens ?? 0;
  bucket.searchCredits += inv.searchCredits ?? 0;

  if (inv.costStatus === 'known' && typeof inv.estimatedCostInr === 'number' && typeof inv.estimatedCostUsd === 'number') {
    bucket.knownCostInvocationsCount += 1;
    bucket.estimatedCostUsd = roundUsd(bucket.estimatedCostUsd + inv.estimatedCostUsd);
    bucket.estimatedCostInr = roundInr(bucket.estimatedCostInr + inv.estimatedCostInr);
  } else {
    bucket.unknownCostInvocationsCount += 1;
  }
}

export async function getUsageDashboard(params: {
  uid: string;
  range?: UsageDashboardRange;
  tzOffsetMinutes?: number;
  nowMs?: number;
}): Promise<UsageDashboardSummary> {
  const range: UsageDashboardRange = params.range ?? '30d';
  const tzOffsetMinutes =
    typeof params.tzOffsetMinutes === 'number' &&
    Number.isFinite(params.tzOffsetMinutes) &&
    Math.abs(params.tzOffsetMinutes) <= 840
      ? params.tzOffsetMinutes
      : 0;
  const nowMs = params.nowMs ?? Date.now();

  const [ledger, activeExchangeRate] = await Promise.all([
    Promise.resolve(readUserLedger(params.uid)),
    getUsdToInrSnapshot(),
  ]);

  const { startMs, endMs } = getRangeBounds(range, nowMs, tzOffsetMinutes);

  const filteredExecutions = Object.values(ledger.executions)
    .filter((ex) => {
      if (ex.uid !== params.uid) return false;
      const ts = Date.parse(ex.executedAtIso);
      if (Number.isNaN(ts)) return false;
      if (startMs !== null && ts < startMs) return false;
      return ts <= endMs + 60_000;
    })
    .sort((a, b) => b.executedAtIso.localeCompare(a.executedAtIso));

  const filteredExecIds = new Set(filteredExecutions.map((e) => e.executionId));
  const execLookup = new Map(filteredExecutions.map((e) => [e.executionId, e]));

  // Only aggregate deduplicated invocations whose parent execution falls in range and belongs to this uid
  const filteredInvocations = Object.values(ledger.invocations)
    .filter((inv) => inv.uid === params.uid && filteredExecIds.has(inv.executionId))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const invocationsByExecution = new Map<string, ProviderInvocationRecord[]>();
  for (const inv of filteredInvocations) {
    const arr = invocationsByExecution.get(inv.executionId) ?? [];
    arr.push(inv);
    invocationsByExecution.set(inv.executionId, arr);
  }

  // Ensure canonical order of all 4 core features in breakdown
  const featureMap = new Map<string, ReconciledSpendBucket>();
  const coreFeatures: UsageFeature[] = ['chat', 'daily_brief', 'evaluation', 'knowledge_base'];
  for (const f of coreFeatures) {
    featureMap.set(f, {
      key: f,
      label: FEATURE_LABELS[f],
      requestsCount: 0,
      invocationsCount: 0,
      knownCostInvocationsCount: 0,
      unknownCostInvocationsCount: 0,
      reportedTokens: 0,
      searchCredits: 0,
      estimatedCostUsd: 0,
      estimatedCostInr: 0,
    });
  }

  const providerMap = new Map<string, ReconciledSpendBucket>();
  const operationMap = new Map<string, ReconciledSpendBucket>();
  const dailyMap = new Map<string, DailySpendPoint>();

  // Pre-seed continuous daily chart buckets for 7d / 30d / today
  if (range === 'today' || range === '7d' || range === '30d') {
    const daysCount = range === 'today' ? 1 : range === '7d' ? 7 : 30;
    for (let i = daysCount - 1; i >= 0; i--) {
      const dateKey = getDateKeyInOffset(nowMs - i * 24 * 60 * 60 * 1000, tzOffsetMinutes);
      dailyMap.set(dateKey, {
        date: dateKey,
        label: formatShortDateLabel(dateKey),
        requestsCount: 0,
        invocationsCount: 0,
        unknownCostInvocationsCount: 0,
        reportedTokens: 0,
        estimatedCostUsd: 0,
        estimatedCostInr: 0,
      });
    }
  }

  const seenExecFeature = new Set<string>();
  const seenExecProvider = new Set<string>();
  const seenExecOperation = new Set<string>();
  const seenExecDay = new Set<string>();

  let totalEstimatedCostInr = 0;
  let totalEstimatedCostUsd = 0;
  let knownCostInvocationsCount = 0;
  let unknownCostInvocationsCount = 0;
  let totalReportedTokens = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCachedInputTokens = 0;
  let totalReasoningTokens = 0;
  let totalSearchCredits = 0;

  for (const inv of filteredInvocations) {
    totalReportedTokens += inv.totalTokens ?? 0;
    totalInputTokens += inv.inputTokens ?? 0;
    totalOutputTokens += inv.outputTokens ?? 0;
    totalCachedInputTokens += inv.cachedInputTokens || 0;
    totalReasoningTokens += inv.reasoningTokens || 0;
    totalSearchCredits += inv.searchCredits ?? 0;

    if (inv.costStatus === 'known' && typeof inv.estimatedCostInr === 'number' && typeof inv.estimatedCostUsd === 'number') {
      knownCostInvocationsCount++;
      totalEstimatedCostInr = roundInr(totalEstimatedCostInr + inv.estimatedCostInr);
      totalEstimatedCostUsd = roundUsd(totalEstimatedCostUsd + inv.estimatedCostUsd);
    } else {
      unknownCostInvocationsCount++;
    }

    const efKey = `${inv.executionId}::${inv.feature}`;
    accumulateBucket(
      featureMap,
      inv.feature,
      FEATURE_LABELS[inv.feature] || inv.feature,
      inv,
      !seenExecFeature.has(efKey)
    );
    seenExecFeature.add(efKey);

    const epKey = `${inv.executionId}::${inv.provider}`;
    accumulateBucket(
      providerMap,
      inv.provider,
      PROVIDER_LABELS[inv.provider] || inv.provider,
      inv,
      !seenExecProvider.has(epKey)
    );
    seenExecProvider.add(epKey);

    const eoKey = `${inv.executionId}::${inv.operation}`;
    accumulateBucket(
      operationMap,
      inv.operation,
      OPERATION_LABELS[inv.operation] || inv.operation,
      inv,
      !seenExecOperation.has(eoKey)
    );
    seenExecOperation.add(eoKey);

    const parentExec = execLookup.get(inv.executionId);
    const ts = Date.parse(parentExec?.executedAtIso || inv.timestamp);
    const dateKey = Number.isNaN(ts)
      ? getDateKeyInOffset(nowMs, tzOffsetMinutes)
      : getDateKeyInOffset(ts, tzOffsetMinutes);

    let dayPoint = dailyMap.get(dateKey);
    if (!dayPoint) {
      dayPoint = {
        date: dateKey,
        label: formatShortDateLabel(dateKey),
        requestsCount: 0,
        invocationsCount: 0,
        unknownCostInvocationsCount: 0,
        reportedTokens: 0,
        estimatedCostUsd: 0,
        estimatedCostInr: 0,
      };
      dailyMap.set(dateKey, dayPoint);
    }

    const edKey = `${inv.executionId}::${dateKey}`;
    if (!seenExecDay.has(edKey)) {
      dayPoint.requestsCount += 1;
      seenExecDay.add(edKey);
    }
    dayPoint.invocationsCount += 1;
    dayPoint.reportedTokens += inv.totalTokens ?? 0;

    if (inv.costStatus === 'known' && typeof inv.estimatedCostInr === 'number' && typeof inv.estimatedCostUsd === 'number') {
      dayPoint.estimatedCostUsd = roundUsd(dayPoint.estimatedCostUsd + inv.estimatedCostUsd);
      dayPoint.estimatedCostInr = roundInr(dayPoint.estimatedCostInr + inv.estimatedCostInr);
    } else {
      dayPoint.unknownCostInvocationsCount += 1;
    }
  }

  let knownCostRequestsCount = 0;
  let unknownCostRequestsCount = 0;
  let fullyKnownExecutionsInr = 0;
  let fullyKnownExecutionsUsd = 0;

  for (const ex of filteredExecutions) {
    if (ex.costStatus === 'known' && typeof ex.estimatedCostInr === 'number' && typeof ex.estimatedCostUsd === 'number') {
      knownCostRequestsCount++;
      fullyKnownExecutionsInr += ex.estimatedCostInr;
      fullyKnownExecutionsUsd += ex.estimatedCostUsd;
    } else {
      unknownCostRequestsCount++;
    }
  }

  const averageKnownCostPerRequestInr =
    knownCostRequestsCount > 0 ? roundInr(fullyKnownExecutionsInr / knownCostRequestsCount) : null;
  const averageKnownCostPerRequestUsd =
    knownCostRequestsCount > 0 ? roundUsd(fullyKnownExecutionsUsd / knownCostRequestsCount) : null;

  const recentExecutions: ExecutionHistoryItem[] = filteredExecutions.slice(0, 50).map((ex) => ({
    ...ex,
    invocations: (invocationsByExecution.get(ex.executionId) ?? []).sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp)
    ),
  }));

  return {
    range,
    disclaimer: USAGE_ESTIMATE_DISCLAIMER,
    currency: 'INR',
    totalEstimatedCostInr,
    totalEstimatedCostUsd,
    totalRequests: filteredExecutions.length,
    totalInvocations: filteredInvocations.length,
    knownCostRequestsCount,
    unknownCostRequestsCount,
    knownCostInvocationsCount,
    unknownCostInvocationsCount,
    averageKnownCostPerRequestInr,
    averageKnownCostPerRequestUsd,
    totalReportedTokens,
    totalInputTokens,
    totalOutputTokens,
    totalCachedInputTokens,
    totalReasoningTokens,
    totalSearchCredits,
    dailySeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    byFeature: Array.from(featureMap.values()),
    byProvider: Array.from(providerMap.values()).sort((a, b) => b.estimatedCostInr - a.estimatedCostInr),
    byOperation: Array.from(operationMap.values()).sort((a, b) => b.estimatedCostInr - a.estimatedCostInr),
    recentExecutions,
    activeExchangeRate,
    pricingRegistry: listPricingRegistryEntries(),
  };
}

export function deleteUserUsageStore(uid: string): void {
  const filePath = resolveUserUsageFile(uid);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

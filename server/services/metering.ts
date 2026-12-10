import type { ProviderId } from '../config/models.ts';
import {
  calculateEmbeddingInvocationCost,
  calculateLlmInvocationCost,
  calculateSearchInvocationCost,
  getUsdToInrRate,
  getUsdToInrSnapshot,
  getUsdToInrSnapshotSync,
  lookupModelPricingEntry,
  type CostCalculationResult,
  type ExchangeRateSnapshot,
  type PricingSnapshot,
  type UsageProviderId,
} from './pricingRegistry.ts';
import {
  createExecutionId,
  type ProviderInvocationInput,
  type UsageFeature,
  type UsageOperation,
} from './usageStore.ts';

export { getUsdToInrRate, getUsdToInrSnapshot };

export function lookupModelPricing(modelId: string): { input: number; output: number } | null {
  const entry = lookupModelPricingEntry(modelId);
  if (!entry || entry.inputUsdPer1M === null || entry.outputUsdPer1M === null) {
    return null;
  }
  return { input: entry.inputUsdPer1M, output: entry.outputUsdPer1M };
}

export interface InvocationRecord {
  invocationId: string;
  kind: 'llm' | 'summarization' | 'embedding' | 'tool';
  operation: UsageOperation;
  provider: UsageProviderId | 'local';
  name: string;
  model: string;
  timestamp: string;
  uncachedInputTokens: number | null;
  cachedInputTokens: number | null;
  cacheWriteTokens: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  reasoningTokens: number | null;
  totalTokens: number | null;
  searchCredits: number | null;
  latencyMs: number;
  status: 'success' | 'error';
}

export type TokenSource = 'reported' | 'unavailable';

export interface ExecutionMetadata {
  executionId: string;
  provider: ProviderId;
  model: string;
  executedAtIso: string;
  latencyMs: number;
  inputTokens: number | null;
  uncachedInputTokens: number | null;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  outputTokens: number | null;
  reasoningTokens: number;
  totalTokens: number | null;
  searchCredits: number;
  tokenSource: TokenSource;
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costAvailable: boolean;
  pricingSnapshot: PricingSnapshot | null;
  exchangeRateSnapshot: ExchangeRateSnapshot;
  toolsUsed: string[];
  toolCallCount: number;
  providerRounds: number;
  invocations: InvocationRecord[];
}

export function estimateCostFromTokens(params: {
  model: string;
  inputTokens: number | null;
  uncachedInputTokens?: number | null;
  cachedInputTokens?: number | null;
  cacheWriteTokens?: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  fxSnapshot?: ExchangeRateSnapshot;
}): {
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costAvailable: boolean;
  pricingSnapshot: PricingSnapshot | null;
  exchangeRateSnapshot: ExchangeRateSnapshot;
} {
  const cached =
    typeof params.cachedInputTokens === 'number' && Number.isFinite(params.cachedInputTokens)
      ? Math.max(0, params.cachedInputTokens)
      : 0;
  const cacheWrite =
    typeof params.cacheWriteTokens === 'number' && Number.isFinite(params.cacheWriteTokens)
      ? Math.max(0, params.cacheWriteTokens)
      : 0;

  const uncached =
    params.uncachedInputTokens !== undefined
      ? params.uncachedInputTokens
      : params.inputTokens !== null
        ? Math.max(0, params.inputTokens - cached - cacheWrite)
        : null;

  const result = calculateLlmInvocationCost({
    model: params.model,
    uncachedInputTokens: uncached,
    cachedInputTokens: cached,
    cacheWriteTokens: cacheWrite,
    outputTokens: params.outputTokens,
    fxSnapshot: params.fxSnapshot,
  });

  return {
    estimatedCostUsd: result.estimatedCostUsd,
    estimatedCostInr: result.estimatedCostInr,
    costAvailable: result.costAvailable,
    pricingSnapshot: result.pricingSnapshot,
    exchangeRateSnapshot: result.exchangeRateSnapshot,
  };
}

export function createExecutionMeter(
  provider: ProviderId,
  model: string,
  options?: { executionId?: string; fxSnapshot?: ExchangeRateSnapshot }
) {
  const startMs = Date.now();
  const executionId = options?.executionId || createExecutionId('exec');
  const invocations: InvocationRecord[] = [];
  const toolsUsed = new Set<string>();
  let toolCallCount = 0;
  let providerRounds = 0;

  function computeInvocationCost(
    inv: InvocationRecord,
    fxSnapshot: ExchangeRateSnapshot
  ): CostCalculationResult | null {
    if (inv.kind === 'llm' || inv.kind === 'summarization') {
      const cached = inv.cachedInputTokens ?? 0;
      const cacheWrite = inv.cacheWriteTokens ?? 0;
      const uncached =
        inv.uncachedInputTokens !== null
          ? inv.uncachedInputTokens
          : inv.inputTokens !== null
            ? Math.max(0, inv.inputTokens - cached - cacheWrite)
            : null;
      return calculateLlmInvocationCost({
        model: inv.model,
        uncachedInputTokens: uncached,
        cachedInputTokens: cached,
        cacheWriteTokens: cacheWrite,
        outputTokens: inv.outputTokens,
        fxSnapshot,
      });
    }
    if (inv.kind === 'embedding') {
      return calculateEmbeddingInvocationCost({
        model: inv.model,
        inputTokens: inv.inputTokens,
        fxSnapshot,
      });
    }
    if (inv.provider === 'tavily' && typeof inv.searchCredits === 'number' && inv.searchCredits > 0) {
      return calculateSearchInvocationCost({
        searchCredits: inv.searchCredits,
        fxSnapshot,
      });
    }
    return null;
  }

  return {
    executionId,

    recordLlmCall(entry: {
      kind: 'llm' | 'summarization';
      operation?: UsageOperation;
      provider?: ProviderId;
      model?: string;
      name: string;
      inputTokens: number | null;
      uncachedInputTokens?: number | null;
      cachedInputTokens?: number | null;
      cacheWriteTokens?: number | null;
      outputTokens: number | null;
      reasoningTokens?: number | null;
      totalTokens: number | null;
      latencyMs: number;
      status: 'success' | 'error';
    }) {
      if (entry.kind === 'llm') {
        providerRounds++;
      }
      const idx = invocations.length;
      const invProvider = entry.provider ?? provider;
      const invModel = entry.model ?? model;
      invocations.push({
        invocationId: `${executionId}::${entry.kind}_${idx}`,
        kind: entry.kind,
        operation:
          entry.operation ??
          (entry.kind === 'summarization' ? 'history_summarization' : 'chat_completion'),
        provider: invProvider,
        name: entry.name,
        model: invModel,
        timestamp: new Date().toISOString(),
        uncachedInputTokens: entry.uncachedInputTokens ?? null,
        cachedInputTokens: entry.cachedInputTokens ?? null,
        cacheWriteTokens: entry.cacheWriteTokens ?? null,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        reasoningTokens: entry.reasoningTokens ?? null,
        totalTokens: entry.totalTokens,
        searchCredits: null,
        latencyMs: entry.latencyMs,
        status: entry.status,
      });
    },

    recordEmbeddingCall(entry: {
      provider: ProviderId;
      model: string;
      operation?: UsageOperation;
      inputTokens: number | null;
      totalTokens: number | null;
      latencyMs: number;
      status: 'success' | 'error';
    }) {
      const idx = invocations.length;
      invocations.push({
        invocationId: `${executionId}::emb_${idx}`,
        kind: 'embedding',
        operation: entry.operation ?? 'document_embedding',
        provider: entry.provider,
        name: `${entry.provider}:${entry.model}`,
        model: entry.model,
        timestamp: new Date().toISOString(),
        uncachedInputTokens: entry.inputTokens,
        cachedInputTokens: 0,
        cacheWriteTokens: 0,
        inputTokens: entry.inputTokens,
        outputTokens: 0,
        reasoningTokens: 0,
        totalTokens: entry.totalTokens,
        searchCredits: null,
        latencyMs: entry.latencyMs,
        status: entry.status,
      });
    },

    recordToolCall(entry: {
      toolLabel: string;
      toolName: string;
      latencyMs: number;
      status: 'success' | 'error';
      searchCredits?: number | null;
    }) {
      toolCallCount++;
      if (entry.toolLabel) {
        toolsUsed.add(entry.toolLabel);
      }
      const idx = invocations.length;
      const isTavily = entry.toolName === 'search_web';
      invocations.push({
        invocationId: `${executionId}::tool_${idx}`,
        kind: 'tool',
        operation: isTavily
          ? 'web_research'
          : entry.toolName === 'search_gmail'
            ? 'email_analysis'
            : 'document_embedding',
        provider: isTavily ? 'tavily' : 'local',
        name: entry.toolName,
        model: isTavily ? 'tavily-search' : entry.toolName,
        timestamp: new Date().toISOString(),
        uncachedInputTokens: null,
        cachedInputTokens: null,
        cacheWriteTokens: null,
        inputTokens: null,
        outputTokens: null,
        reasoningTokens: null,
        totalTokens: null,
        searchCredits: isTavily && typeof entry.searchCredits === 'number' ? entry.searchCredits : null,
        latencyMs: entry.latencyMs,
        status: entry.status,
      });
    },

    markToolLabel(label: string) {
      if (label) toolsUsed.add(label);
    },

    buildPersistenceRecords(
      feature: UsageFeature,
      fxSnapshot?: ExchangeRateSnapshot
    ): ProviderInvocationInput[] {
      const fx = fxSnapshot ?? options?.fxSnapshot ?? getUsdToInrSnapshotSync();
      const result: ProviderInvocationInput[] = [];

      for (const inv of invocations) {
        const isBillableTavily = inv.provider === 'tavily' && (inv.searchCredits ?? 0) > 0;
        const isBillableCall =
          inv.kind === 'llm' ||
          inv.kind === 'summarization' ||
          inv.kind === 'embedding' ||
          isBillableTavily;

        if (!isBillableCall) {
          continue;
        }

        const cost = computeInvocationCost(inv, fx);
        result.push({
          invocationId: inv.invocationId,
          feature,
          operation: inv.operation,
          provider: inv.provider === 'local' ? provider : inv.provider,
          model: inv.model,
          timestamp: inv.timestamp,
          durationMs: inv.latencyMs,
          uncachedInputTokens: inv.uncachedInputTokens,
          cachedInputTokens: inv.cachedInputTokens ?? 0,
          cacheWriteTokens: inv.cacheWriteTokens ?? 0,
          inputTokens: inv.inputTokens,
          outputTokens: inv.outputTokens,
          reasoningTokens: inv.reasoningTokens ?? 0,
          totalTokens: inv.totalTokens,
          searchCredits: inv.searchCredits,
          estimatedCostUsd: cost?.estimatedCostUsd ?? null,
          estimatedCostInr: cost?.estimatedCostInr ?? null,
          pricingSnapshot: cost?.pricingSnapshot ?? null,
          exchangeRateSnapshot: fx,
          executionStatus: inv.status,
          costStatus: cost?.costStatus ?? 'unavailable',
          unavailableReason: cost?.unavailableReason,
        });
      }

      return result;
    },

    finalize(fxSnapshotOverride?: ExchangeRateSnapshot): ExecutionMetadata {
      const fx = fxSnapshotOverride ?? options?.fxSnapshot ?? getUsdToInrSnapshotSync();
      const latencyMs = Math.max(0, Date.now() - startMs);
      const tokenInvocations = invocations.filter(
        (i) => i.kind === 'llm' || i.kind === 'summarization' || i.kind === 'embedding'
      );
      const primaryLlmInvocations = invocations.filter((i) => i.kind === 'llm');

      let hasReportedTotal = false;
      let hasReportedSplit = tokenInvocations.length > 0;
      let sumInput = 0;
      let sumUncached = 0;
      let sumCached = 0;
      let sumCacheWrite = 0;
      let sumOutput = 0;
      let sumReasoning = 0;
      let sumTotal = 0;
      let sumSearchCredits = 0;

      for (const inv of invocations) {
        if (typeof inv.searchCredits === 'number' && inv.searchCredits > 0) {
          sumSearchCredits += inv.searchCredits;
        }
      }

      for (const inv of tokenInvocations) {
        if (inv.inputTokens !== null && inv.outputTokens !== null) {
          sumInput += inv.inputTokens;
          const cached = inv.cachedInputTokens ?? 0;
          const cacheWrite = inv.cacheWriteTokens ?? 0;
          sumCached += cached;
          sumCacheWrite += cacheWrite;
          sumUncached +=
            inv.uncachedInputTokens !== null
              ? inv.uncachedInputTokens
              : Math.max(0, inv.inputTokens - cached - cacheWrite);
          sumOutput += inv.outputTokens;
          sumReasoning += inv.reasoningTokens ?? 0;
        } else {
          hasReportedSplit = false;
        }

        const invTotal =
          inv.totalTokens !== null
            ? inv.totalTokens
            : inv.inputTokens !== null && inv.outputTokens !== null
              ? inv.inputTokens + inv.outputTokens
              : null;

        if (invTotal !== null) {
          hasReportedTotal = true;
          sumTotal += invTotal;
        }
      }

      const inputTokens = hasReportedSplit ? sumInput : null;
      const uncachedInputTokens = hasReportedSplit ? sumUncached : null;
      const outputTokens = hasReportedSplit ? sumOutput : null;
      const totalTokens = hasReportedTotal ? sumTotal : null;
      const tokenSource: TokenSource = totalTokens !== null ? 'reported' : 'unavailable';

      // Aggregate per-invocation costs without double counting
      let knownUsd = 0;
      let knownInr = 0;
      let knownCostCount = 0;
      let primaryLlmUnavailable = primaryLlmInvocations.length === 0;
      let primaryPricingSnapshot: PricingSnapshot | null = null;

      for (const inv of invocations) {
        const cost = computeInvocationCost(inv, fx);
        if (!cost) continue;

        if (inv.kind === 'llm' && !primaryPricingSnapshot && cost.pricingSnapshot) {
          primaryPricingSnapshot = cost.pricingSnapshot;
        }

        if (inv.kind === 'llm') {
          if (cost.costAvailable) {
            primaryLlmUnavailable = false;
          } else {
            primaryLlmUnavailable = true;
          }
        }

        if (cost.costAvailable && cost.estimatedCostUsd !== null && cost.estimatedCostInr !== null) {
          knownCostCount++;
          knownUsd += cost.estimatedCostUsd;
          knownInr += cost.estimatedCostInr;
        }
      }

      const costAvailable = !primaryLlmUnavailable && knownCostCount > 0;

      return {
        executionId,
        provider,
        model,
        executedAtIso: new Date().toISOString(),
        latencyMs,
        inputTokens,
        uncachedInputTokens,
        cachedInputTokens: sumCached,
        cacheWriteTokens: sumCacheWrite,
        outputTokens,
        reasoningTokens: sumReasoning,
        totalTokens,
        searchCredits: sumSearchCredits,
        tokenSource,
        estimatedCostUsd: costAvailable ? Number(knownUsd.toFixed(10)) : null,
        estimatedCostInr: costAvailable ? Number(knownInr.toFixed(8)) : null,
        costAvailable,
        pricingSnapshot: primaryPricingSnapshot,
        exchangeRateSnapshot: fx,
        toolsUsed: Array.from(toolsUsed),
        toolCallCount,
        providerRounds,
        invocations,
      };
    },
  };
}

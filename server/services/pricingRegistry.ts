import fs from 'fs';
import path from 'path';
import type { ProviderId } from '../config/models.ts';

export type UsageProviderId = ProviderId | 'tavily';
export type PricingOperationKind = 'text' | 'embedding' | 'search';
export type CostStatus = 'known' | 'unavailable';

export interface ModelPricingEntry {
  modelId: string;
  provider: UsageProviderId;
  kind: PricingOperationKind;
  inputUsdPer1M: number | null;
  cachedInputUsdPer1M: number | null;
  cacheWriteUsdPer1M: number | null;
  outputUsdPer1M: number | null;
  embeddingUsdPer1M: number | null;
  usdPerCredit: number | null;
  effectiveDate: string;
  pricingSource: string;
  notes?: string;
}

export interface PricingSnapshot {
  modelId: string;
  provider: UsageProviderId;
  kind: PricingOperationKind;
  inputUsdPer1M: number | null;
  cachedInputUsdPer1M: number | null;
  cacheWriteUsdPer1M: number | null;
  outputUsdPer1M: number | null;
  embeddingUsdPer1M: number | null;
  usdPerCredit: number | null;
  effectiveDate: string;
  pricingSource: string;
}

export interface ExchangeRateSnapshot {
  base: 'USD';
  quote: 'INR';
  rate: number;
  effectiveDate: string;
  fetchedAtIso: string;
  source: 'env_override' | 'frankfurter_ecb_cached' | 'reference_fallback';
}

export interface CostCalculationResult {
  estimatedCostUsd: number | null;
  estimatedCostInr: number | null;
  costAvailable: boolean;
  costStatus: CostStatus;
  pricingSnapshot: PricingSnapshot | null;
  exchangeRateSnapshot: ExchangeRateSnapshot;
  unavailableReason?: string;
}

const DEFAULT_FALLBACK_USD_INR = 85.5;
const DEFAULT_FALLBACK_FX_DATE = '2025-05-01';
const FX_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FX_CACHE_FILE = path.resolve(process.cwd(), 'data', 'fx-cache.json');

const OPENAI_PRICING_SOURCE = 'https://openai.com/api/pricing/';
const GEMINI_PRICING_SOURCE = 'https://ai.google.dev/gemini-api/docs/pricing';
const ANTHROPIC_PRICING_SOURCE = 'https://docs.anthropic.com/en/docs/about-claude/pricing';
const TAVILY_PRICING_SOURCE = 'https://docs.tavily.com/documentation/api-credits';

/**
 * Configurable server-side pricing registry storing exact model identifiers,
 * USD rates per 1M tokens (or per Tavily credit), effective dates, and official pricing sources.
 */
const MODEL_PRICING_REGISTRY: Record<string, ModelPricingEntry> = {
  // OpenAI Chat & Reasoning Models (USD per 1M tokens)
  'gpt-4o': {
    modelId: 'gpt-4o',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 2.5,
    cachedInputUsdPer1M: 1.25,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 10.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2024-08-06',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'gpt-4o-mini': {
    modelId: 'gpt-4o-mini',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: 0.075,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2024-07-18',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'gpt-4.1': {
    modelId: 'gpt-4.1',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 2.0,
    cachedInputUsdPer1M: 0.5,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 8.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-14',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'gpt-4.1-mini': {
    modelId: 'gpt-4.1-mini',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 0.4,
    cachedInputUsdPer1M: 0.1,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 1.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-14',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'gpt-4.1-nano': {
    modelId: 'gpt-4.1-nano',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 0.1,
    cachedInputUsdPer1M: 0.025,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.4,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-14',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'o3-mini': {
    modelId: 'o3-mini',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 1.1,
    cachedInputUsdPer1M: 0.55,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 4.4,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-01-31',
    pricingSource: OPENAI_PRICING_SOURCE,
    notes: 'Reasoning tokens are billed as output tokens without double counting.',
  },
  'o4-mini': {
    modelId: 'o4-mini',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 1.1,
    cachedInputUsdPer1M: 0.275,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 4.4,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-16',
    pricingSource: OPENAI_PRICING_SOURCE,
    notes: 'Reasoning tokens are billed as output tokens without double counting.',
  },
  'text-embedding-3-small': {
    modelId: 'text-embedding-3-small',
    provider: 'openai',
    kind: 'embedding',
    inputUsdPer1M: 0.02,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: 0.02,
    usdPerCredit: null,
    effectiveDate: '2024-01-25',
    pricingSource: OPENAI_PRICING_SOURCE,
  },
  'text-embedding-3-large': {
    modelId: 'text-embedding-3-large',
    provider: 'openai',
    kind: 'embedding',
    inputUsdPer1M: 0.13,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: 0.13,
    usdPerCredit: null,
    effectiveDate: '2024-01-25',
    pricingSource: OPENAI_PRICING_SOURCE,
  },

  // Google Gemini Models (USD per 1M tokens)
  'gemini-4-hydrogen': {
    modelId: 'gemini-4-hydrogen',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: 0.0375,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2026-01-15',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-4-neon': {
    modelId: 'gemini-4-neon',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 1.25,
    cachedInputUsdPer1M: 0.3125,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 5.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2026-01-15',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-4-carbon': {
    modelId: 'gemini-4-carbon',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 2.5,
    cachedInputUsdPer1M: 0.625,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 10.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2026-01-15',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-3.1-flash-lite': {
    modelId: 'gemini-3.1-flash-lite',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 0.075,
    cachedInputUsdPer1M: 0.01875,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.3,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-12-01',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-2.5-flash': {
    modelId: 'gemini-2.5-flash',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: 0.0375,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-17',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-2.5-pro': {
    modelId: 'gemini-2.5-pro',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 1.25,
    cachedInputUsdPer1M: 0.3125,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 10.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-04-17',
    pricingSource: GEMINI_PRICING_SOURCE,
  },
  'gemini-embedding-2': {
    modelId: 'gemini-embedding-2',
    provider: 'gemini',
    kind: 'embedding',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: 0.15,
    usdPerCredit: null,
    effectiveDate: '2025-05-20',
    pricingSource: GEMINI_PRICING_SOURCE,
    notes: 'Cost calculated only when Gemini embedContent returns usageMetadata.',
  },
  'gemini-embedding-001': {
    modelId: 'gemini-embedding-001',
    provider: 'gemini',
    kind: 'embedding',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: 0.15,
    usdPerCredit: null,
    effectiveDate: '2025-03-07',
    pricingSource: GEMINI_PRICING_SOURCE,
    notes: 'Cost calculated only when Gemini embedContent returns usageMetadata.',
  },

  // Anthropic Claude Models (USD per 1M tokens)
  'claude-sonnet-4-20250514': {
    modelId: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 3.0,
    cachedInputUsdPer1M: 0.3,
    cacheWriteUsdPer1M: 3.75,
    outputUsdPer1M: 15.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-05-22',
    pricingSource: ANTHROPIC_PRICING_SOURCE,
  },
  'claude-3-7-sonnet-20250219': {
    modelId: 'claude-3-7-sonnet-20250219',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 3.0,
    cachedInputUsdPer1M: 0.3,
    cacheWriteUsdPer1M: 3.75,
    outputUsdPer1M: 15.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-02-24',
    pricingSource: ANTHROPIC_PRICING_SOURCE,
  },
  'claude-3-5-sonnet-20241022': {
    modelId: 'claude-3-5-sonnet-20241022',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 3.0,
    cachedInputUsdPer1M: 0.3,
    cacheWriteUsdPer1M: 3.75,
    outputUsdPer1M: 15.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2024-10-22',
    pricingSource: ANTHROPIC_PRICING_SOURCE,
  },
  'claude-3-5-haiku-20241022': {
    modelId: 'claude-3-5-haiku-20241022',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 0.8,
    cachedInputUsdPer1M: 0.08,
    cacheWriteUsdPer1M: 1.0,
    outputUsdPer1M: 4.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2024-11-04',
    pricingSource: ANTHROPIC_PRICING_SOURCE,
  },
  'claude-opus-4-20250514': {
    modelId: 'claude-opus-4-20250514',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 15.0,
    cachedInputUsdPer1M: 1.5,
    cacheWriteUsdPer1M: 18.75,
    outputUsdPer1M: 75.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-05-22',
    pricingSource: ANTHROPIC_PRICING_SOURCE,
  },
};

function resolveTavilyPricingEntry(): ModelPricingEntry {
  const raw = process.env.TAVILY_USD_PER_CREDIT?.trim().toLowerCase();
  let usdPerCredit: number | null = 0.008;
  let notes = 'Default Tavily Pay-As-You-Go reference rate ($0.008 per API credit). Configurable via TAVILY_USD_PER_CREDIT.';

  if (raw === 'unavailable' || raw === 'none' || raw === 'off' || raw === 'null') {
    usdPerCredit = null;
    notes = 'Monetary pricing disabled via TAVILY_USD_PER_CREDIT; credits are still tracked.';
  } else if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1) {
      usdPerCredit = parsed;
      notes = `Configured Tavily rate ($${parsed} per API credit) via TAVILY_USD_PER_CREDIT.`;
    }
  }

  return {
    modelId: 'tavily-search',
    provider: 'tavily',
    kind: 'search',
    inputUsdPer1M: null,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: null,
    usdPerCredit,
    effectiveDate: '2025-01-01',
    pricingSource: TAVILY_PRICING_SOURCE,
    notes,
  };
}

export function lookupModelPricingEntry(modelId: string): ModelPricingEntry | null {
  const normalized = modelId.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized === 'tavily-search' || normalized === 'tavily') {
    return resolveTavilyPricingEntry();
  }

  if (MODEL_PRICING_REGISTRY[normalized]) {
    return MODEL_PRICING_REGISTRY[normalized];
  }

  // Match dated snapshots against base prefix (e.g., gpt-4o-2024-11-20)
  for (const [key, entry] of Object.entries(MODEL_PRICING_REGISTRY)) {
    if (normalized.startsWith(`${key}-`)) {
      return entry;
    }
  }

  return null;
}

export function toPricingSnapshot(entry: ModelPricingEntry): PricingSnapshot {
  return {
    modelId: entry.modelId,
    provider: entry.provider,
    kind: entry.kind,
    inputUsdPer1M: entry.inputUsdPer1M,
    cachedInputUsdPer1M: entry.cachedInputUsdPer1M,
    cacheWriteUsdPer1M: entry.cacheWriteUsdPer1M,
    outputUsdPer1M: entry.outputUsdPer1M,
    embeddingUsdPer1M: entry.embeddingUsdPer1M,
    usdPerCredit: entry.usdPerCredit,
    effectiveDate: entry.effectiveDate,
    pricingSource: entry.pricingSource,
  };
}

export function listPricingRegistryEntries(): ModelPricingEntry[] {
  return [...Object.values(MODEL_PRICING_REGISTRY), resolveTavilyPricingEntry()];
}

let inMemoryFxCache: { snapshot: ExchangeRateSnapshot; cachedAtMs: number } | null = null;

function readDiskFxCache(): { snapshot: ExchangeRateSnapshot; cachedAtMs: number } | null {
  try {
    if (!fs.existsSync(FX_CACHE_FILE)) return null;
    const raw = fs.readFileSync(FX_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { snapshot?: ExchangeRateSnapshot; cachedAtMs?: number };
    if (
      parsed?.snapshot &&
      typeof parsed.snapshot.rate === 'number' &&
      parsed.snapshot.rate > 0 &&
      parsed.snapshot.rate < 500 &&
      typeof parsed.cachedAtMs === 'number'
    ) {
      return { snapshot: parsed.snapshot, cachedAtMs: parsed.cachedAtMs };
    }
  } catch {
    // Ignore malformed cache
  }
  return null;
}

function writeDiskFxCache(snapshot: ExchangeRateSnapshot, cachedAtMs: number): void {
  try {
    const dir = path.dirname(FX_CACHE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const tmp = `${FX_CACHE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ snapshot, cachedAtMs }, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, FX_CACHE_FILE);
  } catch {
    // Cache persistence failure should not abort requests
  }
}

function getEnvExchangeRateSnapshot(): ExchangeRateSnapshot | null {
  const parsed = Number(process.env.USD_TO_INR_RATE);
  if (Number.isFinite(parsed) && parsed > 0 && parsed < 500) {
    const configuredDate = process.env.USD_TO_INR_EFFECTIVE_DATE?.trim();
    const effectiveDate =
      configuredDate && /^\d{4}-\d{2}-\d{2}$/.test(configuredDate)
        ? configuredDate
        : new Date().toISOString().slice(0, 10);
    return {
      base: 'USD',
      quote: 'INR',
      rate: parsed,
      effectiveDate,
      fetchedAtIso: new Date().toISOString(),
      source: 'env_override',
    };
  }
  return null;
}

function getFallbackExchangeRateSnapshot(): ExchangeRateSnapshot {
  return {
    base: 'USD',
    quote: 'INR',
    rate: DEFAULT_FALLBACK_USD_INR,
    effectiveDate: DEFAULT_FALLBACK_FX_DATE,
    fetchedAtIso: new Date().toISOString(),
    source: 'reference_fallback',
  };
}

export function getUsdToInrSnapshotSync(): ExchangeRateSnapshot {
  const envSnap = getEnvExchangeRateSnapshot();
  if (envSnap) return envSnap;

  if (inMemoryFxCache && Date.now() - inMemoryFxCache.cachedAtMs < FX_CACHE_TTL_MS) {
    return inMemoryFxCache.snapshot;
  }

  const diskCache = readDiskFxCache();
  if (diskCache && Date.now() - diskCache.cachedAtMs < FX_CACHE_TTL_MS) {
    inMemoryFxCache = diskCache;
    return diskCache.snapshot;
  }

  return diskCache?.snapshot ?? getFallbackExchangeRateSnapshot();
}

export async function getUsdToInrSnapshot(): Promise<ExchangeRateSnapshot> {
  const envSnap = getEnvExchangeRateSnapshot();
  if (envSnap) return envSnap;

  const nowMs = Date.now();
  if (inMemoryFxCache && nowMs - inMemoryFxCache.cachedAtMs < FX_CACHE_TTL_MS) {
    return inMemoryFxCache.snapshot;
  }

  const diskCache = readDiskFxCache();
  if (diskCache && nowMs - diskCache.cachedAtMs < FX_CACHE_TTL_MS) {
    inMemoryFxCache = diskCache;
    return diskCache.snapshot;
  }

  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR', {
      method: 'GET',
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        date?: string;
        rates?: { INR?: number };
      };
      const rate = data.rates?.INR;
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 20 && rate < 500) {
        const snapshot: ExchangeRateSnapshot = {
          base: 'USD',
          quote: 'INR',
          rate,
          effectiveDate:
            typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
              ? data.date
              : new Date().toISOString().slice(0, 10),
          fetchedAtIso: new Date().toISOString(),
          source: 'frankfurter_ecb_cached',
        };
        inMemoryFxCache = { snapshot, cachedAtMs: nowMs };
        writeDiskFxCache(snapshot, nowMs);
        return snapshot;
      }
    }
  } catch {
    // Network timeout/offline fallback below
  }

  const fallback = diskCache?.snapshot ?? getFallbackExchangeRateSnapshot();
  inMemoryFxCache = { snapshot: fallback, cachedAtMs: nowMs - FX_CACHE_TTL_MS + 10 * 60 * 1000 };
  return fallback;
}

export function getUsdToInrRate(): number {
  return getUsdToInrSnapshotSync().rate;
}

function roundUsdPrecision(value: number): number {
  return Number(value.toFixed(10));
}

function roundInrPrecision(value: number): number {
  return Number(value.toFixed(8));
}

export function calculateLlmInvocationCost(params: {
  model: string;
  uncachedInputTokens: number | null;
  cachedInputTokens?: number | null;
  cacheWriteTokens?: number | null;
  outputTokens: number | null;
  fxSnapshot?: ExchangeRateSnapshot;
}): CostCalculationResult {
  const fx = params.fxSnapshot ?? getUsdToInrSnapshotSync();
  const entry = lookupModelPricingEntry(params.model);
  if (!entry || entry.inputUsdPer1M === null || entry.outputUsdPer1M === null) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: entry ? toPricingSnapshot(entry) : null,
      exchangeRateSnapshot: fx,
      unavailableReason: `No verified model pricing entry for "${params.model}".`,
    };
  }

  if (
    params.uncachedInputTokens === null ||
    params.outputTokens === null ||
    !Number.isFinite(params.uncachedInputTokens) ||
    !Number.isFinite(params.outputTokens) ||
    params.uncachedInputTokens < 0 ||
    params.outputTokens < 0
  ) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: toPricingSnapshot(entry),
      exchangeRateSnapshot: fx,
      unavailableReason: 'Provider did not report split input/output token counts.',
    };
  }

  const cachedTokens =
    typeof params.cachedInputTokens === 'number' && Number.isFinite(params.cachedInputTokens) && params.cachedInputTokens > 0
      ? params.cachedInputTokens
      : 0;
  const cacheWriteTokens =
    typeof params.cacheWriteTokens === 'number' && Number.isFinite(params.cacheWriteTokens) && params.cacheWriteTokens > 0
      ? params.cacheWriteTokens
      : 0;

  const cachedRate = entry.cachedInputUsdPer1M ?? entry.inputUsdPer1M;
  const cacheWriteRate = entry.cacheWriteUsdPer1M ?? entry.inputUsdPer1M;

  const inputUsd =
    (params.uncachedInputTokens * entry.inputUsdPer1M) / 1_000_000 +
    (cachedTokens * cachedRate) / 1_000_000 +
    (cacheWriteTokens * cacheWriteRate) / 1_000_000;
  const outputUsd = (params.outputTokens * entry.outputUsdPer1M) / 1_000_000;
  const totalUsd = inputUsd + outputUsd;
  const totalInr = totalUsd * fx.rate;

  return {
    estimatedCostUsd: roundUsdPrecision(totalUsd),
    estimatedCostInr: roundInrPrecision(totalInr),
    costAvailable: true,
    costStatus: 'known',
    pricingSnapshot: toPricingSnapshot(entry),
    exchangeRateSnapshot: fx,
  };
}

export function calculateEmbeddingInvocationCost(params: {
  model: string;
  inputTokens: number | null;
  fxSnapshot?: ExchangeRateSnapshot;
}): CostCalculationResult {
  const fx = params.fxSnapshot ?? getUsdToInrSnapshotSync();
  const entry = lookupModelPricingEntry(params.model);
  const rate = entry?.embeddingUsdPer1M ?? entry?.inputUsdPer1M ?? null;

  if (!entry || rate === null) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: entry ? toPricingSnapshot(entry) : null,
      exchangeRateSnapshot: fx,
      unavailableReason: `No verified embedding pricing entry for "${params.model}".`,
    };
  }

  if (params.inputTokens === null || !Number.isFinite(params.inputTokens) || params.inputTokens < 0) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: toPricingSnapshot(entry),
      exchangeRateSnapshot: fx,
      unavailableReason: 'Embedding provider did not report token usage metadata.',
    };
  }

  const totalUsd = (params.inputTokens * rate) / 1_000_000;
  const totalInr = totalUsd * fx.rate;

  return {
    estimatedCostUsd: roundUsdPrecision(totalUsd),
    estimatedCostInr: roundInrPrecision(totalInr),
    costAvailable: true,
    costStatus: 'known',
    pricingSnapshot: toPricingSnapshot(entry),
    exchangeRateSnapshot: fx,
  };
}

export function calculateSearchInvocationCost(params: {
  searchCredits: number | null;
  fxSnapshot?: ExchangeRateSnapshot;
}): CostCalculationResult {
  const fx = params.fxSnapshot ?? getUsdToInrSnapshotSync();
  const entry = resolveTavilyPricingEntry();

  if (entry.usdPerCredit === null) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: toPricingSnapshot(entry),
      exchangeRateSnapshot: fx,
      unavailableReason: 'Tavily credit pricing rate is not configured.',
    };
  }

  if (params.searchCredits === null || !Number.isFinite(params.searchCredits) || params.searchCredits < 0) {
    return {
      estimatedCostUsd: null,
      estimatedCostInr: null,
      costAvailable: false,
      costStatus: 'unavailable',
      pricingSnapshot: toPricingSnapshot(entry),
      exchangeRateSnapshot: fx,
      unavailableReason: 'Tavily search credits metadata unavailable.',
    };
  }

  const totalUsd = params.searchCredits * entry.usdPerCredit;
  const totalInr = totalUsd * fx.rate;

  return {
    estimatedCostUsd: roundUsdPrecision(totalUsd),
    estimatedCostInr: roundInrPrecision(totalInr),
    costAvailable: true,
    costStatus: 'known',
    pricingSnapshot: toPricingSnapshot(entry),
    exchangeRateSnapshot: fx,
  };
}

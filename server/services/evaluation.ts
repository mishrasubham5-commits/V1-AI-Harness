import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { geminiAdapter } from '../providers/gemini.ts';
import { openaiAdapter } from '../providers/openai.ts';
import type { LLMProviderAdapter } from '../providers/types.ts';
import { getDecryptedCredential } from '../vault.ts';
import { createExecutionMeter, getUsdToInrSnapshot, type TokenSource } from './metering.ts';
import type { ExchangeRateSnapshot } from './pricingRegistry.ts';
import {
  recordUsageExecution,
  type ProviderInvocationInput,
} from './usageStore.ts';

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

export interface SavedEvaluationRecord {
  id: string;
  ownerId: string;
  title: string;
  promptText: string;
  openaiRun: EvaluationModelRun;
  geminiRun: EvaluationModelRun;
  crossEvaluation: CrossEvaluationBundle | null;
  summary: EvaluationPerformanceSummary;
  executedAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RunComparisonInput {
  uid: string;
  openaiModel: string;
  geminiModel: string;
  promptText: string;
}

export const FIXED_CROSS_EVAL_CRITERIA: Array<{
  key: CrossEvalCriterionKey;
  label: CrossEvalCriterionResult['label'];
}> = [
  { key: 'correctness', label: 'Correctness' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'completeness', label: 'Completeness' },
  { key: 'instruction_following', label: 'Instruction following' },
];

export const PEER_REVIEW_ASSESSMENT_NOTICE =
  'AI peer-review assessment — not verified accuracy.';

export const CROSS_EVAL_SYSTEM_INSTRUCTION = [
  'You are an impartial peer-review evaluator assessing an AI assistant response against a user prompt.',
  'The generating model identity is withheld; evaluate the response strictly on its own merits.',
  'Evaluate against exactly these five fixed criteria:',
  '1. Correctness',
  '2. Relevance',
  '3. Clarity',
  '4. Completeness',
  '5. Instruction following',
  '',
  'Rules:',
  '- Return ONLY a valid JSON object with no markdown prose before or after it.',
  '- For each criterion, return { "status": "scored" | "uncertain" | "unverifiable", "score": number | null, "note": string }.',
  '- When status is "scored", score must be a number from 0 to 10 (e.g., 8 or 8.5).',
  '- When a criterion cannot be reliably verified from the prompt and response alone (for example, unverified external facts, live data, or missing context), set status to "uncertain" or "unverifiable" and set score to null rather than guessing.',
  '- Do NOT include an overall score in your JSON; only score individual applicable criteria.',
  '- Provide concise arrays for "strengths" and "weaknesses", plus a concise "summary".',
].join('\n');

const COMPARISON_SYSTEM_INSTRUCTION =
  'You are a helpful, accurate AI assistant. Follow the user prompt carefully and respond clearly.';

const EVALS_DIR = path.resolve(process.cwd(), 'data', 'evaluations');
const EVAL_TIMEOUT_MS = 65_000;

const EVAL_ADAPTERS: Record<EvalProviderId, LLMProviderAdapter> = {
  openai: openaiAdapter,
  gemini: geminiAdapter,
};

function providerDisplayName(provider: EvalProviderId): string {
  return provider === 'openai' ? 'OpenAI' : 'Google Gemini';
}

function deriveEvaluationTitle(promptText: string): string {
  const clean = promptText.trim().replace(/\s+/g, ' ');
  if (!clean) return 'OpenAI vs Gemini Comparison';
  return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function roundInr(value: number): number {
  return Number(value.toFixed(8));
}

function roundUsd(value: number): number {
  return Number(value.toFixed(10));
}

function resolveUserEvalFile(uid: string): string {
  if (!/^[a-zA-Z0-9_\-]+$/.test(uid) || uid.length > 128) {
    throw new Error('Invalid user identifier.');
  }
  if (!fs.existsSync(EVALS_DIR)) {
    fs.mkdirSync(EVALS_DIR, { recursive: true, mode: 0o700 });
  }
  const resolved = path.resolve(EVALS_DIR, `${uid}.json`);
  if (!resolved.startsWith(EVALS_DIR + path.sep)) {
    throw new Error('Invalid evaluation store path.');
  }
  return resolved;
}

function isCurrentSchemaRecord(item: unknown): item is SavedEvaluationRecord {
  if (!item || typeof item !== 'object') return false;
  const r = item as Partial<SavedEvaluationRecord>;
  return Boolean(
    typeof r.id === 'string' &&
      typeof r.ownerId === 'string' &&
      typeof r.promptText === 'string' &&
      r.openaiRun &&
      typeof r.openaiRun === 'object' &&
      r.geminiRun &&
      typeof r.geminiRun === 'object' &&
      r.summary &&
      typeof r.summary === 'object'
  );
}

function readUserEvaluations(uid: string): SavedEvaluationRecord[] {
  const filePath = resolveUserEvalFile(uid);
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCurrentSchemaRecord);
  } catch {
    return [];
  }
}

function writeUserEvaluations(uid: string, records: SavedEvaluationRecord[]): void {
  const filePath = resolveUserEvalFile(uid);
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(records.slice(0, 50), null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpFile, filePath);
}

export function listSavedEvaluations(uid: string, limitCount = 25): SavedEvaluationRecord[] {
  return readUserEvaluations(uid)
    .sort((a, b) => b.executedAtIso.localeCompare(a.executedAtIso))
    .slice(0, limitCount);
}

export function getSavedEvaluation(uid: string, evalId: string): SavedEvaluationRecord | null {
  return readUserEvaluations(uid).find((r) => r.id === evalId && r.ownerId === uid) ?? null;
}

export function deleteEvaluationRecord(uid: string, evalId: string): boolean {
  const all = readUserEvaluations(uid);
  const filtered = all.filter((r) => !(r.id === evalId && r.ownerId === uid));
  if (filtered.length === all.length) return false;
  writeUserEvaluations(uid, filtered);
  return true;
}

export function deleteAllUserEvaluations(uid: string): void {
  const filePath = resolveUserEvalFile(uid);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function extractJsonFromText(text: string): unknown | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const objStart = candidate.indexOf('{');
    const objEnd = candidate.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      try {
        return JSON.parse(candidate.slice(objStart, objEnd + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function buildCrossEvalUserPrompt(originalPrompt: string, candidateResponse: string): string {
  const safePrompt = originalPrompt.replace(/<<<(?:PROMPT|RESPONSE)_(?:START|END)>>>/g, '[marker]');
  const safeResponse = candidateResponse.replace(/<<<(?:PROMPT|RESPONSE)_(?:START|END)>>>/g, '[marker]');
  return [
    'Original User Prompt:',
    '<<<PROMPT_START>>>',
    safePrompt.trim(),
    '<<<PROMPT_END>>>',
    '',
    'Candidate Assistant Response (author model identity withheld):',
    '<<<RESPONSE_START>>>',
    safeResponse.trim(),
    '<<<RESPONSE_END>>>',
    '',
    'Return ONLY valid JSON matching this exact structure:',
    '{',
    '  "criteria": {',
    '    "correctness": { "status": "scored" | "uncertain" | "unverifiable", "score": 0, "note": "brief explanation" },',
    '    "relevance": { "status": "scored" | "uncertain" | "unverifiable", "score": 0, "note": "brief explanation" },',
    '    "clarity": { "status": "scored" | "uncertain" | "unverifiable", "score": 0, "note": "brief explanation" },',
    '    "completeness": { "status": "scored" | "uncertain" | "unverifiable", "score": 0, "note": "brief explanation" },',
    '    "instruction_following": { "status": "scored" | "uncertain" | "unverifiable", "score": 0, "note": "brief explanation" }',
    '  },',
    '  "strengths": ["concise strength"],',
    '  "weaknesses": ["concise weakness"],',
    '  "summary": "Concise 1-2 sentence peer-review summary."',
    '}',
  ].join('\n');
}

function normalizeCriterionEntry(
  rawCriteria: Record<string, unknown>,
  key: CrossEvalCriterionKey,
  label: CrossEvalCriterionResult['label']
): CrossEvalCriterionResult {
  const candidateKeys = [
    key,
    label.toLowerCase(),
    label,
    key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase()),
  ];

  let rawEntry: unknown = undefined;
  for (const ck of candidateKeys) {
    const matchedKey = Object.keys(rawCriteria).find((k) => k.toLowerCase() === ck.toLowerCase());
    if (matchedKey) {
      rawEntry = rawCriteria[matchedKey];
      break;
    }
  }

  if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
    return {
      key,
      label,
      status: 'unverifiable',
      score: null,
      note: 'Criterion not evaluated in reviewer output.',
    };
  }

  const obj = rawEntry as Record<string, unknown>;
  const rawStatus = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : '';
  const rawScore = typeof obj.score === 'number' ? obj.score : Number(obj.score);
  const note =
    typeof obj.note === 'string' && obj.note.trim()
      ? obj.note.trim().slice(0, 400)
      : typeof obj.reason === 'string' && obj.reason.trim()
        ? obj.reason.trim().slice(0, 400)
        : '';

  if (rawStatus === 'uncertain' || rawStatus === 'unverifiable' || obj.score === null) {
    return {
      key,
      label,
      status: rawStatus === 'uncertain' ? 'uncertain' : 'unverifiable',
      score: null,
      note: note || 'Marked uncertain or unverifiable without external verification.',
    };
  }

  if (Number.isFinite(rawScore)) {
    const clamped = Math.max(0, Math.min(10, Number(rawScore.toFixed(1))));
    return {
      key,
      label,
      status: 'scored',
      score: clamped,
      note: note || 'Scored by peer reviewer.',
    };
  }

  return {
    key,
    label,
    status: 'unverifiable',
    score: null,
    note: note || 'Reviewer did not provide a numeric score.',
  };
}

export function calculateOverallPeerReviewScore(criteria: CrossEvalCriterionResult[]): {
  overallScoreOutOf10: number | null;
  scoredCriteriaCount: number;
  unverifiableCriteriaCount: number;
} {
  const scoredValues = criteria
    .filter((c) => c.status === 'scored' && typeof c.score === 'number' && Number.isFinite(c.score))
    .map((c) => c.score as number);

  const scoredCriteriaCount = scoredValues.length;
  const unverifiableCriteriaCount = criteria.length - scoredCriteriaCount;

  if (scoredCriteriaCount === 0) {
    return {
      overallScoreOutOf10: null,
      scoredCriteriaCount: 0,
      unverifiableCriteriaCount,
    };
  }

  const avg = scoredValues.reduce((acc, v) => acc + v, 0) / scoredCriteriaCount;
  return {
    overallScoreOutOf10: Number(avg.toFixed(2)),
    scoredCriteriaCount,
    unverifiableCriteriaCount,
  };
}

export function parseCrossEvalJson(rawText: string): {
  ok: true;
  criteria: CrossEvalCriterionResult[];
  overallScoreOutOf10: number | null;
  scoredCriteriaCount: number;
  unverifiableCriteriaCount: number;
  strengths: string[];
  weaknesses: string[];
  summary: string;
} | {
  ok: false;
  errorMessage: string;
} {
  const parsed = extractJsonFromText(rawText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errorMessage: 'Peer-review model did not return valid structured JSON.',
    };
  }

  const root = parsed as Record<string, unknown>;
  const rawCriteria =
    root.criteria && typeof root.criteria === 'object' && !Array.isArray(root.criteria)
      ? (root.criteria as Record<string, unknown>)
      : null;

  if (!rawCriteria) {
    return {
      ok: false,
      errorMessage: 'Peer-review JSON response is missing the required "criteria" object.',
    };
  }

  const criteria = FIXED_CROSS_EVAL_CRITERIA.map((def) =>
    normalizeCriterionEntry(rawCriteria, def.key, def.label)
  );

  const { overallScoreOutOf10, scoredCriteriaCount, unverifiableCriteriaCount } =
    calculateOverallPeerReviewScore(criteria);

  const strengths = Array.isArray(root.strengths)
    ? root.strengths
        .map((s) => String(s).trim())
        .filter(Boolean)
        .slice(0, 6)
        .map((s) => s.slice(0, 280))
    : [];

  const weaknesses = Array.isArray(root.weaknesses)
    ? root.weaknesses
        .map((s) => String(s).trim())
        .filter(Boolean)
        .slice(0, 6)
        .map((s) => s.slice(0, 280))
    : [];

  const summary =
    typeof root.summary === 'string' && root.summary.trim()
      ? root.summary.trim().slice(0, 1200)
      : 'Peer review completed.';

  return {
    ok: true,
    criteria,
    overallScoreOutOf10,
    scoredCriteriaCount,
    unverifiableCriteriaCount,
    strengths,
    weaknesses,
    summary,
  };
}

function summarizeCostStatus(
  items: Array<{ costAvailable: boolean; estimatedCostInr: number | null; estimatedCostUsd: number | null }>
): {
  costInr: number | null;
  costUsd: number | null;
  status: EvalCostStatus;
} {
  if (items.length === 0) {
    return { costInr: null, costUsd: null, status: 'unavailable' };
  }
  const known = items.filter(
    (item) =>
      item.costAvailable &&
      typeof item.estimatedCostInr === 'number' &&
      Number.isFinite(item.estimatedCostInr) &&
      typeof item.estimatedCostUsd === 'number' &&
      Number.isFinite(item.estimatedCostUsd)
  );

  if (known.length === 0) {
    return { costInr: null, costUsd: null, status: 'unavailable' };
  }

  const sumInr = roundInr(known.reduce((acc, item) => acc + (item.estimatedCostInr as number), 0));
  const sumUsd = roundUsd(known.reduce((acc, item) => acc + (item.estimatedCostUsd as number), 0));
  const status: EvalCostStatus = known.length === items.length ? 'known' : 'partial';

  return { costInr: sumInr, costUsd: sumUsd, status };
}

export function buildEvaluationPerformanceSummary(
  openaiRun: EvaluationModelRun,
  geminiRun: EvaluationModelRun,
  crossEvaluation: CrossEvaluationBundle | null
): EvaluationPerformanceSummary {
  // 1. Faster model (comparison latencies)
  let fasterModel: EvalWinnerChoice = 'none';
  if (openaiRun.status === 'success' && geminiRun.status === 'success') {
    fasterModel =
      openaiRun.latencyMs < geminiRun.latencyMs
        ? 'openai'
        : geminiRun.latencyMs < openaiRun.latencyMs
          ? 'gemini'
          : 'tie';
  } else if (openaiRun.status === 'success') {
    fasterModel = 'openai';
  } else if (geminiRun.status === 'success') {
    fasterModel = 'gemini';
  }

  // 2. Lower-cost model (comparison INR costs)
  let lowerCostModel: EvalWinnerChoice = 'none';
  if (
    openaiRun.status === 'success' &&
    geminiRun.status === 'success' &&
    openaiRun.costAvailable &&
    geminiRun.costAvailable &&
    openaiRun.estimatedCostInr !== null &&
    geminiRun.estimatedCostInr !== null
  ) {
    lowerCostModel =
      openaiRun.estimatedCostInr < geminiRun.estimatedCostInr
        ? 'openai'
        : geminiRun.estimatedCostInr < openaiRun.estimatedCostInr
          ? 'gemini'
          : 'tie';
  }

  // 3. More token-efficient model (lowest reported totalTokens in comparison)
  let moreTokenEfficientModel: EvalWinnerChoice = 'none';
  if (
    openaiRun.status === 'success' &&
    geminiRun.status === 'success' &&
    openaiRun.tokenSource === 'reported' &&
    geminiRun.tokenSource === 'reported' &&
    typeof openaiRun.totalTokens === 'number' &&
    typeof geminiRun.totalTokens === 'number'
  ) {
    moreTokenEfficientModel =
      openaiRun.totalTokens < geminiRun.totalTokens
        ? 'openai'
        : geminiRun.totalTokens < openaiRun.totalTokens
          ? 'gemini'
          : 'tie';
  }

  // 4. Higher peer-review score (where comparable)
  let higherPeerReviewModel: EvalWinnerChoice = 'none';
  let peerReviewComparable = false;
  let peerReviewComparisonNote = 'Run Cross-Evaluate Responses to generate peer-review scores.';

  if (crossEvaluation) {
    const revOpenAi = crossEvaluation.reviewOfOpenAi; // Gemini reviewing OpenAI
    const revGemini = crossEvaluation.reviewOfGemini; // OpenAI reviewing Gemini

    if (
      revOpenAi.status === 'success' &&
      revGemini.status === 'success' &&
      revOpenAi.overallScoreOutOf10 !== null &&
      revGemini.overallScoreOutOf10 !== null &&
      revOpenAi.scoredCriteriaCount > 0 &&
      revGemini.scoredCriteriaCount > 0
    ) {
      const openAiScoredKeys = new Set(
        revOpenAi.criteria.filter((c) => c.status === 'scored').map((c) => c.key)
      );
      const commonScoredCount = revGemini.criteria.filter(
        (c) => c.status === 'scored' && openAiScoredKeys.has(c.key)
      ).length;

      if (commonScoredCount >= 2) {
        peerReviewComparable = true;
        if (revOpenAi.overallScoreOutOf10 > revGemini.overallScoreOutOf10) {
          higherPeerReviewModel = 'openai';
        } else if (revGemini.overallScoreOutOf10 > revOpenAi.overallScoreOutOf10) {
          higherPeerReviewModel = 'gemini';
        } else {
          higherPeerReviewModel = 'tie';
        }
        peerReviewComparisonNote =
          revOpenAi.scoredCriteriaCount === revGemini.scoredCriteriaCount &&
          commonScoredCount === revOpenAi.scoredCriteriaCount
            ? `Comparable across all ${commonScoredCount} scored criteria (AI peer-review assessment, not verified accuracy).`
            : `Comparable across ${commonScoredCount} shared scored criteria; differing unverifiable criteria noted.`;
      } else {
        peerReviewComparable = false;
        higherPeerReviewModel = 'none';
        peerReviewComparisonNote =
          'Not comparable because fewer than 2 common criteria were scored across both reviews.';
      }
    } else {
      peerReviewComparable = false;
      higherPeerReviewModel = 'none';
      peerReviewComparisonNote =
        'Not comparable because one or both peer-review calls failed or marked all criteria unverifiable.';
    }
  }

  // 5. Comparison costs (Stage 1)
  const executedCompRuns = [openaiRun, geminiRun].filter(
    (r) => r.status === 'success' || r.tokenSource === 'reported'
  );
  const compCost = summarizeCostStatus(executedCompRuns);

  // 6. Cross-evaluation costs (Stage 2)
  const executedCrossReviews = crossEvaluation
    ? [crossEvaluation.reviewOfOpenAi, crossEvaluation.reviewOfGemini].filter(
        (r) => r.status === 'success' || r.tokenSource === 'reported'
      )
    : [];
  const crossCost = summarizeCostStatus(executedCrossReviews);

  // 7. Total tokens consumed across all performed calls
  const allTokenRecords = [...executedCompRuns, ...executedCrossReviews];
  const reportedTokenTotals = allTokenRecords
    .filter((r) => r.tokenSource === 'reported' && typeof r.totalTokens === 'number')
    .map((r) => r.totalTokens as number);
  const totalTokensConsumed =
    reportedTokenTotals.length > 0
      ? reportedTokenTotals.reduce((acc, v) => acc + v, 0)
      : null;
  const totalTokensPartial =
    reportedTokenTotals.length > 0 && reportedTokenTotals.length < allTokenRecords.length;

  // 8. Total estimated INR/USD cost across all performed calls
  const totalCost = summarizeCostStatus(allTokenRecords);

  return {
    fasterModel,
    lowerCostModel,
    moreTokenEfficientModel,
    higherPeerReviewModel,
    peerReviewComparable,
    peerReviewComparisonNote,
    openaiComparisonCostInr: openaiRun.costAvailable ? openaiRun.estimatedCostInr : null,
    openaiComparisonCostUsd: openaiRun.costAvailable ? openaiRun.estimatedCostUsd : null,
    geminiComparisonCostInr: geminiRun.costAvailable ? geminiRun.estimatedCostInr : null,
    geminiComparisonCostUsd: geminiRun.costAvailable ? geminiRun.estimatedCostUsd : null,
    comparisonCostInr: compCost.costInr,
    comparisonCostUsd: compCost.costUsd,
    comparisonCostStatus: compCost.status,
    geminiReviewCostInr: crossEvaluation?.reviewOfOpenAi.costAvailable
      ? crossEvaluation.reviewOfOpenAi.estimatedCostInr
      : null,
    openaiReviewCostInr: crossEvaluation?.reviewOfGemini.costAvailable
      ? crossEvaluation.reviewOfGemini.estimatedCostInr
      : null,
    crossEvalCostInr: crossCost.costInr,
    crossEvalCostUsd: crossCost.costUsd,
    crossEvalCostStatus: crossCost.status,
    totalTokensConsumed,
    totalTokensPartial,
    totalCostInr: totalCost.costInr,
    totalCostUsd: totalCost.costUsd,
    totalCostStatus: totalCost.status,
  };
}

async function executeSingleComparisonCall(params: {
  evalId: string;
  fxSnapshot: ExchangeRateSnapshot;
  uid: string;
  provider: EvalProviderId;
  model: string;
  promptText: string;
}): Promise<{ run: EvaluationModelRun; invocations: ProviderInvocationInput[] }> {
  const { evalId, fxSnapshot, uid, provider, model, promptText } = params;
  const executedAtIso = new Date().toISOString();
  const label = providerDisplayName(provider);
  const adapter = EVAL_ADAPTERS[provider];

  const { apiKey, status } = getDecryptedCredential(uid, provider);
  if (!apiKey || status.status !== 'connected') {
    const errMsg =
      status.errorMessage ||
      `No validated ${label} API key found. Add and validate your ${label} key in Settings & API Keys.`;
    return {
      run: {
        provider,
        model,
        status: 'error',
        responseText: '',
        errorMessage: errMsg.slice(0, 500),
        executedAtIso,
        latencyMs: 0,
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        tokenCount: 0,
        tokenSource: 'unavailable',
        estimatedCostUsd: null,
        estimatedCostInr: null,
        costAvailable: false,
        wordCount: 0,
      },
      invocations: [],
    };
  }

  const meter = createExecutionMeter(provider, model, {
    executionId: `${evalId}::comp_${provider}`,
    fxSnapshot,
  });

  try {
    const result = await adapter.streamChat({
      apiKey,
      model,
      systemInstruction: COMPARISON_SYSTEM_INSTRUCTION,
      messages: [{ role: 'user', content: promptText.trim() }],
      maxOutputTokens: 2048,
      requestTimeoutMs: 60_000,
      enabledTools: {
        allowWebSearch: false,
        allowKnowledgeBase: false,
        allowGmail: false,
      },
      toolContext: {
        searchWeb: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
        searchKnowledgeBase: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
        searchGmail: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
      },
      onDelta: () => {},
      onStatus: () => {},
      onToolUsed: () => {},
      onCitations: () => {},
      onRoundUsage: (usage) => {
        meter.recordLlmCall({
          kind: 'llm',
          operation: 'eval_comparison',
          name: `${provider}:${model}`,
          inputTokens: usage.inputTokens,
          uncachedInputTokens: usage.uncachedInputTokens,
          cachedInputTokens: usage.cachedInputTokens,
          cacheWriteTokens: usage.cacheWriteTokens,
          outputTokens: usage.outputTokens,
          reasoningTokens: usage.reasoningTokens,
          totalTokens: usage.totalTokens,
          latencyMs: usage.latencyMs,
          status: 'success',
        });
      },
      abortSignal: AbortSignal.timeout(EVAL_TIMEOUT_MS),
    });

    const meta = meter.finalize(fxSnapshot);
    const responseText = (result.fullText || '').slice(0, 40_000);

    return {
      run: {
        provider,
        model,
        status: 'success',
        responseText,
        errorMessage: '',
        executedAtIso: meta.executedAtIso,
        latencyMs: meta.latencyMs,
        inputTokens: meta.inputTokens,
        outputTokens: meta.outputTokens,
        totalTokens: meta.totalTokens,
        tokenCount: meta.totalTokens ?? 0,
        tokenSource: meta.tokenSource,
        estimatedCostUsd: meta.estimatedCostUsd,
        estimatedCostInr: meta.estimatedCostInr,
        costAvailable: meta.costAvailable,
        wordCount: countWords(responseText),
      },
      invocations: meter.buildPersistenceRecords('evaluation', fxSnapshot),
    };
  } catch (err) {
    const meta = meter.finalize(fxSnapshot);
    const errMsg = err instanceof Error ? err.message : `${label} execution failed.`;
    return {
      run: {
        provider,
        model,
        status: 'error',
        responseText: '',
        errorMessage: errMsg.slice(0, 500),
        executedAtIso: meta.executedAtIso,
        latencyMs: meta.latencyMs,
        inputTokens: meta.inputTokens,
        outputTokens: meta.outputTokens,
        totalTokens: meta.totalTokens,
        tokenCount: meta.totalTokens ?? 0,
        tokenSource: meta.tokenSource,
        estimatedCostUsd: meta.estimatedCostUsd,
        estimatedCostInr: meta.estimatedCostInr,
        costAvailable: meta.costAvailable,
        wordCount: 0,
      },
      invocations: meter.buildPersistenceRecords('evaluation', fxSnapshot),
    };
  }
}

async function executeSinglePeerReviewCall(params: {
  evalId: string;
  fxSnapshot: ExchangeRateSnapshot;
  uid: string;
  reviewerProvider: EvalProviderId;
  reviewerModel: string;
  targetProvider: EvalProviderId;
  targetModel: string;
  originalPrompt: string;
  candidateResponse: string;
}): Promise<{ review: CrossModelReview; invocations: ProviderInvocationInput[] }> {
  const {
    evalId,
    fxSnapshot,
    uid,
    reviewerProvider,
    reviewerModel,
    targetProvider,
    targetModel,
    originalPrompt,
    candidateResponse,
  } = params;

  const executedAtIso = new Date().toISOString();
  const reviewerLabel = providerDisplayName(reviewerProvider);
  const adapter = EVAL_ADAPTERS[reviewerProvider];

  const makeErrorReview = (
    errorMessage: string,
    meta?: ReturnType<ReturnType<typeof createExecutionMeter>['finalize']>
  ): CrossModelReview => ({
    reviewerProvider,
    reviewerModel,
    targetProvider,
    targetModel,
    status: 'error',
    errorMessage: errorMessage.slice(0, 500),
    executedAtIso: meta?.executedAtIso ?? executedAtIso,
    latencyMs: meta?.latencyMs ?? 0,
    inputTokens: meta?.inputTokens ?? null,
    outputTokens: meta?.outputTokens ?? null,
    totalTokens: meta?.totalTokens ?? null,
    tokenSource: meta?.tokenSource ?? 'unavailable',
    estimatedCostUsd: meta?.estimatedCostUsd ?? null,
    estimatedCostInr: meta?.estimatedCostInr ?? null,
    costAvailable: meta?.costAvailable ?? false,
    criteria: [],
    overallScoreOutOf10: null,
    scoredCriteriaCount: 0,
    unverifiableCriteriaCount: 0,
    strengths: [],
    weaknesses: [],
    summary: '',
    assessmentNotice: PEER_REVIEW_ASSESSMENT_NOTICE,
  });

  const { apiKey, status } = getDecryptedCredential(uid, reviewerProvider);
  if (!apiKey || status.status !== 'connected') {
    const errMsg =
      status.errorMessage ||
      `No validated ${reviewerLabel} API key found. Add and validate your ${reviewerLabel} key in Settings & API Keys.`;
    return {
      review: makeErrorReview(errMsg),
      invocations: [],
    };
  }

  const meter = createExecutionMeter(reviewerProvider, reviewerModel, {
    executionId: `${evalId}::review_by_${reviewerProvider}`,
    fxSnapshot,
  });

  // Identical blinded evaluation prompt with no mention of target provider or model
  const evaluationPrompt = buildCrossEvalUserPrompt(originalPrompt, candidateResponse);

  try {
    const result = await adapter.streamChat({
      apiKey,
      model: reviewerModel,
      systemInstruction: CROSS_EVAL_SYSTEM_INSTRUCTION,
      messages: [{ role: 'user', content: evaluationPrompt }],
      maxOutputTokens: 1600,
      requestTimeoutMs: 60_000,
      enabledTools: {
        allowWebSearch: false,
        allowKnowledgeBase: false,
        allowGmail: false,
      },
      toolContext: {
        searchWeb: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
        searchKnowledgeBase: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
        searchGmail: async () => ({ text: 'Disabled in Evaluation Lab.', citations: [] }),
      },
      onDelta: () => {},
      onStatus: () => {},
      onToolUsed: () => {},
      onCitations: () => {},
      onRoundUsage: (usage) => {
        meter.recordLlmCall({
          kind: 'llm',
          operation: 'eval_cross_review',
          name: `${reviewerProvider}:${reviewerModel}`,
          inputTokens: usage.inputTokens,
          uncachedInputTokens: usage.uncachedInputTokens,
          cachedInputTokens: usage.cachedInputTokens,
          cacheWriteTokens: usage.cacheWriteTokens,
          outputTokens: usage.outputTokens,
          reasoningTokens: usage.reasoningTokens,
          totalTokens: usage.totalTokens,
          latencyMs: usage.latencyMs,
          status: 'success',
        });
      },
      abortSignal: AbortSignal.timeout(EVAL_TIMEOUT_MS),
    });

    const meta = meter.finalize(fxSnapshot);
    const parsed = parseCrossEvalJson(result.fullText || '');

    if (!parsed.ok) {
      return {
        review: makeErrorReview(parsed.errorMessage, meta),
        invocations: meter.buildPersistenceRecords('evaluation', fxSnapshot),
      };
    }

    return {
      review: {
        reviewerProvider,
        reviewerModel,
        targetProvider,
        targetModel,
        status: 'success',
        errorMessage: '',
        executedAtIso: meta.executedAtIso,
        latencyMs: meta.latencyMs,
        inputTokens: meta.inputTokens,
        outputTokens: meta.outputTokens,
        totalTokens: meta.totalTokens,
        tokenSource: meta.tokenSource,
        estimatedCostUsd: meta.estimatedCostUsd,
        estimatedCostInr: meta.estimatedCostInr,
        costAvailable: meta.costAvailable,
        criteria: parsed.criteria,
        overallScoreOutOf10: parsed.overallScoreOutOf10,
        scoredCriteriaCount: parsed.scoredCriteriaCount,
        unverifiableCriteriaCount: parsed.unverifiableCriteriaCount,
        strengths: parsed.strengths,
        weaknesses: parsed.weaknesses,
        summary: parsed.summary,
        assessmentNotice: PEER_REVIEW_ASSESSMENT_NOTICE,
      },
      invocations: meter.buildPersistenceRecords('evaluation', fxSnapshot),
    };
  } catch (err) {
    const meta = meter.finalize(fxSnapshot);
    const errMsg = err instanceof Error ? err.message : `${reviewerLabel} peer review failed.`;
    return {
      review: makeErrorReview(errMsg, meta),
      invocations: meter.buildPersistenceRecords('evaluation', fxSnapshot),
    };
  }
}

export async function runModelComparison(
  input: RunComparisonInput
): Promise<SavedEvaluationRecord> {
  const cleanPrompt = input.promptText.trim().slice(0, 12_000);
  const evalId = `eval_${crypto.randomUUID().replace(/-/g, '')}`;
  const fxSnapshot = await getUsdToInrSnapshot();

  const [openaiEval, geminiEval] = await Promise.all([
    executeSingleComparisonCall({
      evalId,
      fxSnapshot,
      uid: input.uid,
      provider: 'openai',
      model: input.openaiModel.trim(),
      promptText: cleanPrompt,
    }),
    executeSingleComparisonCall({
      evalId,
      fxSnapshot,
      uid: input.uid,
      provider: 'gemini',
      model: input.geminiModel.trim(),
      promptText: cleanPrompt,
    }),
  ]);

  const openaiRun = openaiEval.run;
  const geminiRun = geminiEval.run;
  const summary = buildEvaluationPerformanceSummary(openaiRun, geminiRun, null);
  const nowIso = new Date().toISOString();

  const record: SavedEvaluationRecord = {
    id: evalId,
    ownerId: input.uid,
    title: deriveEvaluationTitle(cleanPrompt),
    promptText: cleanPrompt,
    openaiRun,
    geminiRun,
    crossEvaluation: null,
    summary,
    executedAtIso: nowIso,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  const existing = readUserEvaluations(input.uid);
  writeUserEvaluations(input.uid, [record, ...existing]);

  try {
    const combinedInvocations = [...openaiEval.invocations, ...geminiEval.invocations];
    if (combinedInvocations.length > 0) {
      recordUsageExecution({
        uid: input.uid,
        executionId: evalId,
        feature: 'evaluation',
        title: record.title,
        executedAtIso: nowIso,
        durationMs: Math.max(openaiRun.latencyMs, geminiRun.latencyMs),
        executionStatus:
          openaiRun.status === 'success' && geminiRun.status === 'success'
            ? 'success'
            : openaiRun.status === 'success' || geminiRun.status === 'success'
              ? 'partial'
              : 'error',
        invocations: combinedInvocations,
      });
    }
  } catch {
    // Non-fatal if usage ledger write fails
  }

  return record;
}

export async function runCrossModelEvaluation(params: {
  uid: string;
  evalId: string;
}): Promise<SavedEvaluationRecord> {
  const { uid, evalId } = params;
  const all = readUserEvaluations(uid);
  const idx = all.findIndex((r) => r.id === evalId && r.ownerId === uid);
  if (idx === -1) {
    throw new Error('Evaluation comparison record not found.');
  }

  const record = all[idx];

  if (
    record.openaiRun.status !== 'success' ||
    record.geminiRun.status !== 'success' ||
    !record.openaiRun.responseText.trim() ||
    !record.geminiRun.responseText.trim()
  ) {
    throw new Error(
      'Both OpenAI and Gemini comparison responses must succeed before running cross-model evaluation.'
    );
  }

  // Idempotent return if both peer reviews already succeeded (never re-runs or double-bills)
  if (
    record.crossEvaluation &&
    record.crossEvaluation.reviewOfOpenAi.status === 'success' &&
    record.crossEvaluation.reviewOfGemini.status === 'success'
  ) {
    return record;
  }

  const fxSnapshot = await getUsdToInrSnapshot();

  // Only invoke reviews that have not yet succeeded
  const needReviewOfOpenAi =
    !record.crossEvaluation || record.crossEvaluation.reviewOfOpenAi.status !== 'success';
  const needReviewOfGemini =
    !record.crossEvaluation || record.crossEvaluation.reviewOfGemini.status !== 'success';

  const [geminiReviewsOpenAi, openAiReviewsGemini] = await Promise.all([
    needReviewOfOpenAi
      ? executeSinglePeerReviewCall({
          evalId,
          fxSnapshot,
          uid,
          reviewerProvider: 'gemini',
          reviewerModel: record.geminiRun.model,
          targetProvider: 'openai',
          targetModel: record.openaiRun.model,
          originalPrompt: record.promptText,
          candidateResponse: record.openaiRun.responseText,
        })
      : Promise.resolve({
          review: record.crossEvaluation!.reviewOfOpenAi,
          invocations: [] as ProviderInvocationInput[],
        }),
    needReviewOfGemini
      ? executeSinglePeerReviewCall({
          evalId,
          fxSnapshot,
          uid,
          reviewerProvider: 'openai',
          reviewerModel: record.openaiRun.model,
          targetProvider: 'gemini',
          targetModel: record.geminiRun.model,
          originalPrompt: record.promptText,
          candidateResponse: record.geminiRun.responseText,
        })
      : Promise.resolve({
          review: record.crossEvaluation!.reviewOfGemini,
          invocations: [] as ProviderInvocationInput[],
        }),
  ]);

  const nowIso = new Date().toISOString();
  const crossEvaluation: CrossEvaluationBundle = {
    executedAtIso: nowIso,
    reviewOfOpenAi: geminiReviewsOpenAi.review,
    reviewOfGemini: openAiReviewsGemini.review,
  };

  const updatedSummary = buildEvaluationPerformanceSummary(
    record.openaiRun,
    record.geminiRun,
    crossEvaluation
  );

  const updatedRecord: SavedEvaluationRecord = {
    ...record,
    crossEvaluation,
    summary: updatedSummary,
    updatedAtIso: nowIso,
  };

  all[idx] = updatedRecord;
  writeUserEvaluations(uid, all);

  try {
    const newInvocations = [
      ...geminiReviewsOpenAi.invocations,
      ...openAiReviewsGemini.invocations,
    ];
    if (newInvocations.length > 0) {
      const bothCrossOk =
        crossEvaluation.reviewOfOpenAi.status === 'success' &&
        crossEvaluation.reviewOfGemini.status === 'success';
      const anyCrossOk =
        crossEvaluation.reviewOfOpenAi.status === 'success' ||
        crossEvaluation.reviewOfGemini.status === 'success';

      recordUsageExecution({
        uid,
        executionId: evalId,
        feature: 'evaluation',
        title: updatedRecord.title,
        executedAtIso: updatedRecord.executedAtIso,
        durationMs: Math.max(
          updatedRecord.openaiRun.latencyMs,
          updatedRecord.geminiRun.latencyMs,
          crossEvaluation.reviewOfOpenAi.latencyMs,
          crossEvaluation.reviewOfGemini.latencyMs
        ),
        executionStatus: bothCrossOk ? 'success' : anyCrossOk ? 'partial' : 'error',
        invocations: newInvocations,
      });
    }
  } catch {
    // Non-fatal if usage ledger write fails
  }

  return updatedRecord;
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  FlaskConical,
  HelpCircle,
  Info,
  KeyRound,
  Loader2,
  Menu,
  Moon,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import type {
  CrossEvalCriterionResult,
  CrossModelReview,
  EvalCostStatus,
  EvalWinnerChoice,
  EvaluationModelRun,
  EvaluationResult,
  KeyStatus,
  ModelOption,
  ProviderId,
  VaultKeyId,
} from '../types/workspace';
import { MarkdownRenderer } from './MarkdownRenderer';

export interface RunComparisonPayload {
  openaiModel: string;
  geminiModel: string;
  promptText: string;
}

interface EvaluationLabViewProps {
  isDemoMode: boolean;
  onExitDemo: () => void;
  evaluations: EvaluationResult[];
  modelsByProvider: Record<ProviderId, ModelOption[]>;
  keyStatuses: Record<VaultKeyId, KeyStatus>;
  runningComparison: boolean;
  runningCrossEval: boolean;
  evalError: string;
  onRunComparison: (payload: RunComparisonPayload) => Promise<EvaluationResult | null>;
  onRunCrossEvaluation: (evalId: string) => Promise<EvaluationResult | null>;
  onDeleteEvaluation: (evalId: string) => Promise<void>;
  onNavigateToSettings: () => void;
  onOpenMobileSidebar: () => void;
}

function formatLatency(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 ms';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s (${Math.round(ms)} ms)`;
  return `${Math.round(ms)} ms`;
}

function formatInr(amount: number | null | undefined, statusOrAvailable: boolean | EvalCostStatus = true): string {
  const available =
    typeof statusOrAvailable === 'boolean'
      ? statusOrAvailable
      : statusOrAvailable !== 'unavailable';
  if (!available || typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Cost unavailable';
  }
  if (amount === 0) return 'Est. ₹0.00';
  const formatted =
    amount < 0.01 ? amount.toFixed(4) : amount < 10 ? amount.toFixed(3) : amount.toFixed(2);
  if (statusOrAvailable === 'partial') {
    return `Est. ₹${formatted} (partial)`;
  }
  return `Est. ₹${formatted}`;
}

function formatTokenVal(val: number | null | undefined, source: 'reported' | 'unavailable'): string {
  if (source === 'unavailable' || typeof val !== 'number' || !Number.isFinite(val)) return 'Unavailable';
  return val.toLocaleString();
}

function formatIsoTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatWinner(choice: EvalWinnerChoice, evalResult: EvaluationResult): string {
  if (choice === 'openai') return `OpenAI · ${evalResult.openaiRun.model}`;
  if (choice === 'gemini') return `Google Gemini · ${evalResult.geminiRun.model}`;
  if (choice === 'tie') return 'Tie';
  return 'Not comparable';
}

function criterionBadge(c: CrossEvalCriterionResult) {
  if (c.status === 'scored' && typeof c.score === 'number') {
    const tone =
      c.score >= 8
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        : c.score >= 6
          ? 'bg-indigo-500/15 text-[#5252E8] dark:text-indigo-300'
          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    return (
      <span className={`px-2 py-0.5 rounded text-xs font-mono font-semibold tabular-nums ${tone}`}>
        {c.score.toFixed(1)} / 10
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
      <HelpCircle className="w-3 h-3" />
      {c.status === 'uncertain' ? 'Uncertain' : 'Unverifiable'}
    </span>
  );
}

export function EvaluationLabView({
  isDemoMode,
  onExitDemo,
  evaluations,
  modelsByProvider,
  keyStatuses,
  runningComparison,
  runningCrossEval,
  evalError,
  onRunComparison,
  onRunCrossEvaluation,
  onDeleteEvaluation,
  onNavigateToSettings,
  onOpenMobileSidebar,
}: EvaluationLabViewProps) {
  const { theme, toggleTheme } = useTheme();

  const openaiModels = modelsByProvider.openai || [];
  const geminiModels = modelsByProvider.gemini || [];

  const [openaiModel, setOpenaiModel] = useState<string>(openaiModels[0]?.id || 'gpt-4o-mini');
  const [geminiModel, setGeminiModel] = useState<string>(geminiModels[0]?.id || 'gemini-4-hydrogen');
  const [promptText, setPromptText] = useState<string>('');
  const [selectedEvalId, setSelectedEvalId] = useState<string>(evaluations[0]?.id || '');

  // Keep selected model IDs valid when model lists hydrate
  useEffect(() => {
    if (openaiModels.length > 0 && !openaiModels.some((m) => m.id === openaiModel)) {
      setOpenaiModel(openaiModels[0].id);
    }
  }, [openaiModels, openaiModel]);

  useEffect(() => {
    if (geminiModels.length > 0 && !geminiModels.some((m) => m.id === geminiModel)) {
      setGeminiModel(geminiModels[0].id);
    }
  }, [geminiModels, geminiModel]);

  // Keep active evaluation synchronized
  useEffect(() => {
    if (evaluations.length === 0) {
      setSelectedEvalId('');
    } else if (!selectedEvalId || !evaluations.some((e) => e.id === selectedEvalId)) {
      setSelectedEvalId(evaluations[0].id);
    }
  }, [evaluations, selectedEvalId]);

  const activeEvaluation = useMemo(
    () => evaluations.find((e) => e.id === selectedEvalId) ?? evaluations[0] ?? null,
    [evaluations, selectedEvalId]
  );

  const openaiKeyConnected = isDemoMode || keyStatuses.openai?.status === 'connected';
  const geminiKeyConnected = isDemoMode || keyStatuses.gemini?.status === 'connected';

  const handleCompareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim() || runningComparison) return;
    const created = await onRunComparison({
      openaiModel,
      geminiModel,
      promptText: promptText.trim(),
    });
    if (created) {
      setSelectedEvalId(created.id);
    }
  };

  const handleTriggerCrossEval = async () => {
    if (!activeEvaluation || runningCrossEval) return;
    await onRunCrossEvaluation(activeEvaluation.id);
  };

  const bothComparisonSucceeded = Boolean(
    activeEvaluation &&
      activeEvaluation.openaiRun.status === 'success' &&
      activeEvaluation.geminiRun.status === 'success' &&
      activeEvaluation.openaiRun.responseText.trim() &&
      activeEvaluation.geminiRun.responseText.trim()
  );

  const crossEvalCompleted = Boolean(
    activeEvaluation?.crossEvaluation &&
      activeEvaluation.crossEvaluation.reviewOfOpenAi.status === 'success' &&
      activeEvaluation.crossEvaluation.reviewOfGemini.status === 'success'
  );

  const renderComparisonCard = (run: EvaluationModelRun, label: string) => {
    const isSuccess = run.status === 'success';
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#151821]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#5252E8]/15 text-[#5252E8] dark:text-indigo-300">
                {label}
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate font-mono">
                {run.model}
              </span>
            </div>
            {run.executedAtIso && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {formatIsoTime(run.executedAtIso)}
              </div>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
              isSuccess
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {isSuccess ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            {isSuccess ? 'Success' : 'Failed'}
          </span>
        </div>

        {/* Execution Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-slate-200 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800/80">
          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Response Time
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatLatency(run.latencyMs)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Input Tokens
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatTokenVal(run.inputTokens, run.tokenSource)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Output Tokens
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatTokenVal(run.outputTokens, run.tokenSource)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Tokens
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatTokenVal(run.totalTokens, run.tokenSource)}
            </div>
          </div>

          <div
            className="bg-white dark:bg-[#111318] px-3 py-2 col-span-2 sm:col-span-1"
            title="Estimated API cost based on provider usage metadata, not an actual provider invoice"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Est. Cost (INR)
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatInr(run.estimatedCostInr, run.costAvailable)}
            </div>
          </div>
        </div>

        {/* Response Body or Independent Failure */}
        <div className="p-4 flex-1">
          {!isSuccess ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">{label} failed to respond</div>
                <div>{run.errorMessage || 'Provider returned an error.'}</div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium uppercase tracking-wider">Response</span>
                <span className="font-mono tabular-nums">{run.wordCount} words</span>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D0F14] p-3.5 max-h-[420px] overflow-y-auto text-sm">
                {run.responseText.trim() ? (
                  <MarkdownRenderer content={run.responseText} />
                ) : (
                  <span className="text-xs italic text-slate-500">Model returned an empty response.</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPeerReviewCard = (review: CrossModelReview, targetLabel: string, reviewerLabel: string) => {
    const isSuccess = review.status === 'success';
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#151821]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Review of {targetLabel} Response
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              Reviewed by <span className="font-semibold">{reviewerLabel}</span>{' '}
              <span className="font-mono text-slate-500 dark:text-slate-400">({review.reviewerModel})</span>
            </div>
          </div>

          {isSuccess && review.overallScoreOutOf10 !== null ? (
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Peer-Review Score
              </div>
              <div className="text-base font-bold font-mono tabular-nums text-[#5252E8] dark:text-indigo-300">
                {review.overallScoreOutOf10.toFixed(2)} / 10
              </div>
            </div>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                isSuccess
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {isSuccess ? 'Unscored' : 'Review Failed'}
            </span>
          )}
        </div>

        {/* Review Telemetry */}
        <div className="grid grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800/80">
          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Review Latency
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatLatency(review.latencyMs)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111318] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tokens (In / Out / Total)
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {review.tokenSource === 'unavailable'
                ? 'Unavailable'
                : `${formatTokenVal(review.inputTokens, review.tokenSource)} / ${formatTokenVal(
                    review.outputTokens,
                    review.tokenSource
                  )} / ${formatTokenVal(review.totalTokens, review.tokenSource)}`}
            </div>
          </div>

          <div
            className="bg-white dark:bg-[#111318] px-3 py-2"
            title="Estimated API cost based on provider usage metadata, not an actual provider invoice"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Est. Cost (INR)
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
              {formatInr(review.estimatedCostInr, review.costAvailable)}
            </div>
          </div>
        </div>

        <div className="p-4 flex-1 space-y-4">
          {!isSuccess ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">{reviewerLabel} peer-review call failed</div>
                <div>{review.errorMessage || 'Structured evaluation could not be completed.'}</div>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2 flex-wrap">
                <span className="font-medium">{review.assessmentNotice}</span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {review.scoredCriteriaCount}/5 scored
                  {review.unverifiableCriteriaCount > 0
                    ? ` · ${review.unverifiableCriteriaCount} uncertain/unverifiable`
                    : ''}
                </span>
              </div>

              {/* 5 Fixed Criteria */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Criteria Breakdown
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D0F14]">
                  {review.criteria.map((c) => (
                    <div key={c.key} className="p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {c.label}
                        </span>
                        {criterionBadge(c)}
                      </div>
                      {c.note && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {c.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              {review.summary && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Evaluation Summary
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#0D0F14] border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    {review.summary}
                  </p>
                </div>
              )}

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Strengths
                  </div>
                  {review.strengths.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {review.strengths.map((s, idx) => (
                        <li key={`str-${idx}`}>{s}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-xs text-slate-500 italic">None noted.</div>
                  )}
                </div>

                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Weaknesses
                  </div>
                  {review.weaknesses.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {review.weaknesses.map((w, idx) => (
                        <li key={`wk-${idx}`}>{w}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-xs text-slate-500 italic">None noted.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-slate-50 dark:bg-[#0B0C10]">
      {/* Header */}
      <header className="h-14 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#0B0C10]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <FlaskConical className="w-4 h-4 text-[#5252E8] dark:text-indigo-400 shrink-0" />
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              AI Evaluation Lab
            </h1>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              · OpenAI GPT vs Google Gemini
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {evaluations.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select saved evaluation"
                value={selectedEvalId}
                onChange={(e) => setSelectedEvalId(e.target.value)}
                className="max-w-[180px] sm:max-w-[260px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111318] text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#5252E8] cursor-pointer truncate"
              >
                {evaluations.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} · {formatIsoTime(ev.executedAtIso)}
                  </option>
                ))}
              </select>
              {activeEvaluation && !isDemoMode && (
                <button
                  type="button"
                  onClick={() => void onDeleteEvaluation(activeEvaluation.id)}
                  title="Delete selected evaluation"
                  aria-label="Delete selected evaluation"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-500 hover:border-rose-500/40 bg-slate-50 dark:bg-[#111318] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111318] text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Demo Notice */}
          {isDemoMode && (
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200">
                <Info className="w-4 h-4 text-[#5252E8] dark:text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Demo Mode active:</span> Comparisons and cross-evaluations run
                  locally with synthetic OpenAI and Gemini sample data without calling live APIs.
                </div>
              </div>
              <button
                type="button"
                onClick={onExitDemo}
                className="px-3 py-1.5 rounded-lg bg-[#5252E8] hover:bg-[#4444d6] text-white text-xs font-medium cursor-pointer shrink-0"
              >
                Sign in for live runs
              </button>
            </div>
          )}

          {/* OpenAI + Gemini BYOK Readiness Strip */}
          {!isDemoMode && (!openaiKeyConnected || !geminiKeyConnected) && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">OpenAI and Gemini BYOK API keys required</div>
                  <div className="text-amber-800/90 dark:text-amber-200/80 mt-0.5">
                    OpenAI: {openaiKeyConnected ? 'Connected' : 'Not configured'} · Google Gemini:{' '}
                    {geminiKeyConnected ? 'Connected' : 'Not configured'}. Both providers run strictly using your own
                    API keys.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onNavigateToSettings}
                className="px-3 py-1.5 rounded-lg bg-[#5252E8] hover:bg-[#4444d6] text-white text-xs font-medium cursor-pointer shrink-0"
              >
                Open Settings & API Keys
              </button>
            </div>
          )}

          {/* Stage 1: Model Comparison Form */}
          <form
            onSubmit={(e) => void handleCompareSubmit(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 lg:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#5252E8] dark:text-indigo-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  1. Model Comparison
                </h2>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Uses your own OpenAI &amp; Gemini API keys · Estimated API costs in INR
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="eval-openai-model"
                  className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <span>OpenAI GPT Model</span>
                  <span
                    className={`text-[11px] ${
                      openaiKeyConnected
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {openaiKeyConnected ? 'Key ready' : 'Key missing'}
                  </span>
                </label>
                <select
                  id="eval-openai-model"
                  value={openaiModel}
                  onChange={(e) => setOpenaiModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#5252E8]"
                >
                  {openaiModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="eval-gemini-model"
                  className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <span>Google Gemini Model</span>
                  <span
                    className={`text-[11px] ${
                      geminiKeyConnected
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {geminiKeyConnected ? 'Key ready' : 'Key missing'}
                  </span>
                </label>
                <select
                  id="eval-gemini-model"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#5252E8]"
                >
                  {geminiModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="eval-shared-prompt"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Shared Prompt <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="eval-shared-prompt"
                rows={4}
                required
                maxLength={12000}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Enter one shared prompt to send to both OpenAI GPT and Google Gemini in parallel..."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] text-xs text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5252E8]"
              />
            </div>

            {evalError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{evalError}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Parallel execution of <span className="font-mono font-medium">{openaiModel}</span> &amp;{' '}
                <span className="font-mono font-medium">{geminiModel}</span> · Failures handled independently
              </div>

              <button
                type="submit"
                disabled={runningComparison || !promptText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5252E8] hover:bg-[#4444d6] disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {runningComparison ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>{runningComparison ? 'Comparing Models...' : 'Compare Models'}</span>
              </button>
            </div>
          </form>

          {/* Active Comparison & Cross-Evaluation Results */}
          {activeEvaluation && (
            <div className="space-y-6">
              {/* Prompt Header + Combined Comparison Cost */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {activeEvaluation.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {activeEvaluation.promptText}
                  </p>
                </div>

                <div
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] px-3.5 py-2 shrink-0"
                  title="Estimated API cost based on provider usage metadata, not an actual provider invoice"
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Combined Comparison Cost
                  </div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {formatInr(
                      activeEvaluation.summary.comparisonCostInr,
                      activeEvaluation.summary.comparisonCostStatus
                    )}
                  </div>
                </div>
              </div>

              {/* Side-by-Side Model Comparison Outputs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {renderComparisonCard(activeEvaluation.openaiRun, 'OpenAI GPT')}
                {renderComparisonCard(activeEvaluation.geminiRun, 'Google Gemini')}
              </div>

              {/* Stage 2: Optional Cross-Model Evaluation */}
              {bothComparisonSucceeded && (
                <section className="space-y-4">
                  {(!activeEvaluation.crossEvaluation || !crossEvalCompleted) && (
                    <div className="rounded-xl border border-[#5252E8]/35 bg-[#5252E8]/5 dark:bg-[#5252E8]/10 p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3 max-w-2xl">
                        <Sparkles className="w-4 h-4 text-[#5252E8] dark:text-indigo-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            2. Optional Cross-Model Evaluation
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            Send the original prompt and each model&apos;s anonymized response to the opposing model in
                            parallel without regenerating the original answers.{' '}
                            <span className="font-semibold text-slate-800 dark:text-white">
                              Consumes 2 additional API calls
                            </span>{' '}
                            using your OpenAI and Gemini keys.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={runningCrossEval}
                        onClick={() => void handleTriggerCrossEval()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5252E8] hover:bg-[#4444d6] disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        {runningCrossEval ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Scale className="w-4 h-4" />
                        )}
                        <span>
                          {runningCrossEval
                            ? 'Cross-Evaluating...'
                            : activeEvaluation.crossEvaluation
                              ? 'Retry Failed Peer Review'
                              : 'Cross-Evaluate Responses'}
                        </span>
                      </button>
                    </div>
                  )}

                  {activeEvaluation.crossEvaluation && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Scale className="w-4 h-4 text-[#5252E8] dark:text-indigo-400" />
                          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            2. Cross-Model Peer Evaluation Results
                          </h2>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-md px-2.5 py-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          AI peer-review assessments — not verified accuracy
                        </span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                        {renderPeerReviewCard(
                          activeEvaluation.crossEvaluation.reviewOfOpenAi,
                          'OpenAI GPT',
                          'Google Gemini'
                        )}
                        {renderPeerReviewCard(
                          activeEvaluation.crossEvaluation.reviewOfGemini,
                          'Google Gemini',
                          'OpenAI GPT'
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Stage 3: Performance & Cost Summary */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 lg:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#5252E8] dark:text-indigo-400" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      3. Performance and Cost Summary
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    All INR amounts are estimated API costs based on reported usage, not official invoices
                  </span>
                </div>

                {/* Winner Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Faster Model</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {formatWinner(activeEvaluation.summary.fasterModel, activeEvaluation)}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Coins className="w-3.5 h-3.5" />
                      <span>Lower-Cost Model</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {formatWinner(activeEvaluation.summary.lowerCostModel, activeEvaluation)}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>More Token-Efficient</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {formatWinner(activeEvaluation.summary.moreTokenEfficientModel, activeEvaluation)}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Scale className="w-3.5 h-3.5" />
                      <span>Higher Peer-Review Score</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {activeEvaluation.summary.peerReviewComparable
                        ? formatWinner(activeEvaluation.summary.higherPeerReviewModel, activeEvaluation)
                        : 'Not comparable'}
                    </div>
                  </div>
                </div>

                {/* Peer-review comparability note */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#151821] px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>{activeEvaluation.summary.peerReviewComparisonNote}</span>
                </div>

                {/* Cost & Token Breakdown Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3 space-y-1">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Individual Model Execution Costs
                    </div>
                    <div className="text-xs text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                      OpenAI:{' '}
                      <span className="font-semibold">
                        {formatInr(
                          activeEvaluation.summary.openaiComparisonCostInr,
                          activeEvaluation.openaiRun.costAvailable
                        )}
                      </span>
                    </div>
                    <div className="text-xs text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                      Gemini:{' '}
                      <span className="font-semibold">
                        {formatInr(
                          activeEvaluation.summary.geminiComparisonCostInr,
                          activeEvaluation.geminiRun.costAvailable
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3 space-y-1">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cross-Evaluation Costs
                    </div>
                    {activeEvaluation.crossEvaluation ? (
                      <>
                        <div className="text-xs text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          Gemini Review:{' '}
                          <span className="font-semibold">
                            {formatInr(
                              activeEvaluation.summary.geminiReviewCostInr,
                              activeEvaluation.crossEvaluation.reviewOfOpenAi.costAvailable
                            )}
                          </span>
                        </div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          OpenAI Review:{' '}
                          <span className="font-semibold">
                            {formatInr(
                              activeEvaluation.summary.openaiReviewCostInr,
                              activeEvaluation.crossEvaluation.reviewOfGemini.costAvailable
                            )}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          Subtotal:{' '}
                          {formatInr(
                            activeEvaluation.summary.crossEvalCostInr,
                            activeEvaluation.summary.crossEvalCostStatus
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Not executed (0 additional API calls)
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161922] p-3 space-y-1">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Total Tokens Consumed
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                      {typeof activeEvaluation.summary.totalTokensConsumed === 'number'
                        ? activeEvaluation.summary.totalTokensConsumed.toLocaleString()
                        : 'Unavailable'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {activeEvaluation.summary.totalTokensPartial
                        ? 'Partial (some call metadata unavailable)'
                        : activeEvaluation.crossEvaluation
                          ? 'Across comparison + cross-evaluation calls'
                          : 'Across comparison calls'}
                    </div>
                  </div>

                  <div
                    className="rounded-lg border border-[#5252E8]/40 bg-[#5252E8]/10 p-3 space-y-1"
                    title="Estimated total API cost in INR based on provider usage metadata, not an official invoice"
                  >
                    <div className="text-[11px] font-medium text-[#5252E8] dark:text-indigo-300">
                      Total Estimated Cost (INR)
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {formatInr(
                        activeEvaluation.summary.totalCostInr,
                        activeEvaluation.summary.totalCostStatus
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Estimated API cost (not an invoice)
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  Info,
  Loader2,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import type {
  ExecutionHistoryItem,
  ReconciledSpendBucket,
  UsageDashboardRange,
  UsageDashboardSummary,
} from '../types/workspace';

interface UsageDashboardViewProps {
  isDemoMode: boolean;
  onExitDemo: () => void;
  summary: UsageDashboardSummary | null;
  range: UsageDashboardRange;
  loading: boolean;
  error: string;
  onChangeRange: (range: UsageDashboardRange) => void;
  onRefresh: () => void;
  onOpenMobileSidebar: () => void;
}

const RANGE_OPTIONS: Array<{ id: UsageDashboardRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
];

const FEATURE_DISPLAY: Record<string, string> = {
  chat: 'AI Chat',
  daily_brief: 'Daily Brief',
  evaluation: 'AI Evaluation Lab',
  knowledge_base: 'Knowledge Base',
};

function formatInr(value: number | null | undefined, available = true): string {
  if (!available || typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Cost unavailable';
  }
  if (value === 0) return '₹0.00';
  if (value < 0.01) return `₹${value.toFixed(4)}`;
  if (value < 10) return `₹${value.toFixed(3)}`;
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatUsd(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'USD unavailable';
  if (value === 0) return '$0.0000';
  if (value < 0.01) return `$${value.toFixed(5)}`;
  return `$${value.toFixed(4)}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function fxSourceLabel(source: string): string {
  if (source === 'env_override') return 'Configured Reference Rate';
  if (source === 'frankfurter_ecb_cached') return 'Daily ECB/Frankfurter Rate';
  return 'Reference Fallback Rate';
}

export function UsageDashboardView({
  isDemoMode,
  onExitDemo,
  summary,
  range,
  loading,
  error,
  onChangeRange,
  onRefresh,
  onOpenMobileSidebar,
}: UsageDashboardViewProps) {
  const { theme, toggleTheme } = useTheme();
  const [expandedExecId, setExpandedExecId] = useState<string | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const reconciliation = useMemo(() => {
    if (!summary) {
      return { featureTotal: 0, providerTotal: 0, operationTotal: 0, isReconciled: true };
    }
    const featureTotal = Number(
      summary.byFeature.reduce((acc, b) => acc + b.estimatedCostInr, 0).toFixed(6)
    );
    const providerTotal = Number(
      summary.byProvider.reduce((acc, b) => acc + b.estimatedCostInr, 0).toFixed(6)
    );
    const operationTotal = Number(
      summary.byOperation.reduce((acc, b) => acc + b.estimatedCostInr, 0).toFixed(6)
    );
    const total = Number(summary.totalEstimatedCostInr.toFixed(6));
    const isReconciled =
      Math.abs(featureTotal - total) <= 0.0001 &&
      Math.abs(providerTotal - total) <= 0.0001 &&
      Math.abs(operationTotal - total) <= 0.0001;
    return { featureTotal, providerTotal, operationTotal, isReconciled };
  }, [summary]);

  const maxDailyInr = useMemo(() => {
    if (!summary || summary.dailySeries.length === 0) return 0;
    return Math.max(...summary.dailySeries.map((d) => d.estimatedCostInr), 0);
  }, [summary]);

  const renderBreakdownPanel = (
    title: string,
    subtitle: string,
    buckets: ReconciledSpendBucket[],
    totalInr: number
  ) => (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
          {formatInr(totalInr)}
        </span>
      </div>

      {buckets.length === 0 ? (
        <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
          No executions recorded in this period.
        </div>
      ) : (
        <div className="space-y-3">
          {buckets.map((bucket) => {
            const pct = totalInr > 0 ? Math.min(100, (bucket.estimatedCostInr / totalInr) * 100) : 0;
            return (
              <div key={bucket.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {bucket.label}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {bucket.invocationsCount} {bucket.invocationsCount === 1 ? 'call' : 'calls'}
                      {bucket.reportedTokens > 0
                        ? ` · ${bucket.reportedTokens.toLocaleString()} tok`
                        : ''}
                      {bucket.searchCredits > 0 ? ` · ${bucket.searchCredits} credits` : ''}
                      {bucket.unknownCostInvocationsCount > 0
                        ? ` · ${bucket.unknownCostInvocationsCount} unknown cost`
                        : ''}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white shrink-0 tabular-nums">
                    {bucket.knownCostInvocationsCount === 0 && bucket.unknownCostInvocationsCount > 0
                      ? 'Cost unavailable'
                      : formatInr(bucket.estimatedCostInr)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#1B1F2A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#5252E8] transition-all duration-300"
                    style={{ width: `${pct > 0 ? Math.max(pct, 2) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderExecutionCostBadge = (exec: ExecutionHistoryItem) => {
    if (exec.costStatus === 'unavailable' || exec.estimatedCostInr === null) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-600 dark:text-amber-400">
          Cost unavailable
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
        <span>Est. {formatInr(exec.estimatedCostInr)}</span>
        {exec.costStatus === 'partial' && (
          <span className="text-[10px] font-sans font-medium text-amber-600 dark:text-amber-400">
            (partial)
          </span>
        )}
      </span>
    );
  };

  const chartSeries = summary?.dailySeries ?? [];
  const hoveredDay = hoveredDayIndex !== null ? chartSeries[hoveredDayIndex] ?? null : null;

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
            <BarChart3 className="w-4 h-4 text-[#5252E8] dark:text-indigo-400 shrink-0" />
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Usage &amp; Cost Dashboard
            </h1>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              · Estimated API Expenditure (INR)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isDemoMode && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111318] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#5252E8]/50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Refresh</span>
            </button>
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

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Demo Mode Notice */}
          {isDemoMode && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/20 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700 dark:text-indigo-200">
              <span>
                <strong>Explore Demo Mode:</strong> Displaying synthetic reconciled usage records across Chat, Daily Brief, AI Evaluation Lab, and Knowledge Base (including one honest unknown-cost call). Sign in with Google to inspect your own live API usage.
              </span>
              <button
                type="button"
                onClick={onExitDemo}
                className="px-3 py-1.5 rounded-lg bg-[#5252E8] hover:bg-[#4444d6] text-white font-medium cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {/* Filter Bar + FX Pill */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161922] border border-slate-200 dark:border-slate-800">
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeRange(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#5252E8] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {summary && (
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111318] border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 tabular-nums">
                1 USD = ₹{summary.activeExchangeRate.rate.toFixed(2)} ·{' '}
                {fxSourceLabel(summary.activeExchangeRate.source)} ({summary.activeExchangeRate.effectiveDate})
              </div>
            )}
          </div>

          {/* Mandatory Estimated API Cost Disclaimer */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Estimated API Cost Disclosure:</span>{' '}
              {summary?.disclaimer ||
                'All monetary values in INR and USD are estimated API costs computed from provider-reported token/credit usage and stored pricing + FX snapshots — not official provider invoices.'}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/20 p-4 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading && !summary ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-12 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#5252E8]" />
              <span>Loading persisted usage ledger...</span>
            </div>
          ) : summary ? (
            <>
              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Total Est. Expenditure</span>
                    <Coins className="w-3.5 h-3.5 text-[#5252E8] dark:text-indigo-400" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                    {summary.totalRequests > 0 && summary.knownCostInvocationsCount === 0
                      ? 'Cost unavailable'
                      : formatInr(summary.totalEstimatedCostInr)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {summary.knownCostInvocationsCount > 0
                      ? `${formatUsd(summary.totalEstimatedCostUsd)} USD · Est. API cost`
                      : 'No known-cost invocations'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Requests &amp; Reported Tokens
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                    {summary.totalRequests.toLocaleString()}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                      ({summary.totalInvocations} calls)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {summary.totalReportedTokens.toLocaleString()} tokens (In:{' '}
                    {summary.totalInputTokens.toLocaleString()} · Out:{' '}
                    {summary.totalOutputTokens.toLocaleString()})
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Avg. Known Cost / Request
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                    {summary.averageKnownCostPerRequestInr !== null
                      ? formatInr(summary.averageKnownCostPerRequestInr)
                      : 'Cost unavailable'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Across {summary.knownCostRequestsCount} fully-costed{' '}
                    {summary.knownCostRequestsCount === 1 ? 'request' : 'requests'}
                    {summary.totalCachedInputTokens > 0
                      ? ` · ${summary.totalCachedInputTokens.toLocaleString()} cached`
                      : ''}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Unknown Cost &amp; Search Credits</span>
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                    {summary.unknownCostRequestsCount}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                      unknown {summary.unknownCostRequestsCount === 1 ? 'exec' : 'execs'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {summary.unknownCostInvocationsCount} unavailable calls ·{' '}
                    {summary.totalSearchCredits} Tavily credits
                  </div>
                </div>
              </div>

              {/* Daily Expenditure Chart */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Daily Estimated Expenditure (INR)
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {hoveredDay
                        ? `${hoveredDay.label} (${hoveredDay.date}): Est. ${formatInr(hoveredDay.estimatedCostInr)} across ${hoveredDay.requestsCount} requests (${hoveredDay.reportedTokens.toLocaleString()} tokens)`
                        : 'Hover or focus a day bar to inspect daily requests, tokens, and estimated INR spend.'}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {reconciliation.isReconciled
                        ? 'Feature, provider & operation totals reconciled'
                        : 'Reconciliation check mismatch'}
                    </span>
                  </div>
                </div>

                {chartSeries.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No usage activity recorded in this time range.
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <div className="min-w-[520px]">
                      <svg
                        viewBox="0 0 760 190"
                        className="w-full h-48 overflow-visible"
                        role="img"
                        aria-label="Daily estimated API expenditure in Indian Rupees"
                      >
                        {[0.25, 0.5, 0.75, 1].map((frac) => {
                          const y = 150 - frac * 120;
                          return (
                            <g key={frac}>
                              <line
                                x1={38}
                                y1={y}
                                x2={748}
                                y2={y}
                                stroke="currentColor"
                                className="text-slate-200 dark:text-slate-800/90"
                                strokeDasharray="3 3"
                              />
                              <text
                                x={32}
                                y={y + 3}
                                textAnchor="end"
                                className="fill-slate-400 text-[9px] font-mono"
                              >
                                {maxDailyInr > 0
                                  ? `₹${(maxDailyInr * frac < 0.1 ? (maxDailyInr * frac).toFixed(3) : (maxDailyInr * frac).toFixed(2))}`
                                  : '₹0'}
                              </text>
                            </g>
                          );
                        })}

                        <line
                          x1={38}
                          y1={150}
                          x2={748}
                          y2={150}
                          stroke="currentColor"
                          className="text-slate-300 dark:text-slate-700"
                        />

                        {chartSeries.map((pt, idx) => {
                          const slotWidth = 700 / chartSeries.length;
                          const barWidth = Math.max(6, Math.min(34, slotWidth * 0.62));
                          const x = 44 + idx * slotWidth + (slotWidth - barWidth) / 2;
                          const height =
                            maxDailyInr > 0 && pt.estimatedCostInr > 0
                              ? Math.max(4, (pt.estimatedCostInr / maxDailyInr) * 120)
                              : pt.requestsCount > 0
                                ? 3
                                : 0;
                          const y = 150 - height;
                          const showLabel =
                            chartSeries.length <= 10 ||
                            idx === 0 ||
                            idx === chartSeries.length - 1 ||
                            idx % Math.ceil(chartSeries.length / 8) === 0;
                          const active = hoveredDayIndex === idx;

                          return (
                            <g
                              key={pt.date}
                              onMouseEnter={() => setHoveredDayIndex(idx)}
                              onMouseLeave={() => setHoveredDayIndex(null)}
                              className="cursor-pointer"
                            >
                              <rect
                                x={44 + idx * slotWidth}
                                y={20}
                                width={slotWidth}
                                height={145}
                                fill="transparent"
                              />
                              {height > 0 && (
                                <rect
                                  x={x}
                                  y={y}
                                  width={barWidth}
                                  height={height}
                                  rx={3}
                                  fill={
                                    pt.unknownCostInvocationsCount > 0 && pt.estimatedCostInr === 0
                                      ? '#F59E0B'
                                      : active
                                        ? '#7C7CFF'
                                        : '#5252E8'
                                  }
                                />
                              )}
                              {showLabel && (
                                <text
                                  x={x + barWidth / 2}
                                  y={170}
                                  textAnchor="middle"
                                  className="fill-slate-500 dark:fill-slate-400 text-[9px]"
                                >
                                  {pt.label}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>
                )}
              </section>

              {/* Reconciled Breakdowns */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {renderBreakdownPanel(
                  'Spending by Feature',
                  'Chat, Daily Brief, Eval Lab & Knowledge Base',
                  summary.byFeature,
                  reconciliation.featureTotal
                )}
                {renderBreakdownPanel(
                  'Spending by Provider',
                  'Gemini, OpenAI, Anthropic & Tavily',
                  summary.byProvider,
                  reconciliation.providerTotal
                )}
                {renderBreakdownPanel(
                  'Spending by Operation',
                  'Includes Email Analysis & Web Research',
                  summary.byOperation,
                  reconciliation.operationTotal
                )}
              </div>

              {/* Recent Execution History */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Recent Execution History
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Click any execution to inspect individual provider invocations and immutable stored pricing/FX snapshots.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Showing {summary.recentExecutions.length} recent executions
                  </span>
                </div>

                {summary.recentExecutions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No recorded executions in this time window yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {summary.recentExecutions.map((exec) => {
                      const expanded = expandedExecId === exec.executionId;
                      return (
                        <div key={exec.executionId} className="bg-white dark:bg-[#111318]">
                          <button
                            type="button"
                            onClick={() => setExpandedExecId(expanded ? null : exec.executionId)}
                            className="w-full px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-[#151821] transition-colors flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#5252E8]/15 text-[#5252E8] dark:text-indigo-300">
                                  {FEATURE_DISPLAY[exec.feature] || exec.feature}
                                </span>
                                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {exec.title}
                                </span>
                                {exec.executionStatus !== 'success' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                                    <AlertTriangle className="w-3 h-3" />
                                    {exec.executionStatus}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                                <span>{formatDateTime(exec.executedAtIso)}</span>
                                <span>·</span>
                                <span>{(exec.durationMs / 1000).toFixed(2)}s</span>
                                <span>·</span>
                                <span>{exec.models.join(', ') || 'system'}</span>
                                <span>·</span>
                                <span>
                                  {exec.reportedTotalTokens !== null
                                    ? `${exec.reportedTotalTokens.toLocaleString()} tokens`
                                    : 'Tokens unavailable'}
                                </span>
                                {exec.searchCredits > 0 && (
                                  <>
                                    <span>·</span>
                                    <span>{exec.searchCredits} search credits</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              {renderExecutionCostBadge(exec)}
                              {expanded ? (
                                <ChevronUp className="w-4 h-4 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                          </button>

                          {expanded && (
                            <div className="px-5 pb-4 pt-1 bg-slate-50/70 dark:bg-[#0D0F15] border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                                Child Provider Invocations ({exec.invocations.length}) · Execution ID:{' '}
                                <span className="font-mono">{exec.executionId}</span>
                              </div>
                              <div className="space-y-2">
                                {exec.invocations.map((inv) => (
                                  <div
                                    key={inv.invocationId}
                                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] p-3 text-xs space-y-1.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
                                        <span className="capitalize">{inv.provider}</span>
                                        <span className="text-slate-400">·</span>
                                        <span className="font-mono">{inv.model}</span>
                                        <span className="text-slate-400">·</span>
                                        <span className="text-slate-500 dark:text-slate-400">
                                          {inv.operation.replace(/_/g, ' ')}
                                        </span>
                                      </div>
                                      <span className="font-mono font-semibold tabular-nums">
                                        {inv.costStatus === 'known'
                                          ? `Est. ${formatInr(inv.estimatedCostInr)} (${formatUsd(inv.estimatedCostUsd)})`
                                          : 'Cost unavailable'}
                                      </span>
                                    </div>

                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                                      <span>Duration: {(inv.durationMs / 1000).toFixed(2)}s</span>
                                      {inv.inputTokens !== null && <span>In: {inv.inputTokens.toLocaleString()}</span>}
                                      {inv.cachedInputTokens > 0 && (
                                        <span>Cached: {inv.cachedInputTokens.toLocaleString()}</span>
                                      )}
                                      {inv.cacheWriteTokens > 0 && (
                                        <span>Cache Write: {inv.cacheWriteTokens.toLocaleString()}</span>
                                      )}
                                      {inv.outputTokens !== null && (
                                        <span>Out: {inv.outputTokens.toLocaleString()}</span>
                                      )}
                                      {inv.reasoningTokens > 0 && (
                                        <span>Reasoning (in Out): {inv.reasoningTokens.toLocaleString()}</span>
                                      )}
                                      {inv.searchCredits !== null && <span>Search Credits: {inv.searchCredits}</span>}
                                      <span>
                                        FX Snapshot: ₹{inv.exchangeRateSnapshot.rate.toFixed(2)}/USD (
                                        {inv.exchangeRateSnapshot.effectiveDate})
                                      </span>
                                    </div>

                                    {inv.unavailableReason && (
                                      <div className="text-[11px] text-amber-700 dark:text-amber-300">
                                        {inv.unavailableReason}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Reference Pricing & FX Registry */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111318] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPricingOpen((v) => !v)}
                  className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <span>Reference Provider Pricing Registry &amp; FX Assumptions ({summary.pricingRegistry.length} entries)</span>
                  {pricingOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {pricingOpen && (
                  <div className="px-5 pb-4 overflow-x-auto border-t border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs mt-3">
                      <thead>
                        <tr className="text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                          <th className="py-2 pr-3 font-medium">Model</th>
                          <th className="py-2 pr-3 font-medium">Provider</th>
                          <th className="py-2 pr-3 font-medium">Input / 1M</th>
                          <th className="py-2 pr-3 font-medium">Cached / 1M</th>
                          <th className="py-2 pr-3 font-medium">Output / 1M</th>
                          <th className="py-2 pr-3 font-medium">Credit / Emb</th>
                          <th className="py-2 pr-3 font-medium">Effective</th>
                          <th className="py-2 font-medium">Docs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono text-[11px] tabular-nums">
                        {summary.pricingRegistry.map((entry) => (
                          <tr key={entry.modelId}>
                            <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{entry.modelId}</td>
                            <td className="py-2 pr-3 font-sans capitalize text-slate-600 dark:text-slate-300">{entry.provider}</td>
                            <td className="py-2 pr-3">{entry.inputUsdPer1M !== null ? `$${entry.inputUsdPer1M}` : '—'}</td>
                            <td className="py-2 pr-3">{entry.cachedInputUsdPer1M !== null ? `$${entry.cachedInputUsdPer1M}` : '—'}</td>
                            <td className="py-2 pr-3">{entry.outputUsdPer1M !== null ? `$${entry.outputUsdPer1M}` : '—'}</td>
                            <td className="py-2 pr-3">
                              {entry.usdPerCredit !== null
                                ? `$${entry.usdPerCredit}/cr`
                                : entry.embeddingUsdPer1M !== null
                                  ? `$${entry.embeddingUsdPer1M}/1M`
                                  : '—'}
                            </td>
                            <td className="py-2 pr-3 text-slate-500 dark:text-slate-400">{entry.effectiveDate}</td>
                            <td className="py-2">
                              <a
                                href={entry.pricingSource}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-sans text-[#5252E8] dark:text-indigo-400 hover:underline"
                              >
                                <span>Source</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronUp,
  FileText,
  Quote,
  ShieldCheck,
} from "lucide-react";
import { CitationDrawer } from "@/components/CitationDrawer";
import type {
  Finding,
  FindingSeverity,
  FindingStatus,
  ReviewDecision,
  ReviewRecord,
} from "@/lib/schemas";

export interface ReviewWorkspaceProps {
  review: ReviewRecord;
}

const SEVERITY_ORDER: Record<FindingSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const DECISION_META: Record<
  ReviewDecision,
  { label: string; badgeClass: string; dotClass: string }
> = {
  approved: {
    label: "Approved",
    badgeClass: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
    dotClass: "bg-emerald-600",
  },
  approved_with_conditions: {
    label: "Conditional",
    badgeClass: "border-sky-600/20 bg-sky-500/10 text-sky-700",
    dotClass: "bg-sky-600",
  },
  needs_revision: {
    label: "Needs revision",
    badgeClass: "border-amber-600/25 bg-amber-500/10 text-amber-800",
    dotClass: "bg-amber-600",
  },
  rejected: {
    label: "Rejected",
    badgeClass: "border-rose-600/20 bg-rose-500/10 text-rose-700",
    dotClass: "bg-rose-600",
  },
  pending: {
    label: "Pending",
    badgeClass: "border-slate-300 bg-slate-500/10 text-slate-700",
    dotClass: "bg-slate-500",
  },
};

const SEVERITY_META: Record<
  FindingSeverity,
  { label: string; badgeClass: string }
> = {
  critical: {
    label: "Critical",
    badgeClass: "border-rose-600/20 bg-rose-500/10 text-rose-700",
  },
  high: {
    label: "High",
    badgeClass: "border-orange-600/25 bg-orange-500/10 text-orange-800",
  },
  medium: {
    label: "Medium",
    badgeClass: "border-amber-600/25 bg-amber-500/10 text-amber-800",
  },
  low: {
    label: "Low",
    badgeClass: "border-slate-300 bg-slate-500/10 text-slate-700",
  },
};

const FINDING_STATUS_LABEL: Record<FindingStatus, string> = {
  open: "Open",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

const UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUtcTimestamp(iso: string): string {
  return `${UTC_DATE_FORMATTER.format(new Date(iso))} UTC`;
}

function getRiskBarClass(score: number): string {
  if (score >= 70) {
    return "bg-rose-600";
  }
  if (score >= 50) {
    return "bg-amber-500";
  }
  if (score >= 30) {
    return "bg-sky-600";
  }
  return "bg-emerald-600";
}

function formatChunkIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function ReviewWorkspace({ review }: ReviewWorkspaceProps) {
  const [activeChunkId, setActiveChunkId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<
    FindingSeverity | "all"
  >("all");
  const chunkRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const orderedChunks = useMemo(
    () => [...review.chunks].sort((a, b) => a.index - b.index),
    [review.chunks]
  );

  const chunkById = useMemo(
    () => new Map(orderedChunks.map((chunk) => [chunk.id, chunk])),
    [orderedChunks]
  );

  const chunkFindingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const finding of review.verdict.findings) {
      for (const chunkId of finding.citedChunkIds) {
        counts.set(chunkId, (counts.get(chunkId) ?? 0) + 1);
      }
    }
    return counts;
  }, [review.verdict.findings]);

  const sortedFindings = useMemo<Finding[]>(() => {
    const base = [...review.verdict.findings].sort((a, b) => {
      const severityDiff =
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (severityDiff !== 0) {
        return severityDiff;
      }
      return b.confidence - a.confidence;
    });
    if (severityFilter === "all") {
      return base;
    }
    return base.filter((finding) => finding.severity === severityFilter);
  }, [review.verdict.findings, severityFilter]);

  const totalTokens = useMemo(
    () => orderedChunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
    [orderedChunks]
  );

  const severityCounts = useMemo(() => {
    const counts: Record<FindingSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const finding of review.verdict.findings) {
      counts[finding.severity] += 1;
    }
    return counts;
  }, [review.verdict.findings]);

  useEffect(() => {
    if (!activeChunkId) {
      return;
    }
    const target = chunkRefs.current[activeChunkId];
    if (!target) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [activeChunkId]);

  function handleSelectChunk(chunkId: string) {
    setActiveChunkId(chunkId);
    setDrawerOpen(true);
  }

  const decisionMeta = DECISION_META[review.verdict.decision];
  const groundednessPct = Math.round(review.verdict.groundednessScore * 100);

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 lg:h-dvh lg:overflow-hidden">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 lg:flex-nowrap lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Queue
            </Link>
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900">
                {review.documentTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{review.documentType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {review.id}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
              {review.framework}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${decisionMeta.badgeClass}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${decisionMeta.dotClass}`}
                aria-hidden="true"
              />
              {decisionMeta.label}
            </span>
            <div className="hidden h-4 w-px bg-slate-200 md:block" />
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="text-slate-600">
                Risk{" "}
                <strong className="font-semibold text-slate-900">
                  {review.verdict.riskScore}
                </strong>
                /100
              </span>
              <span className="text-slate-600">
                Grounded{" "}
                <strong className="font-semibold text-slate-900">
                  {groundednessPct}%
                </strong>
              </span>
              <span className="hidden rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 xl:inline-flex">
                {review.verdict.modelId}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section
          aria-label="Source document chunks"
          className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50 lg:w-[48%] lg:border-b-0 lg:border-r xl:w-[49%]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 lg:px-5">
            <div className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 text-slate-500"
                aria-hidden="true"
              />
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
                Source Document
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
              <span>{orderedChunks.length} chunks</span>
              <span aria-hidden="true">·</span>
              <span>{totalTokens.toLocaleString("en-US")} tokens</span>
            </div>
          </div>

          <div className="space-y-2.5 p-4 lg:flex-1 lg:overflow-y-auto lg:p-5">
            {orderedChunks.map((chunk) => {
              const isActive = chunk.id === activeChunkId;
              const citedCount = chunkFindingCounts.get(chunk.id) ?? 0;

              return (
                <button
                  key={chunk.id}
                  ref={(node) => {
                    chunkRefs.current[chunk.id] = node;
                  }}
                  type="button"
                  onClick={() => handleSelectChunk(chunk.id)}
                  aria-pressed={isActive}
                  className={`block w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none ${
                    isActive
                      ? "border-slate-900 border-l-[3px] border-l-slate-900 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                            isActive
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                          }`}
                        >
                          #{formatChunkIndex(chunk.index)}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {chunk.sectionTitle}
                        </h3>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        {chunk.id} · p. {chunk.pageNumber}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                      {citedCount > 0 ? (
                        <span className="inline-flex items-center rounded-md border border-amber-600/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                          {citedCount}{" "}
                          {citedCount === 1 ? "finding" : "findings"}
                        </span>
                      ) : null}
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {chunk.tokenCount} tok
                      </span>
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                    {chunk.content}
                  </p>
                  {chunk.hash ? (
                    <p className="mt-2 font-mono text-[11px] text-slate-500">
                      {chunk.hash}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Compliance review findings"
          className="flex min-h-0 flex-1 flex-col bg-white lg:w-[52%] xl:w-[51%]"
        >
          <div className="min-h-0 flex-1 lg:overflow-y-auto">
            <div className="border-b border-slate-200 bg-slate-50/70 p-4 lg:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-slate-700"
                    aria-hidden="true"
                  />
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
                    Compliance Verdict
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {formatUtcTimestamp(review.verdict.reviewedAt)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Decision
                  </p>
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${decisionMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${decisionMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      {decisionMeta.label}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Risk Score
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {review.verdict.riskScore} / 100
                    </span>
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-sm bg-slate-200"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full ${getRiskBarClass(review.verdict.riskScore)}`}
                        style={{ width: `${review.verdict.riskScore}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Groundedness
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                    {groundednessPct}%{" "}
                    <span className="font-mono text-[11px] font-normal text-slate-500">
                      ({review.verdict.modelId})
                    </span>
                  </p>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                {review.verdict.summary}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Frameworks:
                </span>
                {review.verdict.frameworksChecked.map((fw) => (
                  <span
                    key={fw}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700"
                  >
                    {fw}
                  </span>
                ))}
              </div>

              {review.verdict.reviewerNotes ? (
                <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">
                    Reviewer note:{" "}
                  </span>
                  {review.verdict.reviewerNotes}
                </div>
              ) : null}
            </div>

            <div className="p-4 lg:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900 tabular-nums">
                  Findings ({sortedFindings.length} of{" "}
                  {review.verdict.findings.length})
                </h2>

                <div
                  className="flex flex-wrap items-center gap-1"
                  role="group"
                  aria-label="Filter findings by severity"
                >
                  {(
                    [
                      { key: "all", label: "All", count: review.verdict.findings.length },
                      { key: "critical", label: "Critical", count: severityCounts.critical },
                      { key: "high", label: "High", count: severityCounts.high },
                      { key: "medium", label: "Medium", count: severityCounts.medium },
                      { key: "low", label: "Low", count: severityCounts.low },
                    ] as const
                  ).map((filter) => {
                    const active = severityFilter === filter.key;
                    return (
                      <button
                        key={filter.key}
                        type="button"
                        onClick={() => setSeverityFilter(filter.key)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <span>{filter.label}</span>
                        <span
                          className={
                            active ? "text-slate-300" : "text-slate-500"
                          }
                        >
                          {filter.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 space-y-3">
                {sortedFindings.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                    No findings match the selected severity filter.
                  </div>
                ) : (
                  sortedFindings.map((finding) => {
                    const severityMeta = SEVERITY_META[finding.severity];
                    const confidencePct = Math.round(finding.confidence * 100);

                    return (
                      <article
                        key={finding.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${severityMeta.badgeClass}`}
                            >
                              {severityMeta.label}
                            </span>
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                              {finding.ruleCode}
                            </span>
                            <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                              {finding.framework}
                            </span>
                            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                              {FINDING_STATUS_LABEL[finding.status]}
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {confidencePct}% confidence
                          </span>
                        </div>

                        <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                          {finding.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-slate-600">
                          {finding.description}
                        </p>

                        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Recommendation
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                            {finding.recommendation}
                          </p>
                        </div>

                        <blockquote className="mt-3 border-l-2 border-slate-300 bg-slate-50/60 py-1.5 pl-3 pr-2 text-xs italic leading-relaxed text-slate-600">
                          <Quote
                            className="mr-1.5 inline h-3 w-3 text-slate-400"
                            aria-hidden="true"
                          />
                          {finding.excerpt}
                        </blockquote>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-[11px] font-medium text-slate-500">
                            Citations:
                          </span>
                          {finding.citedChunkIds.map((chunkId) => {
                            const chunk = chunkById.get(chunkId);
                            const isActive = chunkId === activeChunkId;
                            return (
                              <button
                                key={chunkId}
                                type="button"
                                onClick={() => handleSelectChunk(chunkId)}
                                aria-pressed={isActive}
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                                  isActive
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                                }`}
                              >
                                <span>
                                  {chunk
                                    ? `#${formatChunkIndex(chunk.index)}`
                                    : chunkId}
                                </span>
                                {chunk ? (
                                  <span
                                    className={
                                      isActive
                                        ? "text-slate-300"
                                        : "text-slate-500"
                                    }
                                  >
                                    p.{chunk.pageNumber}
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {drawerOpen ? (
              <CitationDrawer
                chunks={orderedChunks}
                activeChunkId={activeChunkId}
                onSelectChunk={handleSelectChunk}
                onClose={() => setDrawerOpen(false)}
              />
            ) : (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2">
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  Citation Inspector
                  {activeChunkId ? ` · ${activeChunkId}` : " (collapsed)"}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none"
                >
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Expand
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronUp,
  FileText,
  Flag,
  Loader2,
  MessageSquareText,
  Play,
  Quote,
  ShieldCheck,
} from "lucide-react";
import { AuditTrailDrawer } from "@/components/AuditTrailDrawer";
import { CitationDrawer } from "@/components/CitationDrawer";
import { DocumentChatPane } from "@/components/DocumentChatPane";
import { submitCheckerDecision } from "@/app/reviews/[id]/actions";
import type { DbReviewDecision, DbReviewStatus } from "@/lib/db";
import type {
  WorkspaceAuditEvent,
  WorkspaceFinding,
  WorkspacePayload,
  WorkspaceReview,
} from "@/lib/review-loader";
import {
  AiReviewDecisionSchema,
  AiReviewStatusSchema,
  VerifiedAiFindingSchema,
  type FindingSeverity,
} from "@/lib/schemas";

export interface ReviewWorkspaceProps {
  workspace: WorkspacePayload;
}

const RUBRIC_PRESETS = [
  "EU-AI-Act-2026-v1",
  "SOC2-Type-II-v1",
  "GDPR-Art35-v1",
  "HIPAA-RAG-v1",
] as const;

const SEVERITY_ORDER: Record<FindingSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const DECISION_META: Record<
  DbReviewDecision,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PASS: {
    label: "PASS",
    badgeClass: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
    dotClass: "bg-emerald-600",
  },
  NEEDS_CHECKER: {
    label: "NEEDS CHECKER",
    badgeClass: "border-amber-600/25 bg-amber-500/10 text-amber-800",
    dotClass: "bg-amber-600",
  },
  REJECT: {
    label: "REJECT",
    badgeClass: "border-rose-600/20 bg-rose-500/10 text-rose-700",
    dotClass: "bg-rose-600",
  },
};

const STATUS_META: Record<
  DbReviewStatus,
  { label: string; badgeClass: string }
> = {
  AI_EVALUATED: {
    label: "AI EVALUATED",
    badgeClass: "border-slate-300 bg-slate-500/10 text-slate-700",
  },
  APPROVED: {
    label: "APPROVED",
    badgeClass: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
  },
  FLAGGED: {
    label: "FLAGGED",
    badgeClass: "border-rose-600/20 bg-rose-500/10 text-rose-700",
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
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${UTC_DATE_FORMATTER.format(date)} UTC`;
}

function formatChunkIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function shortChunkId(id: string): string {
  return id.length > 10 ? id.slice(0, 8) : id;
}

function computeIdempotencyKey(
  documentId: string,
  rubricVersion: string
): string {
  const normalizedRubric =
    rubricVersion
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "default";

  return `review:${documentId.trim().toLowerCase()}:${normalizedRubric}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapApiReviewRow(raw: unknown): WorkspaceReview | null {
  if (!isRecord(raw)) {
    return null;
  }
  const decisionParsed = AiReviewDecisionSchema.safeParse(raw.decision);
  const statusParsed = AiReviewStatusSchema.safeParse(raw.status);
  if (
    typeof raw.id !== "string" ||
    typeof raw.document_id !== "string" ||
    typeof raw.rubric_version !== "string" ||
    typeof raw.idempotency_key !== "string" ||
    typeof raw.summary !== "string" ||
    typeof raw.created_at !== "string" ||
    !decisionParsed.success ||
    !statusParsed.success
  ) {
    return null;
  }

  const findingsParsed = VerifiedAiFindingSchema.array().safeParse(
    raw.findings
  );
  const findings: WorkspaceFinding[] = findingsParsed.success
    ? findingsParsed.data.map((finding, index) => ({
        id: `${raw.id}-finding-${index}`,
        ruleCode: finding.ruleCode,
        severity: finding.severity,
        title: finding.title,
        description: finding.description,
        recommendation: finding.recommendation,
        excerpt: finding.excerpt,
        confidence: finding.confidence,
        citationChunkId: finding.citationChunkId,
        citationVerified: finding.citationVerified,
        originalCitationChunkId: finding.originalCitationChunkId,
      }))
    : [];

  return {
    id: raw.id,
    documentId: raw.document_id,
    rubricVersion: raw.rubric_version,
    idempotencyKey: raw.idempotency_key,
    decision: decisionParsed.data,
    status: statusParsed.data,
    summary: raw.summary,
    findings,
    createdAt: raw.created_at,
  };
}

export function ReviewWorkspace({ workspace }: ReviewWorkspaceProps) {
  const router = useRouter();

  const [reviewOverride, setReviewOverride] = useState<WorkspaceReview | null>(
    null
  );
  const [localAuditEvents, setLocalAuditEvents] = useState<
    WorkspaceAuditEvent[]
  >([]);
  const review = reviewOverride ?? workspace.review;
  const auditEvents = useMemo(() => {
    const serverIds = new Set(workspace.auditEvents.map((event) => event.id));
    const serverHasAiEval = new Set(
      workspace.auditEvents
        .filter((event) => event.eventType === "AI_EVALUATED")
        .map((event) => event.reviewId)
    );
    const merged = [...workspace.auditEvents];
    for (const event of localAuditEvents) {
      if (serverIds.has(event.id)) {
        continue;
      }
      if (
        event.id.endsWith("-ai-evaluated-local") &&
        serverHasAiEval.has(event.reviewId)
      ) {
        continue;
      }
      merged.push(event);
    }
    return merged;
  }, [workspace.auditEvents, localAuditEvents]);
  const [activeChunkId, setActiveChunkId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [auditOpen, setAuditOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"compliance" | "chat">(
    "compliance"
  );
  const [severityFilter, setSeverityFilter] = useState<
    FindingSeverity | "all"
  >("all");
  const [rubricVersion, setRubricVersion] = useState<string>(
    workspace.review?.rubricVersion ?? RUBRIC_PRESETS[0]
  );
  const [isRunningReview, setIsRunningReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [checkerNote, setCheckerNote] = useState("");
  const [isSubmittingChecker, setIsSubmittingChecker] = useState(false);
  const [checkerFeedback, setCheckerFeedback] = useState<string | null>(null);
  const [checkerError, setCheckerError] = useState<string | null>(null);

  const chunkRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const orderedChunks = useMemo(
    () => [...workspace.chunks].sort((a, b) => a.chunkIndex - b.chunkIndex),
    [workspace.chunks]
  );

  const chunkById = useMemo(
    () => new Map(orderedChunks.map((chunk) => [chunk.id, chunk])),
    [orderedChunks]
  );

  const totalTokens = useMemo(
    () => orderedChunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
    [orderedChunks]
  );

  const chunkFindingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (!review) {
      return counts;
    }
    for (const finding of review.findings) {
      if (finding.citationVerified && finding.citationChunkId) {
        counts.set(
          finding.citationChunkId,
          (counts.get(finding.citationChunkId) ?? 0) + 1
        );
      }
    }
    return counts;
  }, [review]);

  const relatedFindings = useMemo(() => {
    if (!review || !activeChunkId) {
      return [];
    }
    return review.findings.filter(
      (finding) =>
        finding.citationVerified && finding.citationChunkId === activeChunkId
    );
  }, [review, activeChunkId]);

  const severityCounts = useMemo(() => {
    const counts: Record<FindingSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    if (!review) {
      return counts;
    }
    for (const finding of review.findings) {
      counts[finding.severity] += 1;
    }
    return counts;
  }, [review]);

  const sortedFindings = useMemo<WorkspaceFinding[]>(() => {
    if (!review) {
      return [];
    }
    const base = [...review.findings].sort((a, b) => {
      const diff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (diff !== 0) {
        return diff;
      }
      return b.confidence - a.confidence;
    });
    if (severityFilter === "all") {
      return base;
    }
    return base.filter((finding) => finding.severity === severityFilter);
  }, [review, severityFilter]);

  const idempotencyKey = useMemo(
    () => computeIdempotencyKey(workspace.document.id, rubricVersion),
    [workspace.document.id, rubricVersion]
  );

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
      block: "center",
    });
  }, [activeChunkId]);

  const handleJumpToChunk = useCallback((chunkId: string) => {
    setActiveChunkId(chunkId);
    setDrawerOpen(true);
  }, []);

  const canRunLiveReview =
    workspace.mode === "live" &&
    workspace.supabaseConfigured &&
    workspace.aiConfigured &&
    rubricVersion.trim().length > 0;

  async function handleRunReview() {
    if (!canRunLiveReview || isRunningReview) {
      return;
    }

    setIsRunningReview(true);
    setReviewError(null);
    setReviewFeedback(null);

    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: workspace.document.id,
          rubricVersion: rubricVersion.trim(),
          idempotencyKey,
        }),
      });

      let payload: Record<string, unknown> = {};
      try {
        const raw: unknown = await response.json();
        if (isRecord(raw)) {
          payload = raw;
        }
      } catch {
        payload = {};
      }

      if (!response.ok) {
        const msg =
          typeof payload.error === "string" && payload.error.trim().length > 0
            ? payload.error
            : `Review request failed with HTTP ${response.status}.`;
        setReviewError(msg);
        setIsRunningReview(false);
        return;
      }

      const mapped = mapApiReviewRow(payload.review);
      if (!mapped) {
        setReviewError(
          "Server returned an unexpected review payload shape."
        );
        setIsRunningReview(false);
        return;
      }

      setReviewOverride(mapped);
      const cached = payload.cached === true;
      setReviewFeedback(
        cached
          ? `Cached result for rubric ${mapped.rubricVersion} (idempotency key matched).`
          : `Completed AI compliance evaluation for ${mapped.rubricVersion}.`
      );
      if (!cached) {
        setLocalAuditEvents((prev) => [
          ...prev,
          {
            id: `${mapped.id}-ai-evaluated-local`,
            reviewId: mapped.id,
            actorRole: "SYSTEM",
            eventType: "AI_EVALUATED",
            payload: {
              rubricVersion: mapped.rubricVersion,
              idempotencyKey: mapped.idempotencyKey,
              decision: mapped.decision,
              findingCount: mapped.findings.length,
            },
            createdAt: mapped.createdAt,
          },
        ]);
      }
      router.refresh();
    } catch (error) {
      setReviewError(
        error instanceof Error
          ? `Network error: ${error.message}`
          : "Unable to reach /api/review."
      );
    } finally {
      setIsRunningReview(false);
    }
  }

  const canSignoff =
    workspace.mode === "live" &&
    workspace.supabaseConfigured &&
    review !== null &&
    !isSubmittingChecker;

  async function handleCheckerAction(decision: "APPROVED" | "FLAGGED") {
    if (!review || !canSignoff) {
      return;
    }

    setIsSubmittingChecker(true);
    setCheckerError(null);
    setCheckerFeedback(null);

    try {
      const result = await submitCheckerDecision(
        review.id,
        decision,
        checkerNote.trim() || undefined
      );
      if (!result.ok) {
        setCheckerError(result.error);
        return;
      }

      setReviewOverride({ ...review, status: result.status });
      setLocalAuditEvents((prev) => [...prev, result.auditEvent]);
      setCheckerNote("");
      setCheckerFeedback(
        result.status === "APPROVED"
          ? "Review approved and logged to append-only audit trail."
          : "Review flagged for secondary review and logged to audit trail."
      );
      router.refresh();
    } catch (error) {
      setCheckerError(
        error instanceof Error
          ? error.message
          : "Failed to submit checker decision."
      );
    } finally {
      setIsSubmittingChecker(false);
    }
  }

  const decisionMeta = review ? DECISION_META[review.decision] : null;
  const statusMeta = review ? STATUS_META[review.status] : null;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 lg:h-dvh lg:overflow-hidden">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 lg:flex-nowrap lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Queue
            </Link>
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900">
                {workspace.document.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{workspace.document.sourceType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {shortChunkId(workspace.document.id)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                workspace.mode === "live"
                  ? "border-emerald-600/20 bg-emerald-500/10 text-emerald-700"
                  : "border-amber-600/25 bg-amber-500/10 text-amber-800"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  workspace.mode === "live" ? "bg-emerald-600" : "bg-amber-600"
                }`}
                aria-hidden="true"
              />
              {workspace.mode === "live" ? "Live" : "Sandbox preview"}
            </span>

            {decisionMeta ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${decisionMeta.badgeClass}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${decisionMeta.dotClass}`}
                  aria-hidden="true"
                />
                {decisionMeta.label}
              </span>
            ) : null}

            {statusMeta ? (
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => setAuditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              Audit Trail
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                {auditEvents.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section
          aria-label="Source document chunks"
          className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50 lg:w-[46%] lg:border-b-0 lg:border-r xl:w-[47%]"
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
            <div className="flex items-center gap-2.5 text-xs text-slate-500 tabular-nums">
              <span>{orderedChunks.length} chunks</span>
              <span aria-hidden="true">·</span>
              <span>{totalTokens.toLocaleString("en-US")} est. tokens</span>
            </div>
          </div>

          <div className="space-y-2.5 p-4 lg:flex-1 lg:overflow-y-auto lg:p-5">
            {orderedChunks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
                <p className="text-sm font-medium text-slate-900">
                  No indexed chunks found
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Re-ingest this document via{" "}
                  <Link
                    href="/upload"
                    className="font-medium text-slate-900 underline"
                  >
                    /upload
                  </Link>{" "}
                  to generate overlapping chunks and embeddings.
                </p>
              </div>
            ) : (
              orderedChunks.map((chunk) => {
                const isActive = chunk.id === activeChunkId;
                const citedCount = chunkFindingCounts.get(chunk.id) ?? 0;

                return (
                  <button
                    key={chunk.id}
                    ref={(node) => {
                      chunkRefs.current[chunk.id] = node;
                    }}
                    type="button"
                    onClick={() => handleJumpToChunk(chunk.id)}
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
                            title={chunk.id}
                            className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                              isActive
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-slate-100 text-slate-700"
                            }`}
                          >
                            [CHUNK #{formatChunkIndex(chunk.chunkIndex)} ·{" "}
                            {shortChunkId(chunk.id)}]
                          </span>
                          {chunk.sectionTitle ? (
                            <h3 className="text-sm font-semibold text-slate-900">
                              {chunk.sectionTitle}
                            </h3>
                          ) : null}
                        </div>
                        {chunk.pageNumber ? (
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            p. {chunk.pageNumber}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                        {citedCount > 0 ? (
                          <span className="inline-flex items-center rounded-md border border-amber-600/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                            {citedCount}{" "}
                            {citedCount === 1 ? "citation" : "citations"}
                          </span>
                        ) : null}
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                          {chunk.tokenCount} tok
                        </span>
                      </div>
                    </div>

                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {chunk.content}
                    </p>

                    {chunk.hash ? (
                      <p className="mt-2 font-mono text-[11px] text-slate-500">
                        {chunk.hash}
                      </p>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section
          aria-label="Compliance review and document chat"
          className="flex min-h-0 flex-1 flex-col bg-white lg:w-[54%] xl:w-[53%]"
        >
          <div
            role="tablist"
            aria-label="Workspace tabs"
            className="flex items-center gap-1 border-b border-slate-200 bg-white px-4 py-2 lg:px-5"
          >
            {(
              [
                {
                  id: "compliance",
                  label: "Compliance Check",
                  icon: ShieldCheck,
                  count: review?.findings.length ?? 0,
                },
                {
                  id: "chat",
                  label: "Ask Document",
                  icon: MessageSquareText,
                  count: null,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "ArrowRight" ||
                      event.key === "ArrowLeft"
                    ) {
                      setActiveTab(
                        tab.id === "compliance" ? "chat" : "compliance"
                      );
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                    isSelected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.count !== null ? (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isSelected
                          ? "bg-slate-700 text-slate-100"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            id="panel-compliance"
            role="tabpanel"
            aria-labelledby="tab-compliance"
            hidden={activeTab !== "compliance"}
            className={
              activeTab === "compliance"
                ? "flex min-h-0 flex-1 flex-col"
                : "hidden"
            }
          >
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="border-b border-slate-200 bg-slate-50/70 p-4 lg:px-5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="rubric-version"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Rubric version
                    </label>
                    <input
                      id="rubric-version"
                      type="text"
                      list="rubric-version-presets"
                      value={rubricVersion}
                      onChange={(event) => setRubricVersion(event.target.value)}
                      disabled={isRunningReview}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    />
                    <datalist id="rubric-version-presets">
                      {RUBRIC_PRESETS.map((preset) => (
                        <option key={preset} value={preset} />
                      ))}
                    </datalist>
                  </div>

                  <button
                    type="button"
                    disabled={!canRunLiveReview || isRunningReview}
                    onClick={() => void handleRunReview()}
                    className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {isRunningReview ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                        Evaluating...
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Run AI Review
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-1.5 truncate font-mono text-[11px] text-slate-500">
                  idempotencyKey: {idempotencyKey}
                </p>

                {workspace.mode === "mock" ? (
                  <p className="mt-2 text-xs text-slate-600">
                    Sandbox preview mode — running live AI reviews requires a
                    Supabase-ingested document UUID.
                  </p>
                ) : !workspace.aiConfigured ? (
                  <p className="mt-2 text-xs text-amber-800">
                    Set GOOGLE_GENERATIVE_AI_API_KEY to execute live reviews.
                  </p>
                ) : null}

                {reviewFeedback ? (
                  <div
                    role="status"
                    className="mt-2.5 flex items-start gap-2 rounded-lg border border-emerald-600/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{reviewFeedback}</span>
                  </div>
                ) : null}

                {reviewError ? (
                  <div
                    role="alert"
                    className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-600/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-800"
                  >
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{reviewError}</span>
                  </div>
                ) : null}
              </div>

              {!review ? (
                <div className="p-5">
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-900">
                      No compliance evaluation yet
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Select a rubric version above and click{" "}
                      <span className="font-medium text-slate-900">
                        Run AI Review
                      </span>{" "}
                      to generate grounded findings with verified chunk
                      citations.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="border-b border-slate-200 bg-white p-4 lg:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {decisionMeta ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${decisionMeta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${decisionMeta.dotClass}`}
                              aria-hidden="true"
                            />
                            {decisionMeta.label}
                          </span>
                        ) : null}
                        {statusMeta ? (
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        ) : null}
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                          {review.rubricVersion}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatUtcTimestamp(review.createdAt)}
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                      {review.summary}
                    </p>
                  </div>

                  <div className="p-4 lg:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900 tabular-nums">
                        Findings ({sortedFindings.length} of{" "}
                        {review.findings.length})
                      </h2>
                      <div
                        className="flex flex-wrap items-center gap-1"
                        role="group"
                        aria-label="Filter findings by severity"
                      >
                        {(
                          [
                            {
                              key: "all",
                              label: "All",
                              count: review.findings.length,
                            },
                            {
                              key: "critical",
                              label: "Critical",
                              count: severityCounts.critical,
                            },
                            {
                              key: "high",
                              label: "High",
                              count: severityCounts.high,
                            },
                            {
                              key: "medium",
                              label: "Medium",
                              count: severityCounts.medium,
                            },
                            {
                              key: "low",
                              label: "Low",
                              count: severityCounts.low,
                            },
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
                          const confidencePct = Math.round(
                            finding.confidence * 100
                          );
                          const citedChunk =
                            finding.citationVerified && finding.citationChunkId
                              ? chunkById.get(finding.citationChunkId)
                              : undefined;
                          const isChunkActive =
                            citedChunk !== undefined &&
                            citedChunk.id === activeChunkId;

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
                                  {finding.framework ? (
                                    <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                                      {finding.framework}
                                    </span>
                                  ) : null}
                                  {finding.status ? (
                                    <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                                      {finding.status}
                                    </span>
                                  ) : null}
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

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-medium text-slate-500">
                                  Citation:
                                </span>
                                {finding.citationVerified && citedChunk ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleJumpToChunk(citedChunk.id)
                                    }
                                    aria-pressed={isChunkActive}
                                    title={citedChunk.id}
                                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                                      isChunkActive
                                        ? "border-slate-900 bg-slate-900 text-white"
                                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                                    }`}
                                  >
                                    <span>
                                      [CHUNK #
                                      {formatChunkIndex(citedChunk.chunkIndex)}]
                                    </span>
                                    <span
                                      className={
                                        isChunkActive
                                          ? "text-slate-300"
                                          : "text-slate-500"
                                      }
                                    >
                                      {shortChunkId(citedChunk.id)}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-600/20 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-700">
                                    <AlertTriangle
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Unverified citation
                                    {finding.originalCitationChunkId ? (
                                      <span className="font-mono text-[10px] opacity-80">
                                        (
                                        {shortChunkId(
                                          finding.originalCitationChunkId
                                        )}
                                        )
                                      </span>
                                    ) : null}
                                  </span>
                                )}
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {review ? (
              <div className="shrink-0 border-t border-slate-200 bg-slate-50/90 px-4 py-3 lg:px-5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="checker-note"
                      className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Checker signoff note (optional)
                    </label>
                    <input
                      id="checker-note"
                      type="text"
                      maxLength={2000}
                      value={checkerNote}
                      disabled={!canSignoff}
                      onChange={(event) => setCheckerNote(event.target.value)}
                      placeholder={
                        workspace.mode === "mock"
                          ? "Checker signoff persists only on live Supabase reviews."
                          : "Add rationale for approval or secondary review flag..."
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={!canSignoff}
                      onClick={() => void handleCheckerAction("APPROVED")}
                      className="inline-flex h-[32px] items-center gap-1.5 rounded-lg border border-emerald-600/25 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-500/20 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    >
                      {isSubmittingChecker ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={!canSignoff}
                      onClick={() => void handleCheckerAction("FLAGGED")}
                      className="inline-flex h-[32px] items-center gap-1.5 rounded-lg border border-rose-600/25 bg-rose-500/10 px-3 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-500/20 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      Flag for Secondary Review
                    </button>
                  </div>
                </div>

                {checkerFeedback ? (
                  <p
                    role="status"
                    className="mt-2 text-xs font-medium text-emerald-800"
                  >
                    {checkerFeedback}
                  </p>
                ) : null}

                {checkerError ? (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-medium text-rose-700"
                  >
                    {checkerError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div
            id="panel-chat"
            role="tabpanel"
            aria-labelledby="tab-chat"
            hidden={activeTab !== "chat"}
            className={
              activeTab === "chat"
                ? "flex min-h-0 flex-1 flex-col"
                : "hidden"
            }
          >
            <DocumentChatPane
              documentId={workspace.document.id}
              chunks={orderedChunks}
              mode={workspace.mode}
              supabaseConfigured={workspace.supabaseConfigured}
              aiConfigured={workspace.aiConfigured}
              onSelectChunk={handleJumpToChunk}
            />
          </div>

          <div className="shrink-0">
            {drawerOpen ? (
              <CitationDrawer
                chunks={orderedChunks}
                activeChunkId={activeChunkId}
                relatedFindings={relatedFindings}
                onSelectChunk={handleJumpToChunk}
                onClose={() => setDrawerOpen(false)}
              />
            ) : (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2">
                <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                  Citation Inspector
                  {activeChunkId
                    ? ` · ${shortChunkId(activeChunkId)}`
                    : " (collapsed)"}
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

      <AuditTrailDrawer
        open={auditOpen}
        events={auditEvents}
        isMock={workspace.mode === "mock"}
        onClose={() => setAuditOpen(false)}
      />
    </div>
  );
}

import Link from "next/link";
import { ArrowRight, ShieldCheck, Upload } from "lucide-react";
import { getMockQueueStats, MOCK_REVIEWS_QUEUE } from "@/lib/mock-data";
import type { ReviewDecision, ReviewStatus } from "@/lib/schemas";

const DECISION_STYLES: Record<
  ReviewDecision,
  { label: string; className: string; dotClass: string }
> = {
  approved: {
    label: "Approved",
    className: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
    dotClass: "bg-emerald-600",
  },
  approved_with_conditions: {
    label: "Conditional",
    className: "border-sky-600/20 bg-sky-500/10 text-sky-700",
    dotClass: "bg-sky-600",
  },
  needs_revision: {
    label: "Needs revision",
    className: "border-amber-600/25 bg-amber-500/10 text-amber-800",
    dotClass: "bg-amber-600",
  },
  rejected: {
    label: "Rejected",
    className: "border-rose-600/20 bg-rose-500/10 text-rose-700",
    dotClass: "bg-rose-600",
  },
  pending: {
    label: "Pending",
    className: "border-slate-300 bg-slate-500/10 text-slate-700",
    dotClass: "bg-slate-500",
  },
};

const STATUS_STYLES: Record<
  ReviewStatus,
  { label: string; className: string }
> = {
  queued: {
    label: "Queued",
    className: "border-slate-300 bg-slate-500/10 text-slate-700",
  },
  processing: {
    label: "Processing",
    className: "border-sky-600/20 bg-sky-500/10 text-sky-700",
  },
  completed: {
    label: "Completed",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  failed: {
    label: "Failed",
    className: "border-rose-600/20 bg-rose-500/10 text-rose-700",
  },
};

const UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUpdatedAt(iso: string): string {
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

export default function Home() {
  const stats = getMockQueueStats();
  const pendingOrRevision = stats.pendingReviews + stats.needsActionCount;

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              AI Compliance Reviewer
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
            <span
              className="h-1.5 w-1.5 rounded-full bg-amber-500"
              aria-hidden="true"
            />
            Sandbox Preview
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Compliance Review Queue
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Audit policy specifications, DPAs, and model cards with grounded
              regulatory citations.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              href="/upload"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload document
            </Link>
          </div>
        </section>

        <section
          aria-label="Queue metrics"
          className="mt-6 grid grid-cols-2 divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:grid-cols-4 lg:divide-x"
        >
          <div className="border-b border-r border-slate-200 px-5 py-4 lg:border-b-0 lg:border-r-0">
            <p className="text-xs font-medium text-slate-500">Total reviews</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {stats.totalReviews}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {stats.completedReviews} completed · {stats.approvedCount}{" "}
              approved
            </p>
          </div>

          <div className="border-b border-slate-200 px-5 py-4 lg:border-b-0">
            <p className="text-xs font-medium text-slate-500">
              Pending / Needs revision
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {pendingOrRevision}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {stats.pendingReviews} pending · {stats.needsActionCount} action
              required
            </p>
          </div>

          <div className="border-r border-slate-200 px-5 py-4 lg:border-r-0">
            <p className="text-xs font-medium text-slate-500">
              Critical findings
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-rose-700 tabular-nums">
              {stats.criticalFindings}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              of {stats.totalFindings} total findings
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Avg risk score</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {stats.averageRiskScore.toFixed(1)}
              <span className="ml-1 text-sm font-normal text-slate-500">
                / 100
              </span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              across {Object.keys(stats.frameworkBreakdown).length} frameworks
            </p>
          </div>
        </section>

        <section
          aria-labelledby="queue-table-heading"
          className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
            <h2
              id="queue-table-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Recent reviews
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {MOCK_REVIEWS_QUEUE.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-5 py-3">
                    Document
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Framework
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status / Decision
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Risk score
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Findings
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Chunks
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Updated
                  </th>
                  <th scope="col" className="px-5 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {MOCK_REVIEWS_QUEUE.map((item) => {
                  const decisionMeta = DECISION_STYLES[item.decision];
                  const statusMeta = STATUS_STYLES[item.status];
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/80 motion-reduce:transition-none"
                    >
                      <td className="px-5 py-3.5 align-top">
                        <div className="max-w-sm">
                          <Link
                            href={`/reviews/${item.id}`}
                            className="font-medium text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                          >
                            {item.documentTitle}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.documentType} · {item.submittedBy}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                          {item.framework}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${decisionMeta.className}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${decisionMeta.dotClass}`}
                              aria-hidden="true"
                            />
                            {decisionMeta.label}
                          </span>
                          <span
                            className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="w-24 tabular-nums">
                          <div className="flex items-baseline justify-between">
                            <span className="text-sm font-semibold text-slate-900">
                              {item.riskScore}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              /100
                            </span>
                          </div>
                          <div
                            className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-200"
                            aria-hidden="true"
                          >
                            <div
                              className={`h-full ${getRiskBarClass(item.riskScore)}`}
                              style={{ width: `${item.riskScore}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs tabular-nums">
                        <span className="font-medium text-slate-900">
                          {item.findingCount} total
                        </span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span
                          className={
                            item.criticalCount > 0
                              ? "font-semibold text-rose-700"
                              : "text-slate-500"
                          }
                        >
                          {item.criticalCount} critical
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono text-xs text-slate-700 tabular-nums">
                        {item.chunkCount}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top font-mono text-xs text-slate-600 tabular-nums">
                        {formatUpdatedAt(item.updatedAt)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        <Link
                          href={`/reviews/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
                        >
                          Open review
                          <ArrowRight
                            className="h-3.5 w-3.5 text-slate-500"
                            aria-hidden="true"
                          />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

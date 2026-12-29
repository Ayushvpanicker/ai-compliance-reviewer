"use client";

import { useEffect, useId, useRef } from "react";
import { Lock, ShieldCheck, X } from "lucide-react";
import type { AuditActorRole } from "@/lib/db";
import type { WorkspaceAuditEvent } from "@/lib/review-loader";

export interface AuditTrailDrawerProps {
  open: boolean;
  events: WorkspaceAuditEvent[];
  isMock: boolean;
  onClose: () => void;
}

const ACTOR_BADGE: Record<AuditActorRole, string> = {
  SYSTEM: "border-slate-300 bg-slate-500/10 text-slate-700",
  MAKER: "border-sky-600/20 bg-sky-500/10 text-sky-700",
  CHECKER: "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
};

const UTC_TIMESTAMP_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUtc(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return `${UTC_TIMESTAMP_FORMATTER.format(parsed)} UTC`;
}

export function AuditTrailDrawer({
  open,
  events,
  isMock,
  onClose,
}: AuditTrailDrawerProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-slate-700"
                aria-hidden="true"
              />
              <h2
                id={titleId}
                className="text-sm font-semibold text-slate-900"
              >
                Audit Trail
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Append-only
              </span>
              {isMock ? (
                <span className="rounded-md border border-amber-600/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                  Sandbox preview
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Chronological compliance lifecycle events (
              <span className="font-mono tabular-nums">{events.length}</span>).
              Database trigger blocks UPDATE and DELETE mutations.
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close audit trail"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-50 p-4">
          {events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                No audit events yet
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Run an AI compliance review to record the initial immutable
                evaluation event.
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-900">
                        {event.eventType}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium ${ACTOR_BADGE[event.actorRole]}`}
                      >
                        {event.actorRole}
                      </span>
                    </div>
                    <time
                      dateTime={event.createdAt}
                      className="font-mono text-[11px] text-slate-500 tabular-nums"
                    >
                      {formatUtc(event.createdAt)}
                    </time>
                  </div>

                  <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                    event: {event.id}
                  </p>

                  <details className="mt-2.5">
                    <summary className="cursor-pointer select-none text-xs font-medium text-slate-700 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1">
                      View payload JSON
                    </summary>
                    <pre className="mt-2 max-h-56 overflow-x-auto overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800">
                      {JSON.stringify(event.payload, null, 2)}
                    </pre>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}

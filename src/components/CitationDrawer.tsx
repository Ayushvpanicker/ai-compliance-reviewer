"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileSearch,
  Hash,
  X,
} from "lucide-react";
import type {
  WorkspaceChunk,
  WorkspaceFinding,
} from "@/lib/review-loader";
import type { FindingSeverity } from "@/lib/schemas";

export interface CitationDrawerProps {
  chunks: WorkspaceChunk[];
  activeChunkId: string | null;
  relatedFindings?: WorkspaceFinding[];
  onSelectChunk?: (chunkId: string) => void;
  onClose?: () => void;
}

const SEVERITY_BADGE: Record<FindingSeverity, string> = {
  critical: "border-rose-600/20 bg-rose-500/10 text-rose-700",
  high: "border-orange-600/25 bg-orange-500/10 text-orange-800",
  medium: "border-amber-600/25 bg-amber-500/10 text-amber-800",
  low: "border-slate-300 bg-slate-500/10 text-slate-700",
};

function formatChunkIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function shortChunkId(id: string): string {
  return id.length > 10 ? id.slice(0, 8) : id;
}

export function CitationDrawer({
  chunks,
  activeChunkId,
  relatedFindings = [],
  onSelectChunk,
  onClose,
}: CitationDrawerProps) {
  const [copiedChunkId, setCopiedChunkId] = useState<string | null>(null);

  const orderedChunks = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
  const activeIndex =
    activeChunkId !== null
      ? orderedChunks.findIndex((chunk) => chunk.id === activeChunkId)
      : -1;
  const activeChunk = activeIndex >= 0 ? orderedChunks[activeIndex] : null;
  const prevChunk = activeIndex > 0 ? orderedChunks[activeIndex - 1] : null;
  const nextChunk =
    activeIndex >= 0 && activeIndex < orderedChunks.length - 1
      ? orderedChunks[activeIndex + 1]
      : null;

  const isCopied = activeChunk !== null && copiedChunkId === activeChunk.id;

  async function handleCopyId(chunkId: string) {
    try {
      await navigator.clipboard.writeText(chunkId);
      setCopiedChunkId(chunkId);
      window.setTimeout(() => {
        setCopiedChunkId((current) => (current === chunkId ? null : current));
      }, 1500);
    } catch {
      setCopiedChunkId(null);
    }
  }

  return (
    <aside
      aria-label="Citation inspector"
      className="flex flex-col border-t border-slate-200 bg-slate-50"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <BookOpen
            className="h-4 w-4 shrink-0 text-slate-600"
            aria-hidden="true"
          />
          <h2 className="truncate text-xs font-semibold uppercase tracking-wide text-slate-900">
            Citation Inspector
          </h2>
          {activeChunk ? (
            <span
              title={activeChunk.id}
              className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 tabular-nums"
            >
              [CHUNK #{formatChunkIndex(activeChunk.chunkIndex)} ·{" "}
              {shortChunkId(activeChunk.id)}]
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {activeChunk && orderedChunks.length > 1 ? (
            <>
              <button
                type="button"
                disabled={!prevChunk}
                onClick={() => prevChunk && onSelectChunk?.(prevChunk.id)}
                aria-label="Previous chunk"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!nextChunk}
                onClick={() => nextChunk && onSelectChunk?.(nextChunk.id)}
                aria-label="Next chunk"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : null}

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close citation inspector"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="max-h-60 overflow-y-auto p-3.5">
        {activeChunk ? (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {activeChunk.sectionTitle ??
                      `Chunk ${formatChunkIndex(activeChunk.chunkIndex)}`}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-mono text-[11px] text-slate-500">
                      {activeChunk.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyId(activeChunk.id)}
                      aria-label="Copy full chunk ID"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copy UUID
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 text-xs text-slate-600 tabular-nums">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium">
                    #{formatChunkIndex(activeChunk.chunkIndex)}
                  </span>
                  {activeChunk.pageNumber ? (
                    <span>p. {activeChunk.pageNumber}</span>
                  ) : null}
                  <span className="text-slate-300" aria-hidden="true">
                    |
                  </span>
                  <span>{activeChunk.tokenCount} tok</span>
                </div>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                {activeChunk.content}
              </p>

              {activeChunk.hash ? (
                <p className="mt-2 font-mono text-[11px] text-slate-500">
                  {activeChunk.hash}
                </p>
              ) : null}
            </div>

            {relatedFindings.length > 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <AlertTriangle className="h-3 w-3 text-amber-700" aria-hidden="true" />
                  Findings citing this chunk ({relatedFindings.length})
                </p>
                <ul className="space-y-1">
                  {relatedFindings.map((finding) => (
                    <li
                      key={finding.id}
                      className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700"
                    >
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_BADGE[finding.severity]}`}
                      >
                        {finding.severity}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {finding.ruleCode}
                      </span>
                      <span className="truncate font-medium text-slate-900">
                        {finding.title}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-3.5 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
              <FileSearch className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">
                No citation selected
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {orderedChunks.length === 0
                  ? "No document chunks are available to inspect for this record."
                  : "Click any finding citation chip, chat [CHUNK] link, or document chunk card to inspect verbatim evidence."}
              </p>
            </div>
          </div>
        )}

        {orderedChunks.length > 0 ? (
          <div className="mt-2.5">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
              <Hash className="h-3 w-3" aria-hidden="true" />
              Source chunks ({orderedChunks.length})
            </p>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Selectable source chunks"
            >
              {orderedChunks.map((chunk) => {
                const isActive = chunk.id === activeChunkId;
                return (
                  <button
                    key={chunk.id}
                    type="button"
                    onClick={() => onSelectChunk?.(chunk.id)}
                    aria-pressed={isActive}
                    title={chunk.id}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <span>#{formatChunkIndex(chunk.chunkIndex)}</span>
                    <span
                      className={
                        isActive ? "text-slate-300" : "text-slate-500"
                      }
                    >
                      {chunk.pageNumber
                        ? `p.${chunk.pageNumber}`
                        : shortChunkId(chunk.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

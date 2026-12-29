"use client";

import { BookOpen, FileSearch, Hash, X } from "lucide-react";
import type { DocumentChunk } from "@/lib/schemas";

export interface CitationDrawerProps {
  chunks: DocumentChunk[];
  activeChunkId: string | null;
  onSelectChunk?: (chunkId: string) => void;
  onClose?: () => void;
}

function formatChunkIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function CitationDrawer({
  chunks,
  activeChunkId,
  onSelectChunk,
  onClose,
}: CitationDrawerProps) {
  const orderedChunks = [...chunks].sort((a, b) => a.index - b.index);
  const activeChunk =
    activeChunkId !== null
      ? orderedChunks.find((chunk) => chunk.id === activeChunkId) ?? null
      : null;

  return (
    <aside
      aria-label="Citation inspector"
      className="flex flex-col border-t border-slate-200 bg-slate-50"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
          <h2 className="truncate text-xs font-semibold uppercase tracking-wide text-slate-900">
            Citation Inspector
          </h2>
          {activeChunk ? (
            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 tabular-nums">
              #{formatChunkIndex(activeChunk.index)}
            </span>
          ) : null}
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation inspector"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="max-h-64 overflow-y-auto p-4">
        {activeChunk ? (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 pb-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {activeChunk.sectionTitle}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {activeChunk.id}
                  {activeChunk.hash ? ` · ${activeChunk.hash}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs text-slate-600 tabular-nums">
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium">
                  Chunk {formatChunkIndex(activeChunk.index)}
                </span>
                <span>p. {activeChunk.pageNumber}</span>
                <span className="text-slate-300" aria-hidden="true">
                  |
                </span>
                <span>{activeChunk.tokenCount} tokens</span>
              </div>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              {activeChunk.content}
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
              <FileSearch className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">
                No citation selected
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {orderedChunks.length === 0
                  ? "No document chunks are available to inspect for this review yet."
                  : "Select a cited chunk from any finding or pick a reference below to inspect the verbatim source passage."}
              </p>
            </div>
          </div>
        )}

        {orderedChunks.length > 0 ? (
          <div className="mt-3">
            <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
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
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <span>#{formatChunkIndex(chunk.index)}</span>
                    <span
                      className={
                        isActive ? "text-slate-300" : "text-slate-500"
                      }
                    >
                      p.{chunk.pageNumber}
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

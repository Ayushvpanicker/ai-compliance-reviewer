"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  AlertCircle,
  Info,
  Loader2,
  MessageSquareText,
  Send,
  Square,
  X,
} from "lucide-react";
import type { WorkspaceChunk } from "@/lib/review-loader";

export interface DocumentChatPaneProps {
  documentId: string;
  chunks: WorkspaceChunk[];
  mode: "live" | "mock";
  supabaseConfigured: boolean;
  aiConfigured: boolean;
  onSelectChunk: (chunkId: string) => void;
}

const SUGGESTED_QUESTIONS = [
  "Summarize the highest-risk gaps cited in this document.",
  "What human oversight controls are explicitly described?",
  "Are retention windows or deletion SLAs documented?",
] as const;

function formatChunkIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function shortChunkId(id: string): string {
  return id.length > 10 ? id.slice(0, 8) : id;
}

function extractTextFromMessage(message: UIMessage): string {
  const parts: string[] = [];
  for (const part of message.parts) {
    if (part.type === "text" && typeof part.text === "string") {
      parts.push(part.text);
    }
  }
  return parts.join("");
}

function renderMessageWithCitations(
  text: string,
  chunkById: Map<string, WorkspaceChunk>,
  onSelectChunk: (chunkId: string) => void
): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[CHUNK\s+([^\]\s]+)\]/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  let keyCounter = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const rawId = match[1] ?? "";
    const matchedChunk = chunkById.get(rawId);

    if (matchedChunk) {
      nodes.push(
        <button
          key={`cit-${keyCounter}`}
          type="button"
          onClick={() => onSelectChunk(matchedChunk.id)}
          title={`Jump to chunk ${matchedChunk.id}`}
          className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-1.5 py-0.5 align-baseline font-mono text-[11px] font-medium text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 motion-reduce:transition-none"
        >
          <span>CHUNK #{formatChunkIndex(matchedChunk.chunkIndex)}</span>
          <span className="opacity-70">{shortChunkId(matchedChunk.id)}</span>
        </button>
      );
    } else {
      nodes.push(
        <span
          key={`unv-${keyCounter}`}
          title={`Unverified citation ID: ${rawId}`}
          className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-amber-600/25 bg-amber-500/10 px-1.5 py-0.5 align-baseline font-mono text-[11px] font-medium text-amber-800"
        >
          <span>CHUNK {shortChunkId(rawId)}</span>
          <span className="text-[10px]">unverified</span>
        </span>
      );
    }

    keyCounter += 1;
    lastIndex = pattern.lastIndex;
    match = pattern.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function DocumentChatPane({
  documentId,
  chunks,
  mode,
  supabaseConfigured,
  aiConfigured,
  onSelectChunk,
}: DocumentChatPaneProps) {
  const [draft, setDraft] = useState("");

  const chunkById = useMemo(
    () => new Map(chunks.map((chunk) => [chunk.id, chunk])),
    [chunks]
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { documentId },
      }),
    [documentId]
  );

  const { messages, sendMessage, status, error, stop, clearError } = useChat({
    id: `doc-chat-${documentId}`,
    transport,
  });

  const isLiveReady = mode === "live" && supabaseConfigured && aiConfigured;
  const isBusy = status === "submitted" || status === "streaming";
  const canSend = isLiveReady && !isBusy && draft.trim().length > 0;

  async function submitText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || !isLiveReady || isBusy) {
      return;
    }
    setDraft("");
    if (error) {
      clearError();
    }
    await sendMessage({ text: trimmed });
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitText(draft);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) {
        void submitText(draft);
      }
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {!isLiveReady ? (
        <div
          role="status"
          className="mx-4 mt-4 flex items-start gap-2.5 rounded-lg border border-amber-600/25 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
            aria-hidden="true"
          />
          <p>
            {mode === "mock"
              ? "Sandbox preview mode — live document chat requires a Supabase-ingested document UUID and GOOGLE_GENERATIVE_AI_API_KEY."
              : !supabaseConfigured
                ? "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable /api/chat."
                : "Google AI is not configured. Set GOOGLE_GENERATIVE_AI_API_KEY to enable grounded document Q&A."}
          </p>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 lg:p-5">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600">
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Ask Document (Grounded RAG)
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Questions retrieve top 6 pgvector chunks and return answers
                  with inline clickable <span className="font-mono">[CHUNK &lt;id&gt;]</span>{" "}
                  citations.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={!isLiveReady || isBusy}
                  onClick={() => void submitText(question)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => {
            const isUser = message.role === "user";
            const text = extractTextFromMessage(message);

            return (
              <div
                key={message.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${
                    isUser
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  <p
                    className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${
                      isUser ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {isUser ? "You" : "Compliance Assistant"}
                  </p>
                  <div className="whitespace-pre-wrap break-words">
                    {isUser
                      ? text
                      : renderMessageWithCitations(
                          text,
                          chunkById,
                          onSelectChunk
                        )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isBusy ? (
          <div
            role="status"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600"
          >
            <Loader2
              className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span>
              {status === "submitted"
                ? "Retrieving relevant chunks..."
                : "Streaming grounded response..."}
            </span>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-2.5 rounded-lg border border-rose-600/20 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                aria-hidden="true"
              />
              <span>{error.message || "Chat request failed."}</span>
            </div>
            <button
              type="button"
              onClick={() => clearError()}
              aria-label="Dismiss chat error"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-rose-700 hover:bg-rose-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="border-t border-slate-200 bg-slate-50/70 p-3.5"
      >
        <label htmlFor="document-chat-input" className="sr-only">
          Ask a question about this document
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="document-chat-input"
            rows={2}
            value={draft}
            disabled={!isLiveReady || isBusy}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isLiveReady
                ? "Ask a compliance question (Enter to send, Shift+Enter for newline)..."
                : "Live document chat is unavailable in preview mode."
            }
            className="block min-h-[56px] flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
          />

          {isBusy ? (
            <button
              type="button"
              onClick={() => void stop()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

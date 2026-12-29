"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  X,
} from "lucide-react";

const MAX_PAYLOAD_BYTES = 200 * 1024;
const MAX_TITLE_LENGTH = 300;

type SourceFormat = "text" | "markdown";

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function inferSourceType(fileName: string): SourceFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".md")) {
    return "markdown";
  }
  if (lower.endsWith(".txt")) {
    return "text";
  }
  return null;
}

function deriveTitleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.(md|txt)$/i, "");
  const normalized = withoutExt.replace(/[-_]+/g, " ").trim();
  return normalized.slice(0, MAX_TITLE_LENGTH);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractFieldErrors(
  payload: Record<string, unknown>
): Record<string, string> {
  const raw = payload.fieldErrors ?? payload.details;
  if (!isRecord(raw)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" && value.trim().length > 0) {
      result[key] = value;
    } else if (Array.isArray(value)) {
      const first = value.find(
        (entry): entry is string =>
          typeof entry === "string" && entry.trim().length > 0
      );
      if (first) {
        result[key] = first;
      }
    }
  }
  return result;
}

export function UploadIngestForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceType, setSourceType] = useState<SourceFormat>("text");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const contentBytes = useMemo(() => getUtf8ByteLength(content), [content]);
  const isOversized = contentBytes > MAX_PAYLOAD_BYTES;
  const isTitleValid =
    title.trim().length > 0 && title.trim().length <= MAX_TITLE_LENGTH;
  const isContentValid = content.trim().length > 0 && !isOversized;
  const canSubmit = isTitleValid && isContentValid && !isSubmitting;

  const bytePercentage = Math.min(
    100,
    Math.round((contentBytes / MAX_PAYLOAD_BYTES) * 100)
  );

  async function processFile(file: File) {
    setErrorMessage(null);
    setFieldErrors({});
    setStatusMessage(null);

    const detectedType = inferSourceType(file.name);
    if (!detectedType) {
      setErrorMessage(
        "Unsupported file type. Upload a plain text (.txt) or Markdown (.md) file."
      );
      return;
    }

    if (file.size > MAX_PAYLOAD_BYTES) {
      setErrorMessage(
        `File "${file.name}" is ${formatBytes(file.size)}, which exceeds the 200.0 KB limit.`
      );
      return;
    }

    try {
      const text = await file.text();
      const textBytes = getUtf8ByteLength(text);
      if (textBytes > MAX_PAYLOAD_BYTES) {
        setErrorMessage(
          `Decoded content is ${formatBytes(textBytes)}, which exceeds the 200.0 KB limit.`
        );
        return;
      }

      setContent(text);
      setSourceType(detectedType);
      setSelectedFileName(file.name);
      if (title.trim().length === 0) {
        setTitle(deriveTitleFromFileName(file.name));
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Could not read file: ${error.message}`
          : "Could not read the selected file. Please try again or paste its text directly."
      );
    }
  }

  function handleFileInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    event.target.value = "";
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleClearFile() {
    setSelectedFileName(null);
    setContent("");
    setErrorMessage(null);
    setFieldErrors({});
    setStatusMessage(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});
    setStatusMessage(null);

    try {
      const response = await fetch("/api/ingest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          sourceType,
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
        const serverError =
          typeof payload.error === "string" && payload.error.trim().length > 0
            ? payload.error
            : `Ingestion failed with HTTP ${response.status}.`;
        setFieldErrors(extractFieldErrors(payload));
        setErrorMessage(serverError);
        setIsSubmitting(false);
        return;
      }

      const documentId =
        typeof payload.documentId === "string" ? payload.documentId.trim() : "";
      if (documentId.length === 0) {
        setErrorMessage(
          "Server returned an unexpected response without a document identifier."
        );
        setIsSubmitting(false);
        return;
      }

      const deduplicated = payload.deduplicated === true;
      setStatusMessage(
        deduplicated
          ? "Matching document already indexed — opening review workspace..."
          : "Document ingested and embedded — opening review workspace..."
      );
      router.push(`/reviews/${encodeURIComponent(documentId)}`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Network error: ${error.message}`
          : "Unable to reach the ingestion endpoint. Check your connection and try again."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="document-title"
            className="text-sm font-medium text-slate-900"
          >
            Document title
          </label>
          <span
            className={`font-mono text-xs tabular-nums ${
              title.length > MAX_TITLE_LENGTH
                ? "font-medium text-rose-700"
                : "text-slate-500"
            }`}
          >
            {title.length}/{MAX_TITLE_LENGTH}
          </span>
        </div>
        <input
          id="document-title"
          name="title"
          type="text"
          required
          maxLength={MAX_TITLE_LENGTH}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (fieldErrors.title) {
              setFieldErrors((prev) => ({ ...prev, title: "" }));
            }
          }}
          disabled={isSubmitting}
          placeholder="e.g., EU AI Act High-Risk Assessment — TalentRank v3.2"
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={
            fieldErrors.title ? "document-title-error" : undefined
          }
          className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
        />
        {fieldErrors.title ? (
          <p
            id="document-title-error"
            className="text-xs font-medium text-rose-700"
          >
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <fieldset disabled={isSubmitting} className="space-y-1.5">
        <legend className="text-sm font-medium text-slate-900">
          Source format
        </legend>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {(
            [
              { value: "text", label: "Plain text (.txt)" },
              { value: "markdown", label: "Markdown (.md)" },
            ] as const
          ).map((option) => {
            const isSelected = sourceType === option.value;
            return (
              <label
                key={option.value}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-within:ring-2 focus-within:ring-slate-900 focus-within:ring-offset-2 active:scale-[0.98] motion-reduce:transition-none ${
                  isSelected
                    ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <input
                  type="radio"
                  name="sourceType"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setSourceType(option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <span className="block text-sm font-medium text-slate-900">
          Upload file (optional)
        </span>
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed px-4 py-5 transition-colors motion-reduce:transition-none ${
            isDragging
              ? "border-slate-900 bg-slate-100"
              : "border-slate-300 bg-slate-50/70 hover:border-slate-400"
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600">
                <FileUp className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {isDragging
                    ? "Drop file to load text"
                    : "Drag and drop a .txt or .md file"}
                </p>
                <p className="text-xs text-slate-500">
                  UTF-8 encoded, up to{" "}
                  <span className="font-mono tabular-nums">200.0 KB</span>. File
                  contents populate the editor below.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <input
                ref={fileInputRef}
                id="document-file"
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={handleFileInputChange}
                disabled={isSubmitting}
                className="sr-only"
              />
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
              >
                Choose file
              </button>
            </div>
          </div>

          {selectedFileName ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <FileText
                  className="h-4 w-4 shrink-0 text-slate-600"
                  aria-hidden="true"
                />
                <span className="truncate font-mono text-xs text-slate-700">
                  {selectedFileName}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                  {formatBytes(contentBytes)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleClearFile}
                disabled={isSubmitting}
                aria-label="Clear loaded file"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="document-content"
            className="text-sm font-medium text-slate-900"
          >
            Document content
          </label>
          <span
            className={`font-mono text-xs tabular-nums ${
              isOversized
                ? "font-semibold text-rose-700"
                : contentBytes > MAX_PAYLOAD_BYTES * 0.85
                  ? "font-medium text-amber-800"
                  : "text-slate-500"
            }`}
          >
            {formatBytes(contentBytes)} / 200.0 KB
          </span>
        </div>

        <textarea
          id="document-content"
          name="content"
          required
          rows={12}
          value={content}
          onChange={(event) => {
            setContent(event.target.value);
            if (fieldErrors.content) {
              setFieldErrors((prev) => ({ ...prev, content: "" }));
            }
          }}
          disabled={isSubmitting}
          placeholder="Paste policy text, a vendor DPA, a DPIA, or Markdown documentation..."
          aria-invalid={isOversized || Boolean(fieldErrors.content)}
          aria-describedby="document-content-meter"
          className={`block w-full resize-y rounded-lg border bg-white px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none ${
            isOversized
              ? "border-rose-500 hover:border-rose-600"
              : "border-slate-300 hover:border-slate-400"
          }`}
        />

        <div
          id="document-content-meter"
          className="flex items-center justify-between gap-3"
        >
          <div
            className="h-1 flex-1 overflow-hidden rounded-sm bg-slate-200"
            aria-hidden="true"
          >
            <div
              className={`h-full transition-all motion-reduce:transition-none ${
                isOversized
                  ? "bg-rose-600"
                  : contentBytes > MAX_PAYLOAD_BYTES * 0.85
                    ? "bg-amber-500"
                    : "bg-slate-700"
              }`}
              style={{ width: `${bytePercentage}%` }}
            />
          </div>
          <span
            className={`text-xs tabular-nums ${
              isOversized ? "font-medium text-rose-700" : "text-slate-500"
            }`}
          >
            {isOversized
              ? `Exceeds limit by ${formatBytes(contentBytes - MAX_PAYLOAD_BYTES)}`
              : `${bytePercentage}% of limit`}
          </span>
        </div>

        {fieldErrors.content ? (
          <p className="text-xs font-medium text-rose-700">
            {fieldErrors.content}
          </p>
        ) : null}
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-600/20 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
            aria-hidden="true"
          />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-600/20 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p className="text-xs text-slate-500">
          Chunks text (~1,000 chars with overlap) and persists embeddings via{" "}
          <span className="font-mono text-slate-700">POST /api/ingest</span>.
        </p>

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex min-w-40 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
        >
          {isSubmitting ? (
            <>
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Ingesting...
            </>
          ) : (
            "Ingest document"
          )}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, FileUp, Info, Upload, X } from "lucide-react";
import { SUPPORTED_FRAMEWORKS } from "@/lib/schemas";

const REQUIRED_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
] as const;

export function UploadReviewModal() {
  const [open, setOpen] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [framework, setFramework] = useState<string>(SUPPORTED_FRAMEWORKS[0]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState(false);

  const titleId = useId();
  const fileInputId = useId();
  const frameworkSelectId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function handleClose() {
    setOpen(false);
    setValidationError(null);
    setSubmittedNote(false);
    triggerRef.current?.focus();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setSelectedFileName(file ? file.name : null);
    setValidationError(null);
    setSubmittedNote(false);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFileName) {
      setValidationError("Select a policy document before starting a review.");
      setSubmittedNote(false);
      return;
    }
    setValidationError(null);
    setSubmittedNote(true);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        Upload document
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleClose();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <h2
                  id={titleId}
                  className="text-base font-semibold text-slate-900"
                >
                  Upload compliance document
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Choose a policy PDF, specification, or DPA and target
                  regulatory framework.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleClose}
                aria-label="Close upload dialog"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
              <div>
                <label
                  htmlFor={fileInputId}
                  className="block text-sm font-medium text-slate-900"
                >
                  Document file
                </label>
                <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3">
                  <FileUp
                    className="h-5 w-5 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <input
                      id={fileInputId}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      onChange={handleFileChange}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-white file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-900 hover:file:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                    />
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {selectedFileName
                        ? `Selected: ${selectedFileName}`
                        : "Supported formats: PDF, DOCX, TXT, or Markdown."}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor={frameworkSelectId}
                  className="block text-sm font-medium text-slate-900"
                >
                  Primary regulatory framework
                </label>
                <select
                  id={frameworkSelectId}
                  value={framework}
                  onChange={(event) => {
                    setFramework(event.target.value);
                    setSubmittedNote(false);
                  }}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                >
                  {SUPPORTED_FRAMEWORKS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {validationError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-600/20 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{validationError}</span>
                </div>
              ) : null}

              {submittedNote ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-600/25 bg-amber-500/10 px-3.5 py-3 text-xs leading-relaxed text-amber-950"
                >
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <p className="font-semibold text-amber-950">
                      Sandbox preview mode — live ingestion is disabled
                    </p>
                    <p>
                      <span className="font-medium">{selectedFileName}</span> (
                      <span className="font-mono">{framework}</span>) was not
                      uploaded. Live document ingestion, chunk persistence, and
                      automated citation analysis require configuring{" "}
                      <span className="font-mono">
                        {REQUIRED_ENV_KEYS[0]}
                      </span>
                      ,{" "}
                      <span className="font-mono">
                        {REQUIRED_ENV_KEYS[1]}
                      </span>
                      , and{" "}
                      <span className="font-mono">
                        {REQUIRED_ENV_KEYS[2]}
                      </span>{" "}
                      from <span className="font-mono">.env.example</span>.
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  Queue review
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

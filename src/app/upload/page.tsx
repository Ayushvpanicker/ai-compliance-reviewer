import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { UploadIngestForm } from "@/components/UploadIngestForm";

export const metadata: Metadata = {
  title: "Upload document — AI Compliance Reviewer",
  description:
    "Ingest plain text or Markdown compliance documents for chunking, embedding, and grounded review.",
};

export default function UploadPage() {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Queue
            </Link>
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-900 text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                AI Compliance Reviewer
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
            Ingestion
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Upload document
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submit plain text or Markdown policy content to deduplicate, chunk,
            and index embeddings for compliance review.
          </p>
        </section>

        <section
          aria-label="Document ingestion form"
          className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6"
        >
          <UploadIngestForm />
        </section>
      </main>
    </div>
  );
}

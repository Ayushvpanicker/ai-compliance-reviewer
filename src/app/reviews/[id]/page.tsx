import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewWorkspace } from "@/components/ReviewWorkspace";
import { getMockReviewById, MOCK_REVIEWS } from "@/lib/mock-data";
import { loadWorkspaceById } from "@/lib/review-loader";

interface ReviewPageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams(): Array<{ id: string }> {
  return Object.keys(MOCK_REVIEWS).map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: ReviewPageProps): Promise<Metadata> {
  const { id } = await params;
  const mockReview = getMockReviewById(id);
  if (mockReview) {
    return {
      title: `${mockReview.documentTitle} — AI Compliance Reviewer`,
    };
  }
  return {
    title: "Compliance Review Workspace — AI Compliance Reviewer",
  };
}

function WorkspaceSkeleton() {
  return (
    <div
      className="flex min-h-dvh flex-col bg-slate-50 lg:h-dvh lg:overflow-hidden"
      aria-busy="true"
      aria-label="Loading compliance review workspace"
    >
      <div className="h-14 border-b border-slate-200 bg-white px-5 py-3">
        <div className="h-4 w-64 rounded bg-slate-200 motion-safe:animate-pulse" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="space-y-3 border-b border-slate-200 bg-slate-50 p-5 lg:w-[46%] lg:border-b-0 lg:border-r">
          <div className="h-28 rounded-xl border border-slate-200 bg-white motion-safe:animate-pulse" />
          <div className="h-28 rounded-xl border border-slate-200 bg-white motion-safe:animate-pulse" />
          <div className="h-28 rounded-xl border border-slate-200 bg-white motion-safe:animate-pulse" />
        </div>
        <div className="space-y-3 bg-white p-5 lg:w-[54%]">
          <div className="h-16 rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse" />
          <div className="h-36 rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse" />
          <div className="h-36 rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}

async function ReviewWorkspaceLoader({ params }: ReviewPageProps) {
  const { id } = await params;
  const workspace = await loadWorkspaceById(id);
  if (!workspace) {
    notFound();
  }
  return <ReviewWorkspace key={workspace.document.id} workspace={workspace} />;
}

export default function ReviewDetailPage({ params }: ReviewPageProps) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <ReviewWorkspaceLoader params={params} />
    </Suspense>
  );
}

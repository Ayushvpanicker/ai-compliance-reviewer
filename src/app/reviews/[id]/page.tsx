import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewWorkspace } from "@/components/ReviewWorkspace";
import { getMockReviewById, MOCK_REVIEWS } from "@/lib/mock-data";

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
  const review = getMockReviewById(id);
  if (!review) {
    return {
      title: "Review not found — AI Compliance Reviewer",
    };
  }
  return {
    title: `${review.documentTitle} — AI Compliance Reviewer`,
  };
}

export default async function ReviewDetailPage({ params }: ReviewPageProps) {
  const { id } = await params;
  const review = getMockReviewById(id);
  if (!review) {
    notFound();
  }
  return <ReviewWorkspace review={review} />;
}

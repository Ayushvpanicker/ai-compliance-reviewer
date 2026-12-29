"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdmin, hasSupabaseConfig } from "@/lib/db";
import type { WorkspaceAuditEvent } from "@/lib/review-loader";

export type CheckerDecision = "APPROVED" | "FLAGGED";

export type SubmitCheckerDecisionResult =
  | {
      ok: true;
      reviewId: string;
      status: CheckerDecision;
      auditEvent: WorkspaceAuditEvent;
    }
  | {
      ok: false;
      error: string;
    };

const SubmitCheckerDecisionSchema = z.object({
  reviewId: z.uuid("reviewId must be a valid UUID."),
  decision: z.enum(["APPROVED", "FLAGGED"]),
  note: z.string().trim().max(2000, "Note must be 2,000 characters or fewer.").optional(),
});

export async function submitCheckerDecision(
  reviewId: string,
  decision: CheckerDecision,
  note?: string
): Promise<SubmitCheckerDecisionResult> {
  const parsed = SubmitCheckerDecisionSchema.safeParse({
    reviewId,
    decision,
    note,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
    return { ok: false, error: firstIssue };
  }

  if (!hasSupabaseConfig()) {
    return {
      ok: false,
      error:
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    };
  }

  const supabase = getSupabaseAdmin();

  const { data: existing, error: lookupError } = await supabase
    .from("reviews")
    .select("id, document_id, status")
    .eq("id", parsed.data.reviewId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      error: `Failed to load review: ${lookupError.message}`,
    };
  }

  if (!existing) {
    return { ok: false, error: "Review not found." };
  }

  const { error: updateError } = await supabase
    .from("reviews")
    .update({ status: parsed.data.decision })
    .eq("id", parsed.data.reviewId);

  if (updateError) {
    return {
      ok: false,
      error: `Failed to update review status: ${updateError.message}`,
    };
  }

  const cleanNote = parsed.data.note ?? "";
  const { data: insertedEvent, error: auditError } = await supabase
    .from("audit_events")
    .insert({
      review_id: parsed.data.reviewId,
      actor_role: "CHECKER",
      event_type: "CHECKER_DECISION",
      payload: {
        previousStatus: existing.status,
        decision: parsed.data.decision,
        note: cleanNote || null,
        decidedAt: new Date().toISOString(),
      },
    })
    .select("id, review_id, actor_role, event_type, payload, created_at")
    .single();

  if (auditError) {
    return {
      ok: false,
      error: `Review status updated, but failed to record CHECKER_DECISION audit event: ${auditError.message}`,
    };
  }

  revalidatePath(`/reviews/${existing.document_id}`);
  if (existing.document_id !== parsed.data.reviewId) {
    revalidatePath(`/reviews/${parsed.data.reviewId}`);
  }

  return {
    ok: true,
    reviewId: parsed.data.reviewId,
    status: parsed.data.decision,
    auditEvent: {
      id: insertedEvent.id,
      reviewId: insertedEvent.review_id,
      actorRole: insertedEvent.actor_role,
      eventType: insertedEvent.event_type,
      payload: insertedEvent.payload,
      createdAt: insertedEvent.created_at,
    },
  };
}

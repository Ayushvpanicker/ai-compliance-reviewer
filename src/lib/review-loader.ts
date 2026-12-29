import { z } from "zod";
import {
  getSupabaseAdmin,
  hasSupabaseConfig,
  type AuditActorRole,
  type Database,
  type DbReviewDecision,
  type DbReviewStatus,
  type Json,
} from "./db";
import { getMockReviewById } from "./mock-data";
import { hasGoogleAiConfig } from "./retrieval";
import {
  VerifiedAiFindingSchema,
  type FindingSeverity,
  type ReviewDecision,
} from "./schemas";

export interface WorkspaceChunk {
  id: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  sectionTitle?: string;
  pageNumber?: number;
  hash?: string | null;
}

export interface WorkspaceFinding {
  id: string;
  ruleCode: string;
  severity: FindingSeverity;
  title: string;
  description: string;
  recommendation: string;
  excerpt: string;
  confidence: number;
  citationChunkId: string | null;
  citationVerified: boolean;
  originalCitationChunkId?: string;
  framework?: string;
  status?: string;
}

export interface WorkspaceReview {
  id: string;
  documentId: string;
  rubricVersion: string;
  idempotencyKey: string;
  decision: DbReviewDecision;
  status: DbReviewStatus;
  summary: string;
  findings: WorkspaceFinding[];
  createdAt: string;
}

export interface WorkspaceAuditEvent {
  id: string;
  reviewId: string;
  actorRole: AuditActorRole;
  eventType: string;
  payload: Json;
  createdAt: string;
}

export interface WorkspacePayload {
  mode: "live" | "mock";
  document: {
    id: string;
    title: string;
    sourceType: string;
    contentSha256: string;
    createdAt: string;
  };
  chunks: WorkspaceChunk[];
  review: WorkspaceReview | null;
  auditEvents: WorkspaceAuditEvent[];
  supabaseConfigured: boolean;
  aiConfigured: boolean;
}

type ReviewRow = Database["public"]["Tables"]["reviews"]["Row"];
type AuditEventRow = Database["public"]["Tables"]["audit_events"]["Row"];

const UuidSchema = z.uuid();

export function buildReviewIdempotencyKey(
  documentId: string,
  rubricVersion: string
): string {
  const normalizedRubric =
    rubricVersion
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "default";

  return `review:${documentId.trim().toLowerCase()}:${normalizedRubric}`;
}

function mapMockDecision(decision: ReviewDecision): DbReviewDecision {
  switch (decision) {
    case "approved":
      return "PASS";
    case "rejected":
      return "REJECT";
    case "approved_with_conditions":
    case "needs_revision":
    case "pending":
      return "NEEDS_CHECKER";
  }
}

function mapLiveFindings(reviewRow: ReviewRow): WorkspaceFinding[] {
  const parsed = VerifiedAiFindingSchema.array().safeParse(reviewRow.findings);
  if (!parsed.success) {
    return [];
  }

  return parsed.data.map((finding, index) => ({
    id: `${reviewRow.id}-finding-${index}`,
    ruleCode: finding.ruleCode,
    severity: finding.severity,
    title: finding.title,
    description: finding.description,
    recommendation: finding.recommendation,
    excerpt: finding.excerpt,
    confidence: finding.confidence,
    citationChunkId: finding.citationChunkId,
    citationVerified: finding.citationVerified,
    originalCitationChunkId: finding.originalCitationChunkId,
  }));
}

function mapAuditEvent(row: AuditEventRow): WorkspaceAuditEvent {
  return {
    id: row.id,
    reviewId: row.review_id,
    actorRole: row.actor_role,
    eventType: row.event_type,
    payload: row.payload,
    createdAt: row.created_at,
  };
}

export async function loadWorkspaceById(
  id: string
): Promise<WorkspacePayload | null> {
  const supabaseConfigured = hasSupabaseConfig();
  const aiConfigured = hasGoogleAiConfig();

  if (UuidSchema.safeParse(id).success && supabaseConfigured) {
    const supabase = getSupabaseAdmin();

    const { data: docById, error: docByIdError } = await supabase
      .from("documents")
      .select("id, title, source_type, content_sha256, created_at")
      .eq("id", id)
      .maybeSingle();

    if (docByIdError) {
      throw new Error(
        `Failed to load document ${id}: ${docByIdError.message}`
      );
    }

    let document = docById;
    let selectedReview: ReviewRow | null = null;

    if (!document) {
      const { data: reviewById, error: reviewByIdError } = await supabase
        .from("reviews")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (reviewByIdError) {
        throw new Error(
          `Failed to load review ${id}: ${reviewByIdError.message}`
        );
      }

      if (reviewById) {
        selectedReview = reviewById;
        const { data: parentDoc, error: parentDocError } = await supabase
          .from("documents")
          .select("id, title, source_type, content_sha256, created_at")
          .eq("id", reviewById.document_id)
          .maybeSingle();

        if (parentDocError) {
          throw new Error(
            `Failed to load parent document ${reviewById.document_id}: ${parentDocError.message}`
          );
        }

        document = parentDoc;
      }
    }

    if (document) {
      const { data: chunkRows, error: chunksError } = await supabase
        .from("chunks")
        .select("id, chunk_index, content, token_count")
        .eq("document_id", document.id)
        .order("chunk_index", { ascending: true });

      if (chunksError) {
        throw new Error(
          `Failed to load chunks for document ${document.id}: ${chunksError.message}`
        );
      }

      if (!selectedReview) {
        const { data: latestReview, error: latestReviewError } = await supabase
          .from("reviews")
          .select("*")
          .eq("document_id", document.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestReviewError) {
          throw new Error(
            `Failed to load latest review for document ${document.id}: ${latestReviewError.message}`
          );
        }

        selectedReview = latestReview;
      }

      let auditEvents: WorkspaceAuditEvent[] = [];
      if (selectedReview) {
        const { data: eventRows, error: eventsError } = await supabase
          .from("audit_events")
          .select("id, review_id, actor_role, event_type, payload, created_at")
          .eq("review_id", selectedReview.id)
          .order("created_at", { ascending: true });

        if (eventsError) {
          throw new Error(
            `Failed to load audit events for review ${selectedReview.id}: ${eventsError.message}`
          );
        }

        auditEvents = (eventRows ?? []).map(mapAuditEvent);
      }

      return {
        mode: "live",
        document: {
          id: document.id,
          title: document.title,
          sourceType: document.source_type,
          contentSha256: document.content_sha256,
          createdAt: document.created_at,
        },
        chunks: (chunkRows ?? []).map((chunk) => ({
          id: chunk.id,
          chunkIndex: chunk.chunk_index,
          content: chunk.content,
          tokenCount: chunk.token_count,
        })),
        review: selectedReview
          ? {
              id: selectedReview.id,
              documentId: selectedReview.document_id,
              rubricVersion: selectedReview.rubric_version,
              idempotencyKey: selectedReview.idempotency_key,
              decision: selectedReview.decision,
              status: selectedReview.status,
              summary: selectedReview.summary,
              findings: mapLiveFindings(selectedReview),
              createdAt: selectedReview.created_at,
            }
          : null,
        auditEvents,
        supabaseConfigured: true,
        aiConfigured,
      };
    }
  }

  const mock = getMockReviewById(id);
  if (!mock) {
    return null;
  }

  const sortedChunks = [...mock.chunks].sort((a, b) => a.index - b.index);
  const chunkIdSet = new Set(sortedChunks.map((chunk) => chunk.id));
  const decision = mapMockDecision(mock.verdict.decision);

  return {
    mode: "mock",
    document: {
      id: mock.documentId,
      title: mock.documentTitle,
      sourceType: mock.documentType,
      contentSha256: "mock-sample-document",
      createdAt: mock.submittedAt,
    },
    chunks: sortedChunks.map((chunk) => ({
      id: chunk.id,
      chunkIndex: chunk.index,
      content: chunk.content,
      tokenCount: chunk.tokenCount,
      sectionTitle: chunk.sectionTitle,
      pageNumber: chunk.pageNumber,
      hash: chunk.hash ?? null,
    })),
    review: {
      id: mock.id,
      documentId: mock.documentId,
      rubricVersion: mock.framework,
      idempotencyKey: buildReviewIdempotencyKey(
        mock.documentId,
        mock.framework
      ),
      decision,
      status: "AI_EVALUATED",
      summary: mock.verdict.summary,
      findings: mock.verdict.findings.map((finding) => {
        const primaryChunkId = finding.citedChunkIds[0] ?? null;
        return {
          id: finding.id,
          ruleCode: finding.ruleCode,
          severity: finding.severity,
          title: finding.title,
          description: finding.description,
          recommendation: finding.recommendation,
          excerpt: finding.excerpt,
          confidence: finding.confidence,
          citationChunkId: primaryChunkId,
          citationVerified: Boolean(
            primaryChunkId && chunkIdSet.has(primaryChunkId)
          ),
          framework: finding.framework,
          status: finding.status,
        };
      }),
      createdAt: mock.verdict.reviewedAt,
    },
    auditEvents: [
      {
        id: `${mock.id}-audit-ai-evaluated`,
        reviewId: mock.id,
        actorRole: "SYSTEM",
        eventType: "AI_EVALUATED",
        payload: {
          mode: "mock",
          modelId: mock.verdict.modelId,
          groundednessScore: mock.verdict.groundednessScore,
          frameworksChecked: mock.verdict.frameworksChecked,
          decision,
          findingCount: mock.verdict.findings.length,
        },
        createdAt: mock.verdict.reviewedAt,
      },
    ],
    supabaseConfigured,
    aiConfigured,
  };
}

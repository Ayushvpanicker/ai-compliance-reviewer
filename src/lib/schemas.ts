import { z } from "zod";

export const SUPPORTED_FRAMEWORKS = [
  "EU AI Act",
  "GDPR",
  "SOC 2",
  "ISO 27001",
  "HIPAA",
  "NIST AI RMF",
  "SR 11-7",
  "ECOA",
] as const;

export const FindingSeveritySchema = z.enum([
  "low",
  "medium",
  "high",
  "critical",
]);

export const FindingStatusSchema = z.enum([
  "open",
  "acknowledged",
  "resolved",
  "dismissed",
]);

export const ReviewDecisionSchema = z.enum([
  "approved",
  "approved_with_conditions",
  "needs_revision",
  "rejected",
  "pending",
]);

export const ReviewStatusSchema = z.enum([
  "queued",
  "processing",
  "completed",
  "failed",
]);

const IsoTimestampSchema = z.iso.datetime({ offset: true });
const FrameworkLabelSchema = z.string().trim().min(1).max(80);

export const DocumentChunkSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().nonnegative(),
  sectionTitle: z.string().min(1),
  pageNumber: z.number().int().positive(),
  content: z.string().min(1),
  tokenCount: z.number().int().nonnegative(),
  hash: z.string().min(1).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const FindingSchema = z.object({
  id: z.string().min(1),
  ruleCode: z.string().min(1),
  framework: FrameworkLabelSchema,
  severity: FindingSeveritySchema,
  status: FindingStatusSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  confidence: z.number().min(0).max(1),
  citedChunkIds: z.array(z.string().min(1)).min(1),
  excerpt: z.string().min(1),
  createdAt: IsoTimestampSchema.optional(),
  updatedAt: IsoTimestampSchema.optional(),
});

export const ReviewVerdictSchema = z.object({
  reviewId: z.string().min(1),
  documentId: z.string().min(1),
  documentTitle: z.string().min(1),
  decision: ReviewDecisionSchema,
  riskScore: z.number().min(0).max(100),
  summary: z.string().min(1),
  findings: z.array(FindingSchema),
  frameworksChecked: z.array(FrameworkLabelSchema).min(1),
  modelId: z.string().min(1),
  groundednessScore: z.number().min(0).max(1),
  reviewedAt: IsoTimestampSchema,
  reviewerNotes: z.string().optional(),
});

export const ReviewQueueItemSchema = z.object({
  id: z.string().min(1),
  documentTitle: z.string().min(1),
  documentType: z.string().min(1),
  framework: FrameworkLabelSchema,
  status: ReviewStatusSchema,
  decision: ReviewDecisionSchema,
  riskScore: z.number().min(0).max(100),
  findingCount: z.number().int().nonnegative(),
  criticalCount: z.number().int().nonnegative(),
  chunkCount: z.number().int().nonnegative(),
  submittedBy: z.string().min(1),
  submittedAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
});

export const ReviewRecordSchema = ReviewQueueItemSchema.extend({
  documentId: z.string().min(1),
  chunks: z.array(DocumentChunkSchema),
  verdict: ReviewVerdictSchema,
});

export const QueueStatsSchema = z.object({
  totalReviews: z.number().int().nonnegative(),
  completedReviews: z.number().int().nonnegative(),
  pendingReviews: z.number().int().nonnegative(),
  averageRiskScore: z.number().min(0).max(100),
  totalFindings: z.number().int().nonnegative(),
  criticalFindings: z.number().int().nonnegative(),
  needsActionCount: z.number().int().nonnegative(),
  approvedCount: z.number().int().nonnegative(),
  frameworkBreakdown: z.record(z.string(), z.number().int().nonnegative()),
});

export const AiReviewDecisionSchema = z.enum([
  "PASS",
  "NEEDS_CHECKER",
  "REJECT",
]);

export const AiReviewStatusSchema = z.enum([
  "AI_EVALUATED",
  "APPROVED",
  "FLAGGED",
]);

export const AiFindingSchema = z.object({
  ruleCode: z.string().min(1),
  severity: FindingSeveritySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  excerpt: z.string().min(1),
  citationChunkId: z.string().min(1),
  confidence: z.number().min(0).max(1),
});

export const AiReviewVerdictSchema = z.object({
  decision: AiReviewDecisionSchema,
  summary: z.string().min(1),
  findings: z.array(AiFindingSchema),
});

export const VerifiedAiFindingSchema = AiFindingSchema.omit({
  citationChunkId: true,
}).extend({
  citationChunkId: z.string().min(1).nullable(),
  citationVerified: z.boolean(),
  originalCitationChunkId: z.string().min(1).optional(),
});

export type FindingSeverity = z.infer<typeof FindingSeveritySchema>;
export type FindingStatus = z.infer<typeof FindingStatusSchema>;
export type ReviewDecision = z.infer<typeof ReviewDecisionSchema>;
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;
export type DocumentChunk = z.infer<typeof DocumentChunkSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type ReviewVerdict = z.infer<typeof ReviewVerdictSchema>;
export type ReviewQueueItem = z.infer<typeof ReviewQueueItemSchema>;
export type ReviewRecord = z.infer<typeof ReviewRecordSchema>;
export type QueueStats = z.infer<typeof QueueStatsSchema>;
export type AiReviewDecision = z.infer<typeof AiReviewDecisionSchema>;
export type AiReviewStatus = z.infer<typeof AiReviewStatusSchema>;
export type AiFinding = z.infer<typeof AiFindingSchema>;
export type AiReviewVerdict = z.infer<typeof AiReviewVerdictSchema>;
export type VerifiedAiFinding = z.infer<typeof VerifiedAiFindingSchema>;

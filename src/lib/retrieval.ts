import { google } from "@ai-sdk/google";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embed } from "ai";
import { z } from "zod";
import { getSupabaseAdmin, type Database } from "./db";

export const EMBEDDING_DIMENSIONS = 1536;
export const DEFAULT_MATCH_COUNT = 6;
export const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

const DocumentIdSchema = z.uuid();
const MatchCountSchema = z.number().int().positive();
const QueryTextSchema = z.string().trim().min(1, "Query text is required.");

export function hasGoogleAiConfig(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

export function getGeminiModelId(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function getGeminiEmbeddingModelId(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
}

export const MatchedChunkSchema = z.object({
  id: z.uuid(),
  chunk_index: z.number().int().nonnegative(),
  content: z.string(),
  similarity: z.number().finite(),
});

export type MatchedChunk = z.infer<typeof MatchedChunkSchema>;

export interface MatchChunksOptions {
  documentId: string;
  queryEmbedding: readonly number[];
  matchCount?: number;
  client?: SupabaseClient<Database>;
}

export function formatVectorLiteral(embedding: readonly number[]): string {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected a ${EMBEDDING_DIMENSIONS}-dimensional embedding vector, received ${embedding.length}.`
    );
  }

  for (let i = 0; i < embedding.length; i += 1) {
    const value = embedding[i];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(
        `Embedding value at index ${i} must be a finite number.`
      );
    }
  }

  return `[${embedding.join(",")}]`;
}

export async function matchChunks({
  documentId,
  queryEmbedding,
  matchCount = DEFAULT_MATCH_COUNT,
  client,
}: MatchChunksOptions): Promise<MatchedChunk[]> {
  const validDocumentId = DocumentIdSchema.parse(documentId);
  const validMatchCount = MatchCountSchema.parse(matchCount);
  const vectorLiteral = formatVectorLiteral(queryEmbedding);

  const supabase = client ?? getSupabaseAdmin();
  const { data, error } = await supabase.rpc("match_chunks", {
    p_document_id: validDocumentId,
    p_query_embedding: vectorLiteral,
    p_match_count: validMatchCount,
  });

  if (error) {
    throw new Error(
      `match_chunks RPC failed for document ${validDocumentId}: ${error.message}`
    );
  }

  return MatchedChunkSchema.array().parse(data ?? []);
}

export interface RetrieveTopChunksOptions {
  documentId: string;
  queryText: string;
  matchCount?: number;
  embeddingModelId?: string;
  client?: SupabaseClient<Database>;
}

export async function retrieveTopChunks({
  documentId,
  queryText,
  matchCount = DEFAULT_MATCH_COUNT,
  embeddingModelId,
  client,
}: RetrieveTopChunksOptions): Promise<MatchedChunk[]> {
  const validDocumentId = DocumentIdSchema.parse(documentId);
  const validQueryText = QueryTextSchema.parse(queryText);
  const validMatchCount = MatchCountSchema.parse(matchCount);

  const modelId = embeddingModelId?.trim() || getGeminiEmbeddingModelId();

  const { embedding } = await embed({
    model: google.embedding(modelId),
    value: validQueryText,
    providerOptions: {
      google: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    },
  });

  return matchChunks({
    documentId: validDocumentId,
    queryEmbedding: embedding,
    matchCount: validMatchCount,
    client,
  });
}

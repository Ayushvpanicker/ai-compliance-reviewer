import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { embedMany, gateway } from "ai";
import { z } from "zod";
import {
  chunkDocumentText,
  DEFAULT_CHUNK_OVERLAP,
  DEFAULT_CHUNK_SIZE,
} from "@/lib/chunking";
import { getSupabaseAdmin, hasSupabaseConfig } from "@/lib/db";
import { EMBEDDING_DIMENSIONS, formatVectorLiteral } from "@/lib/retrieval";

const MAX_PAYLOAD_BYTES = 200 * 1024;
const DEFAULT_EMBEDDING_MODEL = "openai/text-embedding-3-small";

const IngestRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(300, "Title must be 300 characters or fewer."),
  content: z.string().trim().min(1, "Content is required."),
  sourceType: z.enum(["markdown", "text"]).optional().default("text"),
});

class PayloadTooLargeError extends Error {
  constructor() {
    super("Payload exceeds 200KB limit.");
    this.name = "PayloadTooLargeError";
  }
}

async function readBodyWithinLimit(
  request: Request,
  maxBytes: number
): Promise<string> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new PayloadTooLargeError();
    }
  }

  if (!request.body) {
    return "";
  }

  const reader = request.body.getReader();
  const segments: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new PayloadTooLargeError();
    }

    segments.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const segment of segments) {
    combined.set(segment, offset);
    offset += segment.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(combined);
}

function hasGatewayAuth(request: Request): boolean {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const envOidc = process.env.VERCEL_OIDC_TOKEN?.trim();
  const headerOidc = request.headers.get("x-vercel-oidc-token")?.trim();

  return Boolean(apiKey || envOidc || headerOidc);
}

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: string;
  try {
    rawBody = await readBodyWithinLimit(request, MAX_PAYLOAD_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return NextResponse.json(
        { error: "Payload exceeds 200KB limit." },
        { status: 413 }
      );
    }

    return NextResponse.json(
      { error: "Request body must be valid UTF-8." },
      { status: 400 }
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = IngestRequestSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid ingest request payload.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!hasSupabaseConfig()) {
    return NextResponse.json(
      {
        error:
          "Supabase server configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
      },
      { status: 503 }
    );
  }

  const { title, content, sourceType } = parsed.data;
  const contentSha256 = createHash("sha256")
    .update(content, "utf8")
    .digest("hex");

  const supabase = getSupabaseAdmin();

  const { data: existingDoc, error: existingError } = await supabase
    .from("documents")
    .select("id")
    .eq("content_sha256", contentSha256)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json(
      { error: "Failed to check existing documents." },
      { status: 500 }
    );
  }

  if (existingDoc) {
    return NextResponse.json(
      { documentId: existingDoc.id, deduplicated: true },
      { status: 200 }
    );
  }

  const chunks = chunkDocumentText(content, {
    maxChars: DEFAULT_CHUNK_SIZE,
    overlapChars: DEFAULT_CHUNK_OVERLAP,
  });

  if (chunks.length === 0) {
    return NextResponse.json(
      { error: "Content produced no indexable text chunks." },
      { status: 400 }
    );
  }

  if (!hasGatewayAuth(request)) {
    return NextResponse.json(
      {
        error:
          "AI Gateway configuration is missing. Set AI_GATEWAY_API_KEY to generate document embeddings.",
      },
      { status: 503 }
    );
  }

  const modelId =
    process.env.EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;

  let serializedEmbeddings: string[];
  try {
    const result = await embedMany({
      model: gateway.embeddingModel(modelId),
      values: chunks.map((chunk) => chunk.content),
      dimensions: EMBEDDING_DIMENSIONS,
    });

    if (result.embeddings.length !== chunks.length) {
      return NextResponse.json(
        {
          error:
            "Embedding provider returned an unexpected number of vectors.",
        },
        { status: 502 }
      );
    }

    serializedEmbeddings = result.embeddings.map((embedding) =>
      formatVectorLiteral(embedding)
    );
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Embedding generation failed.";

    return NextResponse.json(
      { error: `Embedding generation failed: ${message}` },
      { status: 502 }
    );
  }

  const { data: insertedDoc, error: insertDocError } = await supabase
    .from("documents")
    .insert({
      title,
      source_type: sourceType,
      content_sha256: contentSha256,
    })
    .select("id")
    .single();

  if (insertDocError) {
    if (insertDocError.code === "23505") {
      const { data: racedDoc, error: racedError } = await supabase
        .from("documents")
        .select("id")
        .eq("content_sha256", contentSha256)
        .maybeSingle();

      if (racedError || !racedDoc) {
        return NextResponse.json(
          { error: "Failed to resolve duplicate document record." },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { documentId: racedDoc.id, deduplicated: true },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "Failed to store document record." },
      { status: 500 }
    );
  }

  const chunkRows = chunks.map((chunk, index) => ({
    document_id: insertedDoc.id,
    chunk_index: chunk.chunkIndex,
    content: chunk.content,
    embedding: serializedEmbeddings[index],
    token_count: chunk.tokenCount,
  }));

  const { error: insertChunksError } = await supabase
    .from("chunks")
    .insert(chunkRows);

  if (insertChunksError) {
    const { error: cleanupError } = await supabase
      .from("documents")
      .delete()
      .eq("id", insertedDoc.id);

    if (cleanupError) {
      return NextResponse.json(
        {
          error:
            "Failed to store document chunks and failed to roll back the parent document record.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Failed to store document chunks." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      documentId: insertedDoc.id,
      chunkCount: chunks.length,
      deduplicated: false,
    },
    { status: 201 }
  );
}

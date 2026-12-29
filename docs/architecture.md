# Architecture

This document describes the ingestion pipeline, vector storage model, append-only audit design, and current live-vs-mock boundaries of `ai-compliance-reviewer`.

## End-to-End Data Flow

```mermaid
flowchart LR
  User["User (/upload)"] --> Form["UploadIngestForm.tsx"]
  Form -->|"POST /api/ingest (JSON <= 200 KB)"| Ingest["/api/ingest Route Handler"]
  Ingest --> Validate["Stream byte cap + UTF-8 + Zod v4"]
  Validate --> Hash["SHA-256 content_sha256"]
  Hash --> Dedup{"Exists in documents?"}
  Dedup -- Yes --> Return200["HTTP 200 { documentId, deduplicated: true }"]
  Dedup -- No --> Chunk["chunkDocumentText (~1000 chars, ~150 overlap)"]
  Chunk --> Embed["embedMany via gateway.embeddingModel (1536 dims)"]
  Embed --> Format["formatVectorLiteral (src/lib/retrieval.ts)"]
  Format --> InsertDoc["Insert public.documents (23505 race-safe)"]
  InsertDoc --> InsertChunks["Insert public.chunks (rollback doc on failure)"]
  InsertChunks --> Return201["HTTP 201 { documentId, chunkCount, deduplicated: false }"]
  InsertChunks -.-> MatchRPC["match_chunks RPC (cosine HNSW)"]
  MatchRPC -.-> Workspace["Review Workspace (/reviews/[id])"]
```

Dashed arrows indicate the planned live retrieval path; `/reviews/[id]` currently reads pre-seeded records from `src/lib/mock-data.ts`.

## Database Entity Relationships

Defined in `supabase/migrations/001_init.sql` and typed in `src/lib/db.ts`.

```mermaid
erDiagram
  DOCUMENTS ||--o{ CHUNKS : contains
  DOCUMENTS ||--o{ REVIEWS : evaluated_by
  REVIEWS ||--o{ AUDIT_EVENTS : logs

  DOCUMENTS {
    uuid id PK
    text title
    text source_type
    text content_sha256 UK
    timestamptz created_at
  }

  CHUNKS {
    uuid id PK
    uuid document_id FK
    integer chunk_index
    text content
    vector_1536 embedding
    integer token_count
  }

  REVIEWS {
    uuid id PK
    uuid document_id FK
    text rubric_version
    text idempotency_key UK
    text decision
    text summary
    jsonb findings
    text status
    timestamptz created_at
  }

  AUDIT_EVENTS {
    uuid id PK
    uuid review_id FK
    text actor_role
    text event_type
    jsonb payload
    timestamptz created_at
  }
```

Constraints and indexes:

- `public.chunks` enforces `unique (document_id, chunk_index)`, `chunk_index >= 0`, `token_count >= 0`, and uses an HNSW cosine index (`idx_chunks_embedding_hnsw` with `m = 16, ef_construction = 64`).
- `public.reviews` enforces `decision in ('PASS', 'NEEDS_CHECKER', 'REJECT')`, `status in ('AI_EVALUATED', 'APPROVED', 'FLAGGED')`, and `unique (idempotency_key)`.
- `public.audit_events` enforces `actor_role in ('SYSTEM', 'MAKER', 'CHECKER')`.
- FK lookup indexes exist on `chunks(document_id)`, `reviews(document_id)`, and `audit_events(review_id)`.
- Row Level Security is enabled on all 4 tables with no default client policies.

## Ingestion Pipeline Details

1. **Client (`src/components/UploadIngestForm.tsx`)**: Accepts pasted text or dropped/selected `.txt` and `.md` files (`<= 200 KB`), auto-infers `sourceType`, displays a live UTF-8 byte meter, submits `POST /api/ingest`, and navigates to `/reviews/${encodeURIComponent(documentId)}` on `200`/`201`.
2. **Request Guard (`src/app/api/ingest/route.ts`)**: Rejects declared or streamed payloads over `204800` bytes with HTTP `413`, decodes strict UTF-8, parses JSON, and validates with Zod v4 (`z.flattenError` for field errors).
3. **Deduplication**: Computes SHA-256 over the trimmed UTF-8 content and checks `documents.content_sha256`. Also handles concurrent duplicate inserts by catching Postgres error code `23505` and returning HTTP `200 { documentId, deduplicated: true }`.
4. **Chunking (`src/lib/chunking.ts`)**: Pure, dependency-free module. Normalizes line endings, groups paragraphs up to `1000` characters, splits oversized paragraphs on sentence then whitespace boundaries (hard slice fallback for unbroken tokens), applies word-aligned overlap capped below `maxChars`, and computes approximate token counts (`Math.ceil(length / 4)`).
5. **Embedding (`ai@7.1.22` + `@ai-sdk/gateway`)**: Calls `embedMany` with `gateway.embeddingModel(modelId)` and top-level `dimensions: 1536`, defaulting to `openai/text-embedding-3-small` unless `EMBEDDING_MODEL` is set.
6. **Persistence & Rollback**: Validates every vector with `formatVectorLiteral()`, inserts the parent `documents` row, and bulk-inserts `chunks`. If chunk insertion fails, the handler attempts to delete the newly inserted `documents` row and reports clearly if rollback also fails.

## Append-Only Audit Trail

`public.audit_events` is protected by trigger `trg_audit_events_append_only`:

- Runs `BEFORE UPDATE OR DELETE` for each row.
- Calls `public.prevent_audit_events_mutation()`, raising an exception for any `UPDATE` or `DELETE` operation.
- Because the trigger fires on row deletions regardless of origin, it also blocks cascading deletes from parent `public.reviews` rows unless explicitly altered by a privileged migration.

This guarantees compliance review events (`SYSTEM`, `MAKER`, `CHECKER`) remain immutable once written.

## Framework Version Notes

- **`ai` `7.1.22` (`@ai-sdk/gateway`):** Uses `gateway.embeddingModel(modelId)` (`gateway.textEmbeddingModel` is deprecated) and supports top-level `dimensions: 1536` directly on `embedMany()`. Authentication uses `AI_GATEWAY_API_KEY`, `VERCEL_OIDC_TOKEN`, or the `x-vercel-oidc-token` request header.
- **`next` `16.5.3`:** `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true`, and loads Tailwind v4 via `turbopack.rules["*.css"]` (`@tailwindcss/turbopack`). Do not export `export const runtime = "nodejs"` from App Router Route Handlers; Next.js `16.5.3` fails the build when `runtime` segment config is combined with `cacheComponents: true` (Node.js is already the default).
- **`zod` `4.6.7`:** Uses Zod v4 APIs (`z.uuid()`, `z.iso.datetime({ offset: true })`, `z.flattenError()`).

## Current Gaps and Next Steps

1. **Live `/reviews/[id]` loading:** `src/app/reviews/[id]/page.tsx` currently resolves only the 6 records in `MOCK_REVIEWS` (`generateStaticParams()`). Newly ingested Supabase UUIDs redirected from `/upload` return `404` until `/reviews/[id]` queries `documents`, `chunks`, and `reviews` from Supabase (mapping cleanly alongside or replacing mock records).
2. **Live compliance review generation API:** Add an evaluation endpoint that queries relevant chunks via `matchChunks()` (`src/lib/retrieval.ts`), runs structured generation against a versioned rubric, persists `public.reviews` keyed by `idempotency_key`, and appends a `SYSTEM` row to `public.audit_events`.
3. **Maker/Checker workflow & audit view:** Wire human `MAKER`/`CHECKER` approval and flagging transitions to append immutable events to `public.audit_events` and render the event timeline in `ReviewWorkspace`.
4. **Live dashboard queue:** Replace `MOCK_REVIEWS_QUEUE` and `getMockQueueStats()` in `src/app/page.tsx` with server-side Supabase queries once live reviews are persisted.
5. **Cleanup:** Remove unused `src/components/UploadReviewModal.tsx` once confirmed no longer needed.
6. **Minor DB linter item:** Add `set search_path = public` to `public.prevent_audit_events_mutation()` if clearing Supabase's `function_search_path_mutable` advisor warning is desired.

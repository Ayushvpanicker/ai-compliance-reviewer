# Architecture

This document describes the ingestion pipeline, Gemini review/chat integration, vector storage model, append-only audit design, and current live-vs-mock boundaries of `ai-compliance-reviewer`.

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
  Chunk --> Embed["embedMany via @ai-sdk/google (outputDimensionality: 1536)"]
  Embed --> Format["formatVectorLiteral (src/lib/retrieval.ts)"]
  Format --> InsertDoc["Insert public.documents (23505 race-safe)"]
  InsertDoc --> InsertChunks["Insert public.chunks (rollback doc on failure)"]
  InsertChunks --> Return201["HTTP 201 { documentId, chunkCount, deduplicated: false }"]
  InsertChunks --> MatchRPC["match_chunks RPC (cosine HNSW)"]
  MatchRPC --> ReviewAPI["POST /api/review (google Gemini + audit_events)"]
  MatchRPC --> ChatAPI["POST /api/chat (google Gemini stream)"]
  ReviewAPI --> Workspace["Review Workspace (/reviews/[id])"]
  ChatAPI --> Workspace
  Workspace -->|"submitCheckerDecision Server Action"| Audit["public.reviews + public.audit_events"]
```

`/reviews/[id]` uses `loadWorkspaceById()` (`src/lib/review-loader.ts`) inside a `<Suspense>` boundary to resolve live Supabase document/review UUIDs while retaining fallback support for the 6 pre-seeded mock records. The `/` dashboard queue still renders `MOCK_REVIEWS_QUEUE`.

## Database Entity Relationships

Defined in `supabase/migrations/001_init.sql` and typed in `src/lib/db.ts`. Existing schema (`vector(1536)`) and UI routes are unchanged by the `@ai-sdk/google` provider migration.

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
5. **Embedding (`ai@7.1.22` + `@ai-sdk/google@4.0.149`)**: Calls `embedMany` with `google.embeddingModel(modelId)` (default `gemini-embedding-001` via `GEMINI_EMBEDDING_MODEL`) and `providerOptions: { google: { outputDimensionality: 1536 } }` so vectors match `public.chunks.embedding vector(1536)` without changing the database schema. Note that `google.textEmbedding(...)` and `google.textEmbeddingModel(...)` are marked `@deprecated` in `@ai-sdk/google@4.0.149`.
6. **Persistence & Rollback**: Validates every vector with `formatVectorLiteral()`, inserts the parent `documents` row, and bulk-inserts `chunks`. If chunk insertion fails, the handler attempts to delete the newly inserted `documents` row and reports clearly if rollback also fails.

## Review, Chat, and Workspace Architecture

- **`POST /api/review` (`src/app/api/review/route.ts`):** Checks `idempotency_key` first (`200 { review, cached: true }`), retrieves top 8 chunks via `retrieveTopChunks()`, runs `generateText({ model: google(modelId), output: Output.object({ schema: AiReviewVerdictSchema }) })` using `GEMINI_MODEL` (default `gemini-3.8-flash`), wraps chunks in `[CHUNK <id>] ... [/CHUNK <id>]` untrusted-evidence delimiters, verifies every cited chunk ID (performing one corrective retry, then flagging unresolved IDs as `citationVerified: false` with `citationChunkId: null`), persists `public.reviews` (race-safe on `23505`), and writes an immutable `AI_EVALUATED` row to `public.audit_events`.
- **`POST /api/chat` (`src/app/api/chat/route.ts`):** Extracts the latest user message, retrieves top 6 chunks via `retrieveTopChunks()`, injects untrusted-evidence `[CHUNK <id>]` tags with inline citation and refusal instructions, awaits `convertToModelMessages(messages)`, and streams via `streamText({ model: google(modelId), ... }).toUIMessageStreamResponse()`.
- **Unified Loader (`src/lib/review-loader.ts`):** `loadWorkspaceById(id)` queries Supabase (`documents` by UUID or fallback lookup via `reviews.id`, ordered `chunks`, latest `reviews` row, and chronological `audit_events`) when given a valid UUID and Supabase env vars are configured, otherwise maps `getMockReviewById(id)` into the same `WorkspacePayload` shape (`mode: "live" | "mock"`). Client components import only types (`import type`) to preserve the server-only boundary.
- **Checker Signoff Action (`src/app/reviews/[id]/actions.ts`):** `"use server"` `submitCheckerDecision(reviewId, decision, note?)` validates input with Zod v4, updates `reviews.status` to `APPROVED` or `FLAGGED`, appends an immutable `CHECKER_DECISION` event (`actor_role: "CHECKER"`) to `public.audit_events`, and calls `revalidatePath`.
- **Workspace UI (`src/app/reviews/[id]/page.tsx` + `src/components/*`):**
  - `page.tsx` keeps `cacheComponents: true` compatibility by wrapping `loadWorkspaceById(id)` inside `<Suspense>` alongside `generateStaticParams()` for mock paths.
  - `ReviewWorkspace.tsx` pairs an ordered left chunk pane (anchor pills, citation badges, smooth `scrollIntoView` respecting `prefers-reduced-motion`) with a right 2-tab panel (**Compliance Check** running `POST /api/review` with deterministic idempotency keys + severity-sorted findings + Checker signoff bar, and **Ask Document**).
  - `DocumentChatPane.tsx` integrates `@ai-sdk/react` `4.0.218` `useChat` + `DefaultChatTransport` against `/api/chat`, converting inline `[CHUNK <uuid>]` tokens into clickable jump-links that highlight/scroll the left pane and open `CitationDrawer` (unmatched IDs render as unverified tags).
  - `CitationDrawer.tsx` provides active chunk inspection with copy-full-UUID feedback, previous/next chunk navigation, and related findings citing the chunk.
  - `AuditTrailDrawer.tsx` renders chronological immutable `audit_events` in an accessible slide-over dialog (`role="dialog"`, Escape close, expandable JSON payloads).

## Append-Only Audit Trail

`public.audit_events` is protected by trigger `trg_audit_events_append_only`:

- Runs `BEFORE UPDATE OR DELETE` for each row.
- Calls `public.prevent_audit_events_mutation()`, raising an exception for any `UPDATE` or `DELETE` operation.
- Because the trigger fires on row deletions regardless of origin, it also blocks cascading deletes from parent `public.reviews` rows unless explicitly altered by a privileged migration.

This guarantees compliance review events (`SYSTEM`, `MAKER`, `CHECKER`) remain immutable once written.

## Framework Version Notes

- **`@ai-sdk/google` `4.0.149` (with `ai` `7.1.22`):**
  - Authentication reads `GOOGLE_GENERATIVE_AI_API_KEY` automatically (`x-goog-api-key` header).
  - Language models: `google(modelId)` (or `google.languageModel(modelId)` / `google.chat(modelId)`), defaulting to `GEMINI_MODEL` (`gemini-3.8-flash`).
  - Embedding models: `google.embeddingModel(modelId)` / `google.embedding(modelId)` (`google.textEmbedding(...)` and `google.textEmbeddingModel(...)` are `@deprecated`), defaulting to `GEMINI_EMBEDDING_MODEL` (`gemini-embedding-001`), configured with `providerOptions: { google: { outputDimensionality: 1536 } }` to preserve the existing `vector(1536)` column.
- **`ai` `7.1.22`:** `convertToModelMessages(messages)` is async and must be awaited.
- **`next` `16.5.3`:** `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true`, and loads Tailwind v4 via `turbopack.rules["*.css"]` (`@tailwindcss/turbopack`). Do not export `export const runtime = "nodejs"` from App Router Route Handlers; Next.js `16.5.3` fails the build when `runtime` segment config is combined with `cacheComponents: true` (Node.js is already the default).
- **`zod` `4.6.7`:** Uses Zod v4 APIs (`z.uuid()`, `z.iso.datetime({ offset: true })`, `z.flattenError()`).

## Current Gaps and Next Steps

1. **Live dashboard queue:** Replace `MOCK_REVIEWS_QUEUE` and `getMockQueueStats()` in `src/app/page.tsx` with server-side Supabase queries once ready to display ingested/evaluated records on `/`.
2. **Cleanup:** Remove unused `src/components/UploadReviewModal.tsx` once confirmed no longer needed.
3. **Minor DB linter item:** Add `set search_path = public` to `public.prevent_audit_events_mutation()` if clearing Supabase's `function_search_path_mutable` advisor warning is desired.
4. **Prompt-injection hardening:** Optionally restrict client-supplied `messages` roles in `POST /api/chat` to `"user" | "assistant"` (disallowing client `"system"` role messages).

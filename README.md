# AI Compliance Reviewer

Next.js App Router application for ingesting policy documents, indexing vector embeddings in PostgreSQL (`pgvector`), and reviewing compliance findings with verbatim chunk citations using Google Gemini via `@ai-sdk/google`.

For data-flow diagrams, entity relationships, and framework-specific design notes, see [docs/architecture.md](docs/architecture.md).

## Current Status (Live vs. Mock)

| Area | Route / Module | Current Backing |
| --- | --- | --- |
| Document ingestion UI | `/upload` (`src/components/UploadIngestForm.tsx`) | Live (`POST /api/ingest`) |
| Document ingestion API | `POST /api/ingest` (`src/app/api/ingest/route.ts`) | Live (Supabase `documents`/`chunks` + `@ai-sdk/google` embeddings) |
| Structured review API | `POST /api/review` (`src/app/api/review/route.ts`) | Live (Supabase `reviews`/`audit_events` + `google(...)` structured output) |
| Grounded document chat API | `POST /api/chat` (`src/app/api/chat/route.ts`) | Live (Supabase `match_chunks` + `google(...)` streaming) |
| Vector retrieval helper | `src/lib/retrieval.ts` | Live (`public.match_chunks` RPC via `getSupabaseAdmin()`) |
| Checker signoff action | `src/app/reviews/[id]/actions.ts` | Live (`submitCheckerDecision` Server Action -> `reviews.status` + `audit_events`) |
| Split review workspace | `/reviews/[id]` (`src/app/reviews/[id]/page.tsx`) | Hybrid (Live Supabase UUIDs + Mock fallback via `src/lib/review-loader.ts`) |
| Compliance review queue | `/` (`src/app/page.tsx`) | Mock (`MOCK_REVIEWS_QUEUE`, `getMockQueueStats()` in `src/lib/mock-data.ts`) |

`/reviews/[id]` resolves live Supabase document or review UUIDs when configured (via `loadWorkspaceById()` in `src/lib/review-loader.ts`) and falls back to the 6 pre-seeded mock records for sandbox exploration. The `/` dashboard queue still renders `MOCK_REVIEWS_QUEUE`. The existing Supabase database schema (`vector(1536)`) is unchanged.

## Tech Stack

Exact installed versions (from `node_modules/*/package.json`):

- **Framework:** `next` `16.5.3` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
- **UI Runtime:** `react` `19.3.1`, `react-dom` `19.3.1`
- **Styling:** `tailwindcss` `4.3.3`, `@tailwindcss/turbopack` `4.3.3`
- **Icons:** `lucide-react` `1.96.0`
- **AI SDK:** `ai` `7.1.22`, `@ai-sdk/react` `4.0.218`, `@ai-sdk/google` `4.0.149`
- **Validation:** `zod` `4.6.7`
- **Database Client:** `@supabase/supabase-js` `2.121.0`
- **Database:** PostgreSQL with `pgvector` and `pgcrypto` extensions
- **Tooling:** `typescript` `5.9.3` (`"strict": true`), `eslint` `10.17.0`, `eslint-config-next` `16.5.3`

## Project Structure

```text
ai-compliance-reviewer/
├── .env.example
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── tsconfig.json
├── docs/
│   └── architecture.md            # Mermaid architecture/ER diagrams & integration notes
├── supabase/
│   └── migrations/
│       └── 001_init.sql           # Idempotent schema, HNSW index, audit trigger, match_chunks RPC, RLS
└── src/
    ├── app/
    │   ├── globals.css            # Tailwind v4 base & neutral light theme tokens
    │   ├── layout.tsx             # Root layout (Geist / Geist Mono fonts & metadata)
    │   ├── page.tsx               # Compliance Review Queue dashboard (mock-backed)
    │   ├── api/
    │   │   ├── chat/
    │   │   │   └── route.ts       # POST /api/chat (grounded streaming chat via Gemini)
    │   │   ├── ingest/
    │   │   │   └── route.ts       # POST /api/ingest (chunking + Gemini embeddings -> Supabase)
    │   │   └── review/
    │   │       └── route.ts       # POST /api/review (idempotent Gemini compliance review)
    │   ├── reviews/
    │   │   └── [id]/
    │   │       ├── actions.ts     # submitCheckerDecision Server Action -> reviews + audit_events
    │   │       ├── not-found.tsx  # Fallback UI for unknown review IDs
    │   │       └── page.tsx       # Split review workspace (<Suspense> live UUID + mock fallback)
    │   └── upload/
    │       └── page.tsx           # Document ingestion page
    ├── components/
    │   ├── AuditTrailDrawer.tsx   # Immutable chronological audit_events slide-over drawer
    │   ├── CitationDrawer.tsx     # Citation inspector (copy UUID, prev/next, related findings)
    │   ├── DocumentChatPane.tsx   # @ai-sdk/react v4 useChat RAG pane w/ [CHUNK <uuid>] jump links
    │   ├── ReviewWorkspace.tsx    # Left chunk pane + right Compliance Check / Ask Document tabs + Checker signoff
    │   ├── UploadIngestForm.tsx   # Client form for paste/drag-drop upload -> POST /api/ingest
    │   └── UploadReviewModal.tsx  # Earlier sandbox modal (unused after /upload replaced modal CTA)
    └── lib/
        ├── chunking.ts            # Pure paragraph/sentence chunker (~1000 chars, ~150 overlap)
        ├── db.ts                  # Typed Database interface, hasSupabaseConfig(), getSupabaseAdmin()
        ├── mock-data.ts           # 6 Zod-validated mock review records with verbatim excerpts
        ├── retrieval.ts           # formatVectorLiteral(), matchChunks(), retrieveTopChunks()
        ├── review-loader.ts       # loadWorkspaceById() (live Supabase + mock fallback) & shared types
        └── schemas.ts             # Pure Zod v4 schemas & inferred TypeScript domain types
```

## Local Setup

1. Install dependencies (Node.js 22+ recommended):

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and populate values (`.gitignore` ignores `.env*` while keeping `!.env.example` tracked):

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Configure environment variables:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes (for live DB routes) | None | Absolute `http:` or `https:` Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (for live DB routes) | None | Server-only Supabase service role key; never expose to clients |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes (for Gemini routes) | None | Google AI API key read by `@ai-sdk/google` (`x-goog-api-key`) |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Gemini model ID passed to `google(...)` for `POST /api/review` and `POST /api/chat` |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Gemini embedding model ID used with `outputDimensionality: 1536` |

4. Apply `supabase/migrations/001_init.sql` to your Supabase/PostgreSQL database via the Supabase SQL Editor or CLI:

   ```bash
   psql "$DATABASE_URL" -f supabase/migrations/001_init.sql
   ```

   The migration is idempotent (`create extension if not exists`, `create table if not exists`, `create index if not exists`, `drop trigger if exists`).

5. Start the development server and run checks:

   ```bash
   npm run dev
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

Note: `npm run build` succeeds even when Supabase and Google AI environment variables are unset because `src/lib/db.ts` reads and validates env vars lazily inside `getSupabaseAdmin()` rather than at module import time.

## Google Gemini Integration (`@ai-sdk/google` `4.0.149`)

- **Embeddings (`POST /api/ingest`, `src/lib/retrieval.ts`):** Uses `google.embeddingModel(modelId)` (or `google.embedding(modelId)`; note `google.textEmbedding(...)` is marked `@deprecated` in `@ai-sdk/google` `4.0.149`) with `providerOptions: { google: { outputDimensionality: 1536 } }` and default model `gemini-embedding-001`, keeping the `public.chunks.embedding vector(1536)` column and `match_chunks` RPC unchanged.
- **Language models (`POST /api/review`, `POST /api/chat`):** Uses `google(modelId)` with default model `gemini-3.8-flash` (overridable via `GEMINI_MODEL`).
- **Authentication:** `@ai-sdk/google` reads `GOOGLE_GENERATIVE_AI_API_KEY` automatically for the `x-goog-api-key` header.

## Database Schema

Defined in `supabase/migrations/001_init.sql` and mirrored strictly in `src/lib/db.ts` (`Database.public`). Unchanged by the `@ai-sdk/google` migration.

### Tables

- **`public.documents`**: `id` (`uuid` PK), `title` (`text`), `source_type` (`text`), `content_sha256` (`text` UNIQUE), `created_at` (`timestamptz`).
- **`public.chunks`**: `id` (`uuid` PK), `document_id` (`uuid` FK -> `documents.id` ON DELETE CASCADE), `chunk_index` (`integer >= 0`), `content` (`text`), `embedding` (`vector(1536)`), `token_count` (`integer >= 0`), UNIQUE `(document_id, chunk_index)`.
- **`public.reviews`**: `id` (`uuid` PK), `document_id` (`uuid` FK -> `documents.id` ON DELETE CASCADE), `rubric_version` (`text`), `idempotency_key` (`text` UNIQUE), `decision` (`'PASS' | 'NEEDS_CHECKER' | 'REJECT'`), `summary` (`text`), `findings` (`jsonb` default `'[]'`), `status` (`'AI_EVALUATED' | 'APPROVED' | 'FLAGGED'`), `created_at` (`timestamptz`).
- **`public.audit_events`**: `id` (`uuid` PK), `review_id` (`uuid` FK -> `reviews.id` ON DELETE CASCADE), `actor_role` (`'SYSTEM' | 'MAKER' | 'CHECKER'`), `event_type` (`text`), `payload` (`jsonb` default `'{}'`), `created_at` (`timestamptz`).

### Indexes, Trigger, and RLS

- **Vector index:** `idx_chunks_embedding_hnsw` on `public.chunks` using `hnsw (embedding vector_cosine_ops) with (m = 16, ef_construction = 64)`.
- **Foreign key indexes:** `idx_chunks_document_id`, `idx_reviews_document_id`, `idx_audit_events_review_id`.
- **Append-only audit trail:** `trg_audit_events_append_only` (`BEFORE UPDATE OR DELETE` on `public.audit_events`) executes `public.prevent_audit_events_mutation()`, raising an exception on mutations (including cascading deletes originating from parent `reviews`).
- **Row Level Security:** Enabled on `documents`, `chunks`, `reviews`, and `audit_events` with no anonymous/authenticated policies. Server-side access operates through `getSupabaseAdmin()`.

### Vector Search RPC

```sql
public.match_chunks(
  p_document_id uuid,
  p_query_embedding vector(1536),
  p_match_count integer default 6
)
returns table (
  id uuid,
  chunk_index integer,
  content text,
  similarity double precision
)
```

Runs as `language sql stable security invoker set search_path = public, extensions`, filters `embedding is not null`, orders by cosine distance (`<=>`) ascending, and clamps `p_match_count` to `[0, 100]`. Called from TypeScript via `matchChunks()` and `retrieveTopChunks()` in `src/lib/retrieval.ts`, which formats `1536`-dimensional vectors with `formatVectorLiteral()` and validates returned rows with Zod v4 `MatchedChunkSchema`.

## API Contract: `POST /api/ingest`

Implemented in `src/app/api/ingest/route.ts`.

### Request Body

```json
{
  "title": "EU AI Act High-Risk Assessment",
  "content": "Full policy text or Markdown content...",
  "sourceType": "markdown"
}
```

Validation rules (Zod v4 `IngestRequestSchema`):

- Maximum request body size: `204800` bytes (`200 KB`), enforced on both the `Content-Length` header and streamed body bytes.
- Encoding: strict UTF-8 JSON.
- `title`: trimmed string, `1..300` characters.
- `content`: trimmed non-empty string.
- `sourceType`: optional `"markdown" | "text"` (defaults to `"text"`).

### Processing Pipeline

1. Enforces `200 KB` byte limit (`413` on overflow) and validates UTF-8 JSON + Zod schema (`400` on invalid input).
2. Verifies `hasSupabaseConfig()` (`503` if missing).
3. Computes SHA-256 hex digest of trimmed `content` and queries `public.documents` by `content_sha256`. If a matching document already exists, returns `200` without calling the embedding model.
4. Splits `content` via `chunkDocumentText()` (`maxChars: 1000`, `overlapChars: 150`).
5. Verifies `GOOGLE_GENERATIVE_AI_API_KEY` is configured (`503` if absent).
6. Calls `embedMany` with `google.embeddingModel(modelId)` (`GEMINI_EMBEDDING_MODEL` or `gemini-embedding-001`) and `providerOptions: { google: { outputDimensionality: 1536 } }`, then validates/serializes vectors via `formatVectorLiteral()`.
7. Inserts the `documents` row (handling Postgres unique race `23505` by returning `200` with the existing `documentId`), then inserts all `chunks` rows. If chunk insertion fails, attempts rollback deletion of the parent `documents` row.

### Responses

| Status | Meaning | Example Body |
| --- | --- | --- |
| `201` | Document chunked, embedded, and stored | `{ "documentId": "uuid", "chunkCount": 4, "deduplicated": false }` |
| `200` | Duplicate `content_sha256` already indexed | `{ "documentId": "uuid", "deduplicated": true }` |
| `400` | Invalid UTF-8, invalid JSON, schema failure, or empty chunks | `{ "error": "Invalid ingest request payload.", "fieldErrors": { "title": ["Title is required."] } }` |
| `413` | Payload exceeds `200 KB` limit | `{ "error": "Payload exceeds 200KB limit." }` |
| `500` | Database read/insert/rollback failure | `{ "error": "Failed to store document chunks." }` |
| `502` | Embedding provider error or unexpected vector count/dimension | `{ "error": "Embedding generation failed: ..." }` |
| `503` | Missing Supabase config or Google AI API key | `{ "error": "Supabase server configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY." }` |

### Example `curl`

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Sample Vendor DPA",
    "sourceType": "markdown",
    "content": "# Data Processing Addendum\n\nSub-processors must be approved in writing prior to processing personal data."
  }'
```

## Routes

| Route | Type | Status | Description |
| --- | --- | --- | --- |
| `/` | Server Component | Mock | Compliance review queue dashboard with KPI strip and review table |
| `/upload` | Server Component + client form | Live | Paste or drag-drop `.txt`/`.md` files (`<= 200 KB`), submits to `POST /api/ingest` |
| `/reviews/[id]` | Dynamic Server Component (`<Suspense>` + `generateStaticParams`) | Hybrid | Resolves live Supabase document/review UUIDs or mock review IDs via `loadWorkspaceById()`; left chunk viewer, right **Compliance Check** / **Ask Document** (`useChat`) tabs, Checker signoff bar, `CitationDrawer`, and `AuditTrailDrawer` |
| `/api/ingest` | Route Handler (`POST`) | Live | Validates, deduplicates, chunks, embeds via Gemini, and stores documents and chunks |
| `/api/review` | Route Handler (`POST`) | Live | Idempotent structured compliance review via `google(...)`, citation verification, and `audit_events` logging |
| `/api/chat` | Route Handler (`POST`) | Live | Grounded streaming Q&A over retrieved chunks via `google(...)` and `toUIMessageStreamResponse()` |

## Security and Governance Notes

- `SUPABASE_SERVICE_ROLE_KEY` and `GOOGLE_GENERATIVE_AI_API_KEY` are read strictly on the server; `getSupabaseAdmin()` throws if invoked when `typeof window !== "undefined"`.
- Supabase client auth disables session persistence, token refresh, and URL detection (`persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false`).
- Lazy environment validation prevents hardcoded fallback credentials and allows `next build` to run cleanly without secrets present.
- Row Level Security is enabled on all 4 tables with zero default anonymous/authenticated policies.
- `public.audit_events` enforces append-only immutability at the database trigger layer (`trg_audit_events_append_only`).
- `POST /api/ingest` enforces a strict `200 KB` cap both before buffering (`Content-Length`) and while reading the request stream, preventing unbounded payload buffering.

## Vercel Deployment Checklist

1. Import the repository with root directory set to `ai-compliance-reviewer` (or deploy from this directory).
2. Configure environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (sensitive / server-only)
   - `GOOGLE_GENERATIVE_AI_API_KEY` (sensitive / server-only)
   - `GEMINI_MODEL` (optional; defaults to `gemini-3.8-flash`)
   - `GEMINI_EMBEDDING_MODEL` (optional; defaults to `gemini-embedding-001`)
3. Apply `supabase/migrations/001_init.sql` to the target Supabase project before enabling traffic on `/upload` or `/api/*`.
4. Note on `next.config.ts`: `cacheComponents: true` and `partialPrefetching: true` are enabled. Do **not** add `export const runtime = "nodejs"` to Route Handlers, as Next.js `16.5.3` rejects the `runtime` segment config when `cacheComponents` is enabled.
5. Verify locally prior to deploying: `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

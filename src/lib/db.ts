import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DbReviewDecision = "PASS" | "NEEDS_CHECKER" | "REJECT";
export type DbReviewStatus = "AI_EVALUATED" | "APPROVED" | "FLAGGED";
export type AuditActorRole = "SYSTEM" | "MAKER" | "CHECKER";

export interface Database {
  public: {
    Tables: {
      documents: {
        Row: {
          id: string;
          title: string;
          source_type: string;
          content_sha256: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          source_type: string;
          content_sha256: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          source_type?: string;
          content_sha256?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      chunks: {
        Row: {
          id: string;
          document_id: string;
          chunk_index: number;
          content: string;
          embedding: string | null;
          token_count: number;
        };
        Insert: {
          id?: string;
          document_id: string;
          chunk_index: number;
          content: string;
          embedding?: string | null;
          token_count: number;
        };
        Update: {
          id?: string;
          document_id?: string;
          chunk_index?: number;
          content?: string;
          embedding?: string | null;
          token_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "chunks_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          id: string;
          document_id: string;
          rubric_version: string;
          idempotency_key: string;
          decision: DbReviewDecision;
          summary: string;
          findings: Json;
          status: DbReviewStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          document_id: string;
          rubric_version: string;
          idempotency_key: string;
          decision: DbReviewDecision;
          summary: string;
          findings?: Json;
          status: DbReviewStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          document_id?: string;
          rubric_version?: string;
          idempotency_key?: string;
          decision?: DbReviewDecision;
          summary?: string;
          findings?: Json;
          status?: DbReviewStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_events: {
        Row: {
          id: string;
          review_id: string;
          actor_role: AuditActorRole;
          event_type: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          review_id: string;
          actor_role: AuditActorRole;
          event_type: string;
          payload?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          review_id?: string;
          actor_role?: AuditActorRole;
          event_type?: string;
          payload?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_events_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "reviews";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      match_chunks: {
        Args: {
          p_document_id: string;
          p_query_embedding: string;
          p_match_count?: number;
        };
        Returns: {
          id: string;
          chunk_index: number;
          content: string;
          similarity: number;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

function readSupabaseEnv(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey };
}

export function hasSupabaseConfig(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }

  const env = readSupabaseEnv();
  if (!env) {
    return false;
  }

  try {
    const parsed = new URL(env.url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (typeof window !== "undefined") {
    throw new Error(
      "getSupabaseAdmin cannot be called in a browser environment."
    );
  }

  const env = readSupabaseEnv();
  if (!env) {
    throw new Error(
      "Missing Supabase server configuration: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(env.url);
  } catch {
    throw new Error(
      "Invalid NEXT_PUBLIC_SUPABASE_URL: expected an absolute HTTP or HTTPS URL."
    );
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error(
      "Invalid NEXT_PUBLIC_SUPABASE_URL protocol: expected http: or https:."
    );
  }

  return createClient<Database>(env.url, env.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

import path from "path";

export const STORAGE_PROVIDER: "local" | "supabase" =
  process.env.STORAGE_PROVIDER === "supabase" &&
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.SUPABASE_SERVICE_ROLE_KEY
    ? "supabase"
    : "local";

export const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  "little-world-family-memories-local-dev-secret-change-me";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const DATA_DIR = process.env.VERCEL
  ? "/tmp/little-world-data"
  : path.join(process.cwd(), "data");
export const DB_PATH = path.join(DATA_DIR, "family-memories.db");
export const STORAGE_ROOT = path.join(DATA_DIR, "storage");
export const ORIGINALS_DIR = path.join(STORAGE_ROOT, "originals");
export const PREVIEWS_DIR = path.join(STORAGE_ROOT, "previews");
export const CHUNKS_DIR = path.join(STORAGE_ROOT, "chunks");
export const AVATARS_DIR = path.join(STORAGE_ROOT, "avatars");

export const SIGNED_URL_TTL_SECONDS = 60 * 60 * 6; // 6 hours
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const SESSION_COOKIE_NAME = "lw_family_session";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

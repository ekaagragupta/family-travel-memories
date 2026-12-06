import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import {
  AVATARS_DIR,
  ORIGINALS_DIR,
  PREVIEWS_DIR,
  STORAGE_PROVIDER,
} from "./config";

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getOriginalDiskPath(relativePath: string): string {
  const resolved = path.resolve(ORIGINALS_DIR, relativePath);
  if (!resolved.startsWith(path.resolve(ORIGINALS_DIR))) {
    throw new Error("Invalid storage path");
  }
  return resolved;
}

export function getPreviewDiskPath(relativePath: string): string {
  const resolved = path.resolve(PREVIEWS_DIR, relativePath);
  if (!resolved.startsWith(path.resolve(PREVIEWS_DIR))) {
    throw new Error("Invalid preview path");
  }
  return resolved;
}

export function getAvatarDiskPath(filename: string): string {
  const resolved = path.resolve(AVATARS_DIR, path.basename(filename));
  return resolved;
}

export async function syncToCloudStorageIfEnabled(
  bucket: "family-originals" | "family-previews",
  relativePath: string,
  diskPath: string,
  contentType: string
) {
  if (STORAGE_PROVIDER !== "supabase") return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  const stream = fs.readFileSync(diskPath);
  await supabase.storage.from(bucket).upload(relativePath, stream, {
    contentType,
    upsert: true,
  });
}

export async function removeStoredMediaFiles(
  originalRelPath: string,
  previewRelPath: string | null
) {
  try {
    const orig = getOriginalDiskPath(originalRelPath);
    if (fs.existsSync(orig)) fs.unlinkSync(orig);
  } catch {
    // ignore missing
  }
  if (previewRelPath) {
    try {
      const prev = getPreviewDiskPath(previewRelPath);
      if (fs.existsSync(prev)) fs.unlinkSync(prev);
    } catch {
      // ignore missing
    }
  }
  if (STORAGE_PROVIDER === "supabase") {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      await supabase.storage.from("family-originals").remove([originalRelPath]);
      if (previewRelPath) {
        await supabase.storage.from("family-previews").remove([previewRelPath]);
      }
    }
  }
}

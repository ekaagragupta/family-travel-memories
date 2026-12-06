import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getDb } from "./db";
import {
  computeFileSha256,
  detectMediaType,
  inferMimeType,
  processOriginalMedia,
  sanitizeFilename,
} from "./media-processor";
import { enrichMediaRows } from "./queries";
import {
  getOriginalDiskPath,
  getPreviewDiskPath,
  syncToCloudStorageIfEnabled,
} from "./storage";
import type { MediaItem } from "./types";

export async function finalizeIngestedOriginalFile(params: {
  familyId: string;
  tripId: string;
  folderId: string | null;
  uploadedBy: string;
  originalFilename: string;
  providedMimeType?: string;
  caption?: string;
  description?: string;
  locationName?: string;
  /** Temporary file path on disk (moved untouched into originals/) OR raw Buffer */
  sourceFilePath?: string;
  sourceBuffer?: Buffer;
}): Promise<MediaItem> {
  const cleanName = sanitizeFilename(params.originalFilename);
  const mimeType = inferMimeType(cleanName, params.providedMimeType);
  const mediaType = detectMediaType(mimeType, cleanName);
  if (!mediaType) {
    throw new Error(
      `Unsupported file format for "${params.originalFilename}". Please upload a photo or video.`
    );
  }

  const mediaId = crypto.randomUUID();
  const originalRelPath = path.posix.join(
    params.familyId,
    params.tripId,
    `${mediaId}_${cleanName}`
  );
  const originalDiskPath = getOriginalDiskPath(originalRelPath);
  const origDir = path.dirname(originalDiskPath);
  if (!fs.existsSync(origDir)) {
    fs.mkdirSync(origDir, { recursive: true });
  }

  // Write or move exact untouched original bytes — zero compression or conversion!
  if (params.sourceFilePath) {
    try {
      fs.renameSync(params.sourceFilePath, originalDiskPath);
    } catch {
      fs.copyFileSync(params.sourceFilePath, originalDiskPath);
      fs.unlinkSync(params.sourceFilePath);
    }
  } else if (params.sourceBuffer) {
    fs.writeFileSync(originalDiskPath, params.sourceBuffer);
  } else {
    throw new Error("No file payload provided.");
  }

  const stat = fs.statSync(originalDiskPath);
  const sha256 = await computeFileSha256(originalDiskPath);

  const previewExt = mediaType === "video" ? "jpg" : "webp";
  const previewRelPath = path.posix.join(
    params.familyId,
    params.tripId,
    `${mediaId}_preview.${previewExt}`
  );
  const previewDiskPath = getPreviewDiskPath(previewRelPath);

  const meta = await processOriginalMedia(
    originalDiskPath,
    previewDiskPath,
    mediaType
  );

  // Sync to Supabase Storage if configured
  await syncToCloudStorageIfEnabled(
    "family-originals",
    originalRelPath,
    originalDiskPath,
    mimeType
  );
  if (meta.previewCreated && fs.existsSync(previewDiskPath)) {
    await syncToCloudStorageIfEnabled(
      "family-previews",
      previewRelPath,
      previewDiskPath,
      mediaType === "video" ? "image/jpeg" : "image/webp"
    );
  }

  const db = getDb();
  const now = new Date().toISOString();

  await db.prepare(
    `INSERT INTO media (
      id, family_id, trip_id, folder_id, uploaded_by, media_type,
      original_filename, mime_type, file_size, sha256,
      original_storage_path, preview_storage_path,
      width, height, duration_seconds, fps, codec,
      caption, description, location_name, latitude, longitude,
      taken_at, exif_json, is_favourite, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    mediaId,
    params.familyId,
    params.tripId,
    params.folderId || null,
    params.uploadedBy,
    mediaType,
    params.originalFilename,
    mimeType,
    stat.size,
    sha256,
    originalRelPath,
    meta.previewCreated ? previewRelPath : null,
    meta.width,
    meta.height,
    meta.duration_seconds,
    meta.fps,
    meta.codec,
    (params.caption || "").trim(),
    (params.description || "").trim(),
    (params.locationName || "").trim(),
    meta.latitude,
    meta.longitude,
    meta.taken_at,
    JSON.stringify(meta.exif),
    now
  );

  const inserted = await db
    .prepare(
      `SELECT m.*,
        t.title AS trip_title,
        t.destination AS trip_destination,
        f.name AS folder_name,
        u.display_name AS uploader_name,
        u.avatar_url AS uploader_avatar
       FROM media m
       JOIN trips t ON t.id = m.trip_id
       LEFT JOIN folders f ON f.id = m.folder_id
       JOIN users u ON u.id = m.uploaded_by
       WHERE m.id = ?`
    )
    .get(mediaId);

  return (await enrichMediaRows([inserted as never], params.uploadedBy))[0];
}

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { CHUNKS_DIR } from "@/lib/config";
import { getDb } from "@/lib/db";
import { detectMediaType, inferMimeType } from "@/lib/media-processor";
import { getTripById } from "@/lib/queries";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    tripId?: string;
    folderId?: string | null;
    originalFilename?: string;
    mimeType?: string;
    totalSize?: number;
    totalChunks?: number;
  };

  const tripId = (body.tripId || "").trim();
  const folderId = body.folderId ? body.folderId.trim() : null;
  const originalFilename = (body.originalFilename || "").trim();
  const totalSize = Number(body.totalSize || 0);
  const totalChunks = Number(body.totalChunks || 0);

  const trip = await getTripById(tripId, user.family_id);
  if (!trip || trip.deleted_at) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  const mimeType = inferMimeType(originalFilename, body.mimeType);
  if (!detectMediaType(mimeType, originalFilename)) {
    return NextResponse.json(
      { error: `Unsupported file format: ${originalFilename}` },
      { status: 400 }
    );
  }

  if (totalChunks < 1 || totalSize < 1) {
    return NextResponse.json(
      { error: "Invalid file size or chunk count." },
      { status: 400 }
    );
  }

  const uploadId = crypto.randomUUID();
  const tempDir = path.join(CHUNKS_DIR, uploadId);
  fs.mkdirSync(tempDir, { recursive: true });

  const db = getDb();
  await db.prepare(
    `INSERT INTO upload_sessions (
      id, family_id, trip_id, folder_id, user_id,
      original_filename, mime_type, total_size, total_chunks,
      received_chunks_json, temp_dir, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'active', ?)`
  ).run(
    uploadId,
    user.family_id,
    tripId,
    folderId,
    user.id,
    originalFilename,
    mimeType,
    totalSize,
    totalChunks,
    tempDir,
    new Date().toISOString()
  );

  return NextResponse.json({ uploadId });
}

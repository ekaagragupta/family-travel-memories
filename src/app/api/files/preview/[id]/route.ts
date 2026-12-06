import fs from "fs";
import { NextResponse } from "next/server";
import { getSessionUser, verifySignedFileToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getOriginalDiskPath, getPreviewDiskPath } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") || "";

  let familyId: string | null = null;
  if (token) {
    const verified = verifySignedFileToken(token, id, "preview");
    if (verified) familyId = verified.fid;
  }
  if (!familyId) {
    const user = await getSessionUser();
    if (user) familyId = user.family_id;
  }
  if (!familyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const row = (await db
    .prepare(
      `SELECT media_type, mime_type, original_storage_path, preview_storage_path
       FROM media WHERE id = ? AND family_id = ?`
    )
    .get(id, familyId)) as
    | {
        media_type: "image" | "video";
        mime_type: string;
        original_storage_path: string;
        preview_storage_path: string | null;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (row.preview_storage_path) {
    const prevDisk = getPreviewDiskPath(row.preview_storage_path);
    if (fs.existsSync(prevDisk)) {
      const data = fs.readFileSync(prevDisk);
      return new Response(data, {
        headers: {
          "Content-Type":
            row.media_type === "video" ? "image/jpeg" : "image/webp",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }
  }

  // Fallback for images where preview wasn't needed/generated (e.g., GIF or SVG/WEBP)
  if (row.media_type === "image") {
    const origDisk = getOriginalDiskPath(row.original_storage_path);
    if (fs.existsSync(origDisk)) {
      const data = fs.readFileSync(origDisk);
      return new Response(data, {
        headers: {
          "Content-Type": row.mime_type || "image/jpeg",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }
  }

  return NextResponse.json({ error: "Preview unavailable" }, { status: 404 });
}

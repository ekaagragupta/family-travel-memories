import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { finalizeIngestedOriginalFile } from "@/lib/media-ingest";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    uploadId?: string;
    caption?: string;
    description?: string;
    locationName?: string;
  };
  const uploadId = (body.uploadId || "").trim();

  const db = getDb();
  const session = (await db
    .prepare(
      `SELECT * FROM upload_sessions WHERE id = ? AND family_id = ? AND user_id = ? AND status = 'active'`
    )
    .get(uploadId, user.family_id, user.id)) as
    | {
        id: string;
        family_id: string;
        trip_id: string;
        folder_id: string | null;
        original_filename: string;
        mime_type: string;
        total_size: number;
        total_chunks: number;
        temp_dir: string;
      }
    | undefined;

  if (!session) {
    return NextResponse.json(
      { error: "Upload session not found." },
      { status: 404 }
    );
  }

  const assembledPath = path.join(session.temp_dir, "assembled_original");

  try {
    const outStream = fs.createWriteStream(assembledPath);
    for (let i = 0; i < session.total_chunks; i++) {
      const chunkPath = path.join(session.temp_dir, `chunk_${i}`);
      if (!fs.existsSync(chunkPath)) {
        outStream.close();
        return NextResponse.json(
          { error: `Missing chunk ${i + 1} of ${session.total_chunks}.` },
          { status: 400 }
        );
      }
      const data = fs.readFileSync(chunkPath);
      outStream.write(data);
    }
    await new Promise<void>((resolve, reject) => {
      outStream.end(() => resolve());
      outStream.on("error", reject);
    });

    const stat = fs.statSync(assembledPath);
    if (stat.size !== session.total_size) {
      return NextResponse.json(
        {
          error: `Byte size mismatch (expected ${session.total_size}, got ${stat.size}). Please retry upload.`,
        },
        { status: 400 }
      );
    }

    const item = await finalizeIngestedOriginalFile({
      familyId: session.family_id,
      tripId: session.trip_id,
      folderId: session.folder_id,
      uploadedBy: user.id,
      originalFilename: session.original_filename,
      providedMimeType: session.mime_type,
      caption: body.caption,
      description: body.description,
      locationName: body.locationName,
      sourceFilePath: assembledPath,
    });

    await db.prepare(`UPDATE upload_sessions SET status = 'completed' WHERE id = ?`).run(
      uploadId
    );
    fs.rmSync(session.temp_dir, { recursive: true, force: true });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("Complete upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to finalize upload.",
      },
      { status: 500 }
    );
  }
}

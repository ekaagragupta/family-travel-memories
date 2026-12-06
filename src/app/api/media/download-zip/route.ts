import fs from "fs";
import path from "path";
import { PassThrough } from "stream";
import { ZipArchive } from "archiver";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getOriginalDiskPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function uniqueName(used: Set<string>, desired: string): string {
  if (!used.has(desired)) {
    used.add(desired);
    return desired;
  }
  const parsed = path.posix.parse(desired);
  let i = 2;
  while (true) {
    const candidate = `${parsed.name} (${i})${parsed.ext}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
    i++;
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { mediaIds?: string[]; zipName?: string };
  const mediaIds = Array.isArray(body.mediaIds) ? body.mediaIds : [];
  if (mediaIds.length === 0) {
    return NextResponse.json({ error: "No files selected." }, { status: 400 });
  }

  const db = getDb();
  const placeholders = mediaIds.map(() => "?").join(",");
  const rows = (await db
    .prepare(
      `SELECT id, original_filename, original_storage_path
       FROM media
       WHERE family_id = ? AND deleted_at IS NULL AND id IN (${placeholders})`
    )
    .all(user.family_id, ...mediaIds)) as unknown as Array<{
    id: string;
    original_filename: string;
    original_storage_path: string;
  }>;

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "No downloadable files found." },
      { status: 404 }
    );
  }

  // Zero-compression STORE mode preserves exact original file bytes
  const archive = new ZipArchive({ store: true });
  const passThrough = new PassThrough();
  archive.pipe(passThrough);

  const used = new Set<string>();
  for (const row of rows) {
    const diskPath = getOriginalDiskPath(row.original_storage_path);
    if (!fs.existsSync(diskPath)) continue;
    archive.file(diskPath, { name: uniqueName(used, row.original_filename) });
  }
  void archive.finalize();

  const webStream = new ReadableStream<Uint8Array>({
    start(controller) {
      passThrough.on("data", (chunk: Buffer) => {
        controller.enqueue(new Uint8Array(chunk));
      });
      passThrough.on("end", () => controller.close());
      passThrough.on("error", (err) => controller.error(err));
    },
    cancel() {
      archive.abort();
      passThrough.destroy();
    },
  });

  const zipName = `${(body.zipName || "Family-Selected-Memories").replace(/[^\w.-]+/g, "-")}.zip`;

  return new Response(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(zipName)}`,
      "Cache-Control": "no-store",
    },
  });
}

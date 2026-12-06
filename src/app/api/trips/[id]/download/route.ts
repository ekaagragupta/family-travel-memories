import fs from "fs";
import path from "path";
import { PassThrough } from "stream";
import { ZipArchive } from "archiver";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sanitizeFilename } from "@/lib/media-processor";
import { getTripById } from "@/lib/queries";
import { getOriginalDiskPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function uniqueEntryPath(used: Set<string>, desired: string): string {
  if (!used.has(desired)) {
    used.add(desired);
    return desired;
  }
  const parsed = path.posix.parse(desired);
  let counter = 2;
  while (true) {
    const candidate = path.posix.join(
      parsed.dir,
      `${parsed.name} (${counter})${parsed.ext}`
    );
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
    counter++;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: tripId } = await context.params;
  const trip = await getTripById(tripId, user.family_id);
  if (!trip || trip.deleted_at) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const folderId = searchParams.get("folderId");

  const db = getDb();
  let query = `
    SELECT m.id, m.original_filename, m.original_storage_path, f.name AS folder_name
    FROM media m
    LEFT JOIN folders f ON f.id = m.folder_id
    WHERE m.trip_id = ? AND m.family_id = ? AND m.deleted_at IS NULL
  `;
  const params: string[] = [tripId, user.family_id];
  if (folderId) {
    query += ` AND m.folder_id = ?`;
    params.push(folderId);
  }
  query += ` ORDER BY COALESCE(f.sort_order, 9999) ASC, COALESCE(m.taken_at, m.created_at) ASC`;

  const rows = (await db.prepare(query).all(...params)) as unknown as Array<{
    id: string;
    original_filename: string;
    original_storage_path: string;
    folder_name: string | null;
  }>;

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "No original files in this trip yet." },
      { status: 404 }
    );
  }

  // STORE mode (store: true) writes original bytes directly into the ZIP without recompressing!
  const archive = new ZipArchive({ store: true });
  const passThrough = new PassThrough();
  archive.pipe(passThrough);

  const safeTripFolder = sanitizeFilename(trip.title);
  const usedPaths = new Set<string>();

  for (const row of rows) {
    const diskPath = getOriginalDiskPath(row.original_storage_path);
    if (!fs.existsSync(diskPath)) continue;
    const subFolder = row.folder_name
      ? sanitizeFilename(row.folder_name)
      : "General Memories";
    const entryName = uniqueEntryPath(
      usedPaths,
      path.posix.join(safeTripFolder, subFolder, row.original_filename)
    );
    archive.file(diskPath, { name: entryName });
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

  const zipName = `${safeTripFolder}-Original-Memories.zip`;
  return new Response(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(zipName)}`,
      "Cache-Control": "no-store",
    },
  });
}

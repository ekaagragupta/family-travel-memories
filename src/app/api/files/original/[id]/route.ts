import fs from "fs";
import { NextResponse } from "next/server";
import { getSessionUser, verifySignedFileToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getOriginalDiskPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function nodeStreamToWeb(stream: fs.ReadStream): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: string | Buffer) => {
        const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        controller.enqueue(new Uint8Array(buf));
      });
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") || "";
  const isDownload = searchParams.get("download") === "1";

  let familyId: string | null = null;
  if (token) {
    const verified = verifySignedFileToken(token, id, "original");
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
      `SELECT original_filename, mime_type, file_size, original_storage_path
       FROM media WHERE id = ? AND family_id = ?`
    )
    .get(id, familyId)) as
    | {
        original_filename: string;
        mime_type: string;
        file_size: number;
        original_storage_path: string;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const diskPath = getOriginalDiskPath(row.original_storage_path);
  if (!fs.existsSync(diskPath)) {
    return NextResponse.json({ error: "File missing from storage" }, { status: 404 });
  }

  const stat = fs.statSync(diskPath);
  const totalSize = stat.size;
  const headers: Record<string, string> = {
    "Content-Type": row.mime_type || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };

  if (isDownload) {
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(
      row.original_filename
    )}`;
    headers["Content-Length"] = String(totalSize);
    const stream = fs.createReadStream(diskPath);
    return new Response(nodeStreamToWeb(stream), { status: 200, headers });
  }

  // Support HTTP Byte-Range requests for smooth full-resolution video playback
  const range = request.headers.get("range");
  if (range) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2]
        ? Math.min(parseInt(match[2], 10), totalSize - 1)
        : totalSize - 1;
      if (start < totalSize && end >= start) {
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(diskPath, { start, end });
        return new Response(nodeStreamToWeb(stream), {
          status: 206,
          headers: {
            ...headers,
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Content-Length": String(chunkSize),
          },
        });
      }
    }
  }

  headers["Content-Length"] = String(totalSize);
  const stream = fs.createReadStream(diskPath);
  return new Response(nodeStreamToWeb(stream), { status: 200, headers });
}

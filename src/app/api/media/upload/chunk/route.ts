import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const uploadId = searchParams.get("uploadId") || "";
  const chunkIndex = Number(searchParams.get("chunkIndex") ?? -1);

  const db = getDb();
  const session = (await db
    .prepare(
      `SELECT * FROM upload_sessions WHERE id = ? AND family_id = ? AND user_id = ? AND status = 'active'`
    )
    .get(uploadId, user.family_id, user.id)) as
    | {
        id: string;
        total_chunks: number;
        received_chunks_json: string;
        temp_dir: string;
      }
    | undefined;

  if (!session) {
    return NextResponse.json(
      { error: "Upload session not found." },
      { status: 404 }
    );
  }
  if (
    Number.isNaN(chunkIndex) ||
    chunkIndex < 0 ||
    chunkIndex >= session.total_chunks
  ) {
    return NextResponse.json({ error: "Invalid chunk index." }, { status: 400 });
  }

  const chunkBuf = Buffer.from(await request.arrayBuffer());
  const chunkPath = path.join(session.temp_dir, `chunk_${chunkIndex}`);
  fs.writeFileSync(chunkPath, chunkBuf);

  const received = new Set<number>(
    JSON.parse(session.received_chunks_json) as number[]
  );
  received.add(chunkIndex);

  await db.prepare(
    `UPDATE upload_sessions SET received_chunks_json = ? WHERE id = ?`
  ).run(JSON.stringify(Array.from(received).sort((a, b) => a - b)), uploadId);

  return NextResponse.json({
    ok: true,
    chunkIndex,
    receivedCount: received.size,
  });
}

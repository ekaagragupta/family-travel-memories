import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ReactionEmoji } from "@/lib/types";

const ALLOWED: ReactionEmoji[] = ["❤️", "😂", "🥹", "😍"];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: mediaId } = await context.params;
  const body = (await request.json()) as { emoji?: ReactionEmoji };
  if (!body.emoji || !ALLOWED.includes(body.emoji)) {
    return NextResponse.json({ error: "Invalid reaction emoji." }, { status: 400 });
  }

  const db = getDb();
  const media = await db
    .prepare(`SELECT id FROM media WHERE id = ? AND family_id = ?`)
    .get(mediaId, user.family_id);
  if (!media) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  const existing = (await db
    .prepare(
      `SELECT id FROM reactions WHERE media_id = ? AND user_id = ? AND emoji = ?`
    )
    .get(mediaId, user.id, body.emoji)) as { id: string } | undefined;

  if (existing) {
    await db.prepare(`DELETE FROM reactions WHERE id = ?`).run(existing.id);
    return NextResponse.json({ toggled: false });
  }

  await db.prepare(
    `INSERT INTO reactions (id, media_id, family_id, user_id, emoji, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    mediaId,
    user.family_id,
    user.id,
    body.emoji,
    new Date().toISOString()
  );

  return NextResponse.json({ toggled: true });
}

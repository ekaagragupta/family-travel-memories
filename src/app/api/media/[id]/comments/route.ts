import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: mediaId } = await context.params;
  const body = (await request.json()) as { content?: string };
  const content = (body.content || "").trim();
  if (!content) {
    return NextResponse.json(
      { error: "Comment cannot be empty." },
      { status: 400 }
    );
  }

  const db = getDb();
  const media = await db
    .prepare(`SELECT id FROM media WHERE id = ? AND family_id = ?`)
    .get(mediaId, user.family_id);
  if (!media) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  const commentId = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO comments (id, media_id, family_id, user_id, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(commentId, mediaId, user.family_id, user.id, content, now);

  return NextResponse.json(
    {
      comment: {
        id: commentId,
        media_id: mediaId,
        user_id: user.id,
        user_name: user.display_name,
        user_avatar: user.avatar_url,
        content,
        created_at: now,
      },
    },
    { status: 201 }
  );
}

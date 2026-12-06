import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const comment = (await db
    .prepare(`SELECT id, user_id, family_id FROM comments WHERE id = ?`)
    .get(id)) as
    | { id: string; user_id: string; family_id: string }
    | undefined;

  if (!comment || comment.family_id !== user.family_id) {
    return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }
  if (user.role !== "admin" && comment.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await db.prepare(`DELETE FROM comments WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}

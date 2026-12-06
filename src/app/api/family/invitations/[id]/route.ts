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
  const inv = (await db
    .prepare(`SELECT id, invited_by, family_id FROM invitations WHERE id = ?`)
    .get(id)) as
    | { id: string; invited_by: string | null; family_id: string }
    | undefined;

  if (!inv || inv.family_id !== user.family_id) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (user.role !== "admin" && inv.invited_by !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.prepare(`DELETE FROM invitations WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}

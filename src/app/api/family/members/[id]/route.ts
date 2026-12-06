import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { UserRole } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Only family admins can update member roles." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  if (id === user.id) {
    return NextResponse.json(
      { error: "You cannot change your own admin role here." },
      { status: 400 }
    );
  }

  const body = (await request.json()) as { role?: UserRole };
  if (body.role !== "admin" && body.role !== "member") {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  const db = getDb();
  const target = (await db
    .prepare(`SELECT id, family_id FROM users WHERE id = ?`)
    .get(id)) as { id: string; family_id: string } | undefined;
  if (!target || target.family_id !== user.family_id) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  await db.prepare(`UPDATE users SET role = ? WHERE id = ?`).run(body.role, id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Only family admins can remove members." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  if (id === user.id) {
    return NextResponse.json(
      { error: "You cannot remove yourself." },
      { status: 400 }
    );
  }

  const db = getDb();
  const target = (await db
    .prepare(`SELECT id, family_id FROM users WHERE id = ?`)
    .get(id)) as { id: string; family_id: string } | undefined;
  if (!target || target.family_id !== user.family_id) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  await db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}

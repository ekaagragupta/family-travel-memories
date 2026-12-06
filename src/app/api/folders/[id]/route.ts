import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const folder = (await db
    .prepare(`SELECT * FROM folders WHERE id = ? AND family_id = ?`)
    .get(id, user.family_id)) as
    | { id: string; name: string; description: string; sort_order: number }
    | undefined;

  if (!folder) {
    return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
    sort_order?: number;
  };

  const name = body.name !== undefined ? body.name.trim() : folder.name;
  if (!name) {
    return NextResponse.json(
      { error: "Folder name cannot be empty." },
      { status: 400 }
    );
  }

  await db.prepare(
    `UPDATE folders SET name = ?, description = ?, sort_order = ? WHERE id = ? AND family_id = ?`
  ).run(
    name,
    body.description !== undefined ? body.description : folder.description,
    body.sort_order !== undefined ? body.sort_order : folder.sort_order,
    id,
    user.family_id
  );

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
  const { id } = await context.params;
  const db = getDb();
  const folder = await db
    .prepare(`SELECT id FROM folders WHERE id = ? AND family_id = ?`)
    .get(id, user.family_id);
  if (!folder) {
    return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  }

  // Move any media inside this folder back to Unfiled (never delete photos/videos!)
  await db.prepare(`UPDATE media SET folder_id = NULL WHERE folder_id = ?`).run(id);
  await db.prepare(`DELETE FROM folders WHERE id = ? AND family_id = ?`).run(
    id,
    user.family_id
  );
  return NextResponse.json({ ok: true });
}

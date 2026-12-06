import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getTripById } from "@/lib/queries";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: tripId } = await context.params;
  const trip = await getTripById(tripId, user.family_id);
  if (!trip) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
  };
  const name = (body.name || "").trim();
  if (!name) {
    return NextResponse.json(
      { error: "Folder name is required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const maxOrderRow = (await db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM folders WHERE trip_id = ?`
    )
    .get(tripId)) as { max_order: number };

  const folderId = crypto.randomUUID();
  const now = new Date().toISOString();
  const sortOrder = (maxOrderRow?.max_order ?? -1) + 1;

  await db.prepare(
    `INSERT INTO folders (id, trip_id, family_id, created_by, name, description, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    folderId,
    tripId,
    user.family_id,
    user.id,
    name,
    (body.description || "").trim(),
    sortOrder,
    now
  );

  const folder = await db
    .prepare(`SELECT *, 0 AS media_count FROM folders WHERE id = ?`)
    .get(folderId);

  return NextResponse.json({ folder }, { status: 201 });
}

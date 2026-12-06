import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { enrichMediaRows } from "@/lib/queries";
import { removeStoredMediaFiles } from "@/lib/storage";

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

  const existing = (await db
    .prepare(`SELECT * FROM media WHERE id = ? AND family_id = ?`)
    .get(id, user.family_id)) as
    | {
        id: string;
        uploaded_by: string;
        deleted_by: string | null;
        folder_id: string | null;
        caption: string;
        description: string;
        location_name: string;
        taken_at: string | null;
        is_favourite: number;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  const body = (await request.json()) as {
    caption?: string;
    description?: string;
    location_name?: string;
    taken_at?: string | null;
    folder_id?: string | null;
    is_favourite?: boolean;
    restore?: boolean;
  };

  if (body.restore) {
    if (
      user.role !== "admin" &&
      existing.uploaded_by !== user.id &&
      existing.deleted_by !== user.id
    ) {
      return NextResponse.json(
        { error: "You do not have permission to restore this file." },
        { status: 403 }
      );
    }
    await db.prepare(
      `UPDATE media SET deleted_at = NULL, deleted_by = NULL WHERE id = ? AND family_id = ?`
    ).run(id, user.family_id);
  } else {
    await db.prepare(
      `UPDATE media SET
        caption = ?,
        description = ?,
        location_name = ?,
        taken_at = ?,
        folder_id = ?,
        is_favourite = ?
       WHERE id = ? AND family_id = ?`
    ).run(
      body.caption !== undefined ? body.caption : existing.caption,
      body.description !== undefined ? body.description : existing.description,
      body.location_name !== undefined
        ? body.location_name
        : existing.location_name,
      body.taken_at !== undefined ? body.taken_at : existing.taken_at,
      body.folder_id !== undefined ? body.folder_id : existing.folder_id,
      body.is_favourite !== undefined
        ? body.is_favourite
          ? 1
          : 0
        : existing.is_favourite,
      id,
      user.family_id
    );
  }

  const updated = await db
    .prepare(
      `SELECT m.*,
        t.title AS trip_title,
        t.destination AS trip_destination,
        f.name AS folder_name,
        u.display_name AS uploader_name,
        u.avatar_url AS uploader_avatar
       FROM media m
       JOIN trips t ON t.id = m.trip_id
       LEFT JOIN folders f ON f.id = m.folder_id
       JOIN users u ON u.id = m.uploaded_by
       WHERE m.id = ?`
    )
    .get(id);

  return NextResponse.json({
    item: (await enrichMediaRows([updated as never], user.id))[0],
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();

  const existing = (await db
    .prepare(`SELECT * FROM media WHERE id = ? AND family_id = ?`)
    .get(id, user.family_id)) as
    | {
        id: string;
        uploaded_by: string;
        original_storage_path: string;
        preview_storage_path: string | null;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  // Permission rule: Members can delete their own uploaded files; Admins can delete any file.
  if (user.role !== "admin" && existing.uploaded_by !== user.id) {
    return NextResponse.json(
      {
        error:
          "You can only delete photos and videos that you uploaded, unless you are a family admin.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const permanent = searchParams.get("permanent") === "true";

  if (!permanent) {
    await db.prepare(
      `UPDATE media SET deleted_at = ?, deleted_by = ? WHERE id = ? AND family_id = ?`
    ).run(new Date().toISOString(), user.id, id, user.family_id);
    return NextResponse.json({ ok: true, softDeleted: true });
  }

  await removeStoredMediaFiles(
    existing.original_storage_path,
    existing.preview_storage_path
  );
  await db.prepare(`DELETE FROM media WHERE id = ? AND family_id = ?`).run(
    id,
    user.family_id
  );
  // Clear cover reference if it pointed to this deleted file
  await db.prepare(`UPDATE trips SET cover_media_id = NULL WHERE cover_media_id = ?`).run(
    id
  );
  return NextResponse.json({ ok: true, permanent: true });
}

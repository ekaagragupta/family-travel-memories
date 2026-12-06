import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { removeStoredMediaFiles } from "@/lib/storage";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    action: "move" | "delete" | "restore" | "permanentDelete" | "favourite";
    mediaIds: string[];
    folderId?: string | null;
    isFavourite?: boolean;
  };

  const mediaIds = Array.isArray(body.mediaIds) ? body.mediaIds : [];
  if (mediaIds.length === 0) {
    return NextResponse.json({ error: "No memories selected." }, { status: 400 });
  }

  const db = getDb();
  const placeholders = mediaIds.map(() => "?").join(",");
  const rows = (await db
    .prepare(
      `SELECT id, uploaded_by, original_storage_path, preview_storage_path
       FROM media WHERE family_id = ? AND id IN (${placeholders})`
    )
    .all(user.family_id, ...mediaIds)) as unknown as Array<{
    id: string;
    uploaded_by: string;
    original_storage_path: string;
    preview_storage_path: string | null;
  }>;

  if (rows.length === 0) {
    return NextResponse.json({ error: "No matching memories found." }, { status: 404 });
  }

  if (body.action === "move") {
    const stmt = db.prepare(
      `UPDATE media SET folder_id = ? WHERE id = ? AND family_id = ?`
    );
    for (const r of rows) {
      await stmt.run(body.folderId || null, r.id, user.family_id);
    }
    return NextResponse.json({ ok: true, updated: rows.length });
  }

  if (body.action === "favourite") {
    const val = body.isFavourite === false ? 0 : 1;
    const stmt = db.prepare(
      `UPDATE media SET is_favourite = ? WHERE id = ? AND family_id = ?`
    );
    for (const r of rows) {
      await stmt.run(val, r.id, user.family_id);
    }
    return NextResponse.json({ ok: true, updated: rows.length });
  }

  if (body.action === "delete" || body.action === "permanentDelete") {
    const allowed = rows.filter(
      (r) => user.role === "admin" || r.uploaded_by === user.id
    );
    if (allowed.length === 0) {
      return NextResponse.json(
        {
          error:
            "You can only delete files you uploaded unless you are a family admin.",
        },
        { status: 403 }
      );
    }

    if (body.action === "delete") {
      const now = new Date().toISOString();
      const stmt = db.prepare(
        `UPDATE media SET deleted_at = ?, deleted_by = ? WHERE id = ? AND family_id = ?`
      );
      for (const r of allowed) {
        await stmt.run(now, user.id, r.id, user.family_id);
      }
      return NextResponse.json({
        ok: true,
        affected: allowed.length,
        skipped: rows.length - allowed.length,
      });
    }

    for (const r of allowed) {
      await removeStoredMediaFiles(r.original_storage_path, r.preview_storage_path);
      await db.prepare(`DELETE FROM media WHERE id = ? AND family_id = ?`).run(
        r.id,
        user.family_id
      );
    }
    return NextResponse.json({
      ok: true,
      affected: allowed.length,
      skipped: rows.length - allowed.length,
    });
  }

  if (body.action === "restore") {
    const stmt = db.prepare(
      `UPDATE media SET deleted_at = NULL, deleted_by = NULL WHERE id = ? AND family_id = ?`
    );
    for (const r of rows) {
      if (user.role === "admin" || r.uploaded_by === user.id) {
        await stmt.run(r.id, user.family_id);
      }
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown batch action." }, { status: 400 });
}

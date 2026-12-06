import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { STORAGE_PROVIDER, isSupabaseConfigured } from "@/lib/config";
import { getDb } from "@/lib/db";
import { getFamilyById } from "@/lib/queries";
import { getAvatarDiskPath } from "@/lib/storage";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const family = await getFamilyById(user.family_id);
  return NextResponse.json({
    user,
    family,
    storageProvider: STORAGE_PROVIDER,
    supabaseConfigured: isSupabaseConfigured(),
  });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  const db = getDb();

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const avatarFile = form.get("avatar");
    if (avatarFile instanceof File && avatarFile.size > 0) {
      const ext = path.extname(avatarFile.name) || ".jpg";
      const safeName = `${user.id}_${crypto.randomBytes(4).toString("hex")}${ext}`;
      const diskPath = getAvatarDiskPath(safeName);
      const buf = Buffer.from(await avatarFile.arrayBuffer());
      fs.writeFileSync(diskPath, buf);
      const avatarUrl = `/api/files/avatar/${safeName}`;
      await db.prepare(`UPDATE users SET avatar_url = ? WHERE id = ?`).run(
        avatarUrl,
        user.id
      );
      return NextResponse.json({ avatar_url: avatarUrl });
    }
    return NextResponse.json({ error: "No avatar file provided." }, { status: 400 });
  }

  const body = (await request.json()) as {
    display_name?: string;
    bio?: string;
    favorite_destination?: string;
    avatar_url?: string | null;
    current_password?: string;
    new_password?: string;
  };

  if (body.new_password) {
    if (body.new_password.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }
    const row = (await db
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(user.id)) as { password_hash: string } | undefined;
    if (!row || !verifyPassword(body.current_password || "", row.password_hash)) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    await db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(
      hashPassword(body.new_password),
      user.id
    );
  }

  const displayName =
    body.display_name !== undefined ? body.display_name.trim() : user.display_name;
  if (!displayName) {
    return NextResponse.json(
      { error: "Display name cannot be empty." },
      { status: 400 }
    );
  }

  await db.prepare(
    `UPDATE users SET display_name = ?, bio = ?, favorite_destination = ?, avatar_url = ? WHERE id = ?`
  ).run(
    displayName,
    body.bio !== undefined ? body.bio : user.bio,
    body.favorite_destination !== undefined
      ? body.favorite_destination
      : user.favorite_destination,
    body.avatar_url !== undefined ? body.avatar_url : user.avatar_url,
    user.id
  );

  const updated = await db
    .prepare(
      `SELECT id, family_id, email, display_name, avatar_url, role, bio, favorite_destination, created_at FROM users WHERE id = ?`
    )
    .get(user.id);

  return NextResponse.json({ user: updated });
}

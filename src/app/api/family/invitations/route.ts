import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { APP_URL } from "@/lib/config";
import { getDb } from "@/lib/db";
import type { UserRole } from "@/lib/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { email?: string; role?: UserRole };
  const email = (body.email || "").trim().toLowerCase();
  const role: UserRole =
    user.role === "admin" && body.role === "admin" ? "admin" : "member";

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Please enter a valid family member email address." },
      { status: 400 }
    );
  }

  const db = getDb();
  const existingUser = await db
    .prepare(`SELECT id FROM users WHERE email = ? AND family_id = ?`)
    .get(email, user.family_id);
  if (existingUser) {
    return NextResponse.json(
      { error: "This family member is already part of your workspace." },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 14); // 14 days

  await db.prepare(
    `INSERT INTO invitations (id, family_id, email, role, token, invited_by, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    user.family_id,
    email,
    role,
    token,
    user.id,
    expires.toISOString(),
    now.toISOString()
  );

  const origin = request.headers.get("origin") || APP_URL;
  const inviteUrl = `${origin}/invite/${token}`;

  return NextResponse.json({
    invitation: {
      id,
      family_id: user.family_id,
      email,
      role,
      token,
      invited_by: user.id,
      invited_by_name: user.display_name,
      accepted_by: null,
      accepted_at: null,
      expires_at: expires.toISOString(),
      created_at: now.toISOString(),
    },
    inviteUrl,
  });
}

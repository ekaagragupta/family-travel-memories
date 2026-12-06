import crypto from "crypto";
import { NextResponse } from "next/server";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { UserRole } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      familyName?: string;
      inviteToken?: string;
      favoriteDestination?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const displayName = (body.displayName || "").trim();
    const familyName = (body.familyName || "").trim();
    const inviteToken = (body.inviteToken || "").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }
    if (!displayName) {
      return NextResponse.json(
        { error: "Please enter your display name." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = (await db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .get(email)) as { id: string } | undefined;
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);

    let familyId = "";
    let role: UserRole = "member";

    if (inviteToken) {
      const invite = (await db
        .prepare(
          `SELECT * FROM invitations WHERE token = ? AND accepted_at IS NULL`
        )
        .get(inviteToken)) as
        | {
            id: string;
            family_id: string;
            role: UserRole;
            expires_at: string;
          }
        | undefined;

      if (!invite) {
        return NextResponse.json(
          { error: "This family invitation link is invalid or already used." },
          { status: 400 }
        );
      }
      if (new Date(invite.expires_at).getTime() < Date.now()) {
        return NextResponse.json(
          { error: "This family invitation link has expired." },
          { status: 400 }
        );
      }
      familyId = invite.family_id;
      role = invite.role;

      await db.prepare(
        `INSERT INTO users (id, family_id, email, password_hash, display_name, role, favorite_destination, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        familyId,
        email,
        passwordHash,
        displayName,
        role,
        (body.favoriteDestination || "").trim(),
        now
      );

      await db.prepare(
        `UPDATE invitations SET accepted_by = ?, accepted_at = ? WHERE id = ?`
      ).run(userId, now, invite.id);
    } else {
      familyId = crypto.randomUUID();
      role = "admin";
      const resolvedFamilyName =
        familyName || `${displayName.split(" ")[0]}'s Family`;

      await db.prepare(
        `INSERT INTO families (id, name, created_by, created_at) VALUES (?, ?, ?, ?)`
      ).run(familyId, resolvedFamilyName, userId, now);

      await db.prepare(
        `INSERT INTO users (id, family_id, email, password_hash, display_name, role, favorite_destination, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        familyId,
        email,
        passwordHash,
        displayName,
        role,
        (body.favoriteDestination || "").trim(),
        now
      );
    }

    await setSessionCookie(userId, familyId);

    return NextResponse.json({
      user: {
        id: userId,
        family_id: familyId,
        email,
        display_name: displayName,
        role,
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Failed to create account." },
      { status: 500 }
    );
  }
}

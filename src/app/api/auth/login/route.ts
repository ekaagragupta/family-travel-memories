import { NextResponse } from "next/server";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = (await db
      .prepare(
        `SELECT id, family_id, email, password_hash, display_name, role
         FROM users WHERE email = ?`
      )
      .get(email)) as
      | {
          id: string;
          family_id: string;
          email: string;
          password_hash: string | null;
          display_name: string;
          role: string;
        }
      | undefined;

    if (!user?.password_hash || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie(user.id, user.family_id);

    return NextResponse.json({
      user: {
        id: user.id,
        family_id: user.family_id,
        email: user.email,
        display_name: user.display_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in." },
      { status: 500 }
    );
  }
}

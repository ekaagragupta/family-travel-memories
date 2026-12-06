import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = getDb();
  const row = (await db
    .prepare(
      `SELECT i.id, i.email, i.role, i.accepted_at, i.expires_at, f.name AS family_name, u.display_name AS invited_by_name
       FROM invitations i
       JOIN families f ON f.id = i.family_id
       LEFT JOIN users u ON u.id = i.invited_by
       WHERE i.token = ?`
    )
    .get(token)) as
    | {
        id: string;
        email: string;
        role: string;
        accepted_at: string | null;
        expires_at: string;
        family_name: string;
        invited_by_name: string | null;
      }
    | undefined;

  if (!row) {
    return NextResponse.json(
      { error: "Invitation not found." },
      { status: 404 }
    );
  }
  const isExpired = new Date(row.expires_at).getTime() < Date.now();
  return NextResponse.json({
    invitation: {
      ...row,
      isExpired,
      isAccepted: Boolean(row.accepted_at),
    },
  });
}

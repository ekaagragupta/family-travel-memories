import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  getFamilyById,
  listFamilyMembers,
  listInvitations,
} from "@/lib/queries";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [family, members, invitations] = await Promise.all([
    getFamilyById(user.family_id),
    listFamilyMembers(user.family_id),
    listInvitations(user.family_id),
  ]);
  return NextResponse.json({ family, members, invitations });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Only family admins can update family workspace settings." },
      { status: 403 }
    );
  }
  const body = (await request.json()) as { name?: string };
  const name = (body.name || "").trim();
  if (!name) {
    return NextResponse.json(
      { error: "Family name cannot be empty." },
      { status: 400 }
    );
  }
  const db = getDb();
  await db.prepare(`UPDATE families SET name = ? WHERE id = ?`).run(
    name,
    user.family_id
  );
  return NextResponse.json({ family: await getFamilyById(user.family_id) });
}

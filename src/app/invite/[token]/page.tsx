import Link from "next/link";
import { getDb } from "@/lib/db";
import { AuthGate } from "@/components/AuthGate";
import { EmptyStateIllustration } from "@/components/TravelDoodles";

export const dynamic = "force-dynamic";

async function loadInvitation(token: string) {
  const db = getDb();
  const inv = (await db
    .prepare(
      `SELECT i.email, i.accepted_at, i.expires_at, f.name AS family_name
       FROM invitations i
       JOIN families f ON f.id = i.family_id
       WHERE i.token = ?`
    )
    .get(token)) as
    | {
        email: string;
        accepted_at: string | null;
        expires_at: string;
        family_name: string;
      }
    | undefined;
  if (!inv) return null;
  const expired = new Date(inv.expires_at).getTime() < Date.now();
  return { ...inv, expired };
}

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const inv = await loadInvitation(token);

  if (!inv || inv.accepted_at || inv.expired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <EmptyStateIllustration
          title="Invitation Link Unavailable"
          description="This invitation link may have expired or already been accepted. Ask a family member to generate a fresh link!"
          action={
            <Link
              href="/"
              className="px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold"
            >
              Go to Sign In
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <AuthGate
      inviteToken={token}
      inviteFamilyName={inv.family_name}
      inviteEmail={inv.email}
    />
  );
}

import { getSessionUser } from "@/lib/auth";
import {
  getFamilyById,
  listFamilyMembers,
  listInvitations,
} from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { FamilyClient } from "@/components/FamilyClient";

export const dynamic = "force-dynamic";

export default async function FamilyPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const [family, members, invitations] = await Promise.all([
    getFamilyById(user.family_id),
    listFamilyMembers(user.family_id),
    listInvitations(user.family_id),
  ]);

  return (
    <FamilyClient
      user={user}
      family={family}
      initialMembers={members}
      initialInvitations={invitations}
    />
  );
}

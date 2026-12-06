import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listMedia, listTrips } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { RecycleBinClient } from "@/components/RecycleBinClient";

export const dynamic = "force-dynamic";

export default async function RecycleBinPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const family = getFamilyById(user.family_id);
  const deletedTrips = listTrips(user.family_id, { onlyDeleted: true });
  const deletedMedia = listMedia(user.family_id, user.id, {
    onlyDeleted: true,
    limit: 500,
  });

  return (
    <RecycleBinClient
      user={user}
      family={family}
      initialDeletedTrips={deletedTrips}
      initialDeletedMedia={deletedMedia}
    />
  );
}

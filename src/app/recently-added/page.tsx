import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listMedia } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { RecentlyAddedClient } from "@/components/RecentlyAddedClient";

export const dynamic = "force-dynamic";

export default async function RecentlyAddedPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const [family, media] = await Promise.all([
    getFamilyById(user.family_id),
    listMedia(user.family_id, user.id, { limit: 200 }),
  ]);

  return (
    <RecentlyAddedClient
      user={user}
      family={family}
      initialMedia={media}
    />
  );
}

import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listMedia, listTrips } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { FavouritesClient } from "@/components/FavouritesClient";

export const dynamic = "force-dynamic";

export default async function FavouritesPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const family = getFamilyById(user.family_id);
  const favTrips = listTrips(user.family_id).filter((t) => t.is_favourite);
  const favMedia = listMedia(user.family_id, user.id, {
    onlyFavourites: true,
    limit: 500,
  });

  return (
    <FavouritesClient
      user={user}
      family={family}
      initialFavTrips={favTrips}
      initialFavMedia={favMedia}
    />
  );
}

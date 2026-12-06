import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listMedia, listTrips } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { FavouritesClient } from "@/components/FavouritesClient";

export const dynamic = "force-dynamic";

export default async function FavouritesPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const [family, trips, favMedia] = await Promise.all([
    getFamilyById(user.family_id),
    listTrips(user.family_id),
    listMedia(user.family_id, user.id, {
      onlyFavourites: true,
      limit: 500,
    }),
  ]);
  const favTrips = trips.filter((t) => t.is_favourite);

  return (
    <FavouritesClient
      user={user}
      family={family}
      initialFavTrips={favTrips}
      initialFavMedia={favMedia}
    />
  );
}

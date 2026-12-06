import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listTrips } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { MapPageClient } from "@/components/MapPageClient";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const family = getFamilyById(user.family_id);
  const trips = listTrips(user.family_id);

  return <MapPageClient user={user} family={family} initialTrips={trips} />;
}

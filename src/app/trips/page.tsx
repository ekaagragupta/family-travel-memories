import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listTrips } from "@/lib/queries";
import { AllTripsClient } from "@/components/AllTripsClient";
import { AuthGate } from "@/components/AuthGate";

export const dynamic = "force-dynamic";

export default async function TripsPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;
  const family = getFamilyById(user.family_id);
  const trips = listTrips(user.family_id);

  return <AllTripsClient user={user} family={family} initialTrips={trips} />;
}

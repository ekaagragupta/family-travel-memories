import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listTrips } from "@/lib/queries";
import { AllTripsClient } from "@/components/AllTripsClient";
import { AuthGate } from "@/components/AuthGate";

export const dynamic = "force-dynamic";

export default async function TripsPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;
  const [family, trips] = await Promise.all([
    getFamilyById(user.family_id),
    listTrips(user.family_id),
  ]);

  return <AllTripsClient user={user} family={family} initialTrips={trips} />;
}

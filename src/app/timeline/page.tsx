import { getSessionUser } from "@/lib/auth";
import { getFamilyById, listTrips } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { TimelineClient } from "@/components/TimelineClient";

export const dynamic = "force-dynamic";

export default async function TimelinePage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const [family, trips] = await Promise.all([
    getFamilyById(user.family_id),
    listTrips(user.family_id),
  ]);

  return <TimelineClient user={user} family={family} trips={trips} />;
}

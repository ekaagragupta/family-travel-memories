import { getSessionUser } from "@/lib/auth";
import {
  getDashboardStats,
  getFamilyById,
  getMemoryOfTheDay,
  listMedia,
  listTrips,
} from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { HomeDashboardClient } from "@/components/HomeDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    return <AuthGate />;
  }

  const [family, stats, trips, recentMedia, memoryOfTheDay] = await Promise.all([
    getFamilyById(user.family_id),
    getDashboardStats(user.family_id),
    listTrips(user.family_id),
    listMedia(user.family_id, user.id, { limit: 12 }),
    getMemoryOfTheDay(user.family_id, user.id),
  ]);

  const today = new Date();
  const milestones = trips
    .map((t) => {
      const start = new Date(`${t.start_date}T00:00:00`);
      if (Number.isNaN(start.getTime())) return null;
      const yearsDiff = today.getFullYear() - start.getFullYear();
      const nextAnniv = new Date(
        today.getFullYear(),
        start.getMonth(),
        start.getDate()
      );
      if (nextAnniv.getTime() < today.getTime() - 1000 * 60 * 60 * 24 * 7) {
        nextAnniv.setFullYear(today.getFullYear() + 1);
      }
      const daysUntil = Math.round(
        (nextAnniv.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      return {
        trip_id: t.id,
        title: t.title,
        destination: t.destination,
        start_date: t.start_date,
        years_ago: yearsDiff,
        days_until_anniversary: daysUntil,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null)
    .sort(
      (a, b) =>
        Math.abs(a.days_until_anniversary) - Math.abs(b.days_until_anniversary)
    )
    .slice(0, 4);

  return (
    <HomeDashboardClient
      user={user}
      family={family}
      initialStats={stats}
      initialTrips={trips}
      initialRecentMedia={recentMedia}
      initialMemoryOfTheDay={memoryOfTheDay}
      milestones={milestones}
    />
  );
}

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getDashboardStats,
  getMemoryOfTheDay,
  listMedia,
  listTrips,
} from "@/lib/queries";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = getDashboardStats(user.family_id);
  const trips = listTrips(user.family_id);
  const recentMedia = listMedia(user.family_id, user.id, { limit: 12 });
  const memoryOfTheDay = getMemoryOfTheDay(user.family_id, user.id);

  // Compute upcoming/recent trip anniversaries & milestones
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

  return NextResponse.json({
    stats,
    trips,
    recentMedia,
    memoryOfTheDay,
    milestones,
  });
}

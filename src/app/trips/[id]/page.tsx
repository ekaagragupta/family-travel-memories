import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import {
  getFamilyById,
  getTripById,
  listFoldersForTrip,
  listMedia,
} from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { EmptyStateIllustration } from "@/components/TravelDoodles";
import { TripAlbumClient } from "@/components/TripAlbumClient";

export const dynamic = "force-dynamic";

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const { id } = await params;
  const [family, trip] = await Promise.all([
    getFamilyById(user.family_id),
    getTripById(id, user.family_id),
  ]);

  if (!trip || trip.deleted_at) {
    return (
      <AppShell user={user} family={family}>
        <div className="max-w-4xl mx-auto px-4 py-16">
          <EmptyStateIllustration
            title="Trip album not found"
            description="This trip may have been moved to the Recycle Bin or doesn't belong to your family workspace."
            action={
              <Link
                href="/trips"
                className="px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold"
              >
                Back to All Trips
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const [folders, media] = await Promise.all([
    listFoldersForTrip(id, user.family_id),
    listMedia(user.family_id, user.id, { tripId: id, limit: 1000 }),
  ]);

  return (
    <TripAlbumClient
      user={user}
      family={family}
      initialTrip={trip}
      initialFolders={folders}
      initialMedia={media}
    />
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Heart } from "lucide-react";
import type { Family, MediaItem, Trip, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { MediaGridCard } from "./MediaGridCard";
import { MediaViewerModal } from "./MediaViewerModal";
import { useToast } from "./ToastContext";
import { EmptyStateIllustration } from "./TravelDoodles";
import { TripCard } from "./TripCard";

export function FavouritesClient({
  user,
  family,
  initialFavTrips,
  initialFavMedia,
}: {
  user: UserProfile;
  family: Family | null;
  initialFavTrips: Trip[];
  initialFavMedia: MediaItem[];
}) {
  const { showToast } = useToast();
  const [favTrips, setFavTrips] = useState<Trip[]>(initialFavTrips);
  const [favMedia, setFavMedia] = useState<MediaItem[]>(initialFavMedia);
  const [activeViewerId, setActiveViewerId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const handleDownloadAllFavs = async () => {
    if (favMedia.length === 0) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/media/download-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaIds: favMedia.map((m) => m.id),
          zipName: "Family-Favourite-Memories",
        }),
      });
      if (!res.ok) {
        showToast("Could not create ZIP.", "error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Family-Favourite-Memories.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Downloading all favourite originals!");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B85466]">
              <Heart className="w-3.5 h-3.5 fill-[#D95B72] text-[#D95B72]" />
              Cherished Collection
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
              Favourite Memories
            </h1>
            <p className="text-sm text-[#6E5E55] mt-1">
              All the trips, photos, and videos your family loves most.
            </p>
          </div>
          {favMedia.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAllFavs}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#476E53] hover:bg-[#3A5C45] text-white text-sm font-semibold shadow-sm cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-4 h-4" />
              {downloading
                ? "Preparing ZIP..."
                : `Download Favourites ZIP (${favMedia.length})`}
            </button>
          )}
        </div>

        {favTrips.length === 0 && favMedia.length === 0 ? (
          <EmptyStateIllustration
            title="No favourites marked yet"
            description="Tap the little heart icon on any trip, photo, or video to gather your family's very best memories here."
            action={
              <Link
                href="/trips"
                className="px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold"
              >
                Explore Trips
              </Link>
            }
          />
        ) : (
          <>
            {favTrips.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2D2420]">
                  Favourite Trips ({favTrips.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {favTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      onToggleFavourite={async (t) => {
                        await fetch(`/api/trips/${t.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ is_favourite: false }),
                        });
                        setFavTrips((prev) =>
                          prev.filter((x) => x.id !== t.id)
                        );
                      }}
                    />
                  ))}
                </div>
              </section>
            )}

            {favMedia.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2D2420]">
                  Favourite Photos &amp; Videos ({favMedia.length})
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {favMedia.map((item) => (
                    <MediaGridCard
                      key={item.id}
                      item={item}
                      showTripBadge
                      onOpen={(m) => setActiveViewerId(m.id)}
                      onToggleFavourite={async (m) => {
                        await fetch(`/api/media/${m.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ is_favourite: false }),
                        });
                        setFavMedia((prev) =>
                          prev.filter((x) => x.id !== m.id)
                        );
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <MediaViewerModal
        items={favMedia}
        activeId={activeViewerId}
        currentUser={user}
        onClose={() => setActiveViewerId(null)}
        onChangeActive={(id) => setActiveViewerId(id)}
        onItemUpdated={(updated) => {
          if (!updated.is_favourite) {
            setFavMedia((prev) => prev.filter((m) => m.id !== updated.id));
            setActiveViewerId(null);
          } else {
            setFavMedia((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }
        }}
        onItemDeleted={(deletedId) => {
          setFavMedia((prev) => prev.filter((m) => m.id !== deletedId));
          setActiveViewerId(null);
        }}
      />
    </AppShell>
  );
}

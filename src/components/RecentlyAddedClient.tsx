"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import type { Family, MediaItem, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { MediaGridCard } from "./MediaGridCard";
import { MediaViewerModal } from "./MediaViewerModal";
import { EmptyStateIllustration } from "./TravelDoodles";

export function RecentlyAddedClient({
  user,
  family,
  initialMedia,
}: {
  user: UserProfile;
  family: Family | null;
  initialMedia: MediaItem[];
}) {
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "video">("all");
  const [activeViewerId, setActiveViewerId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .filter((m) => {
        if (typeFilter !== "all" && m.media_type !== typeFilter) return false;
        if (!q) return true;
        return (
          m.caption.toLowerCase().includes(q) ||
          m.location_name.toLowerCase().includes(q) ||
          m.original_filename.toLowerCase().includes(q) ||
          (m.trip_title || "").toLowerCase().includes(q) ||
          (m.uploader_name || "").toLowerCase().includes(q)
        );
      });
  }, [media, search, typeFilter]);

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-7">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#476E53]">
            <Sparkles className="w-3.5 h-3.5" />
            Latest Family Uploads
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
            Recently Added Memories
          </h1>
          <p className="text-sm text-[#6E5E55] mt-1">
            Every new photo and video uploaded by your family across all trips.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#EADFD3] p-3.5 flex flex-col sm:flex-row gap-3 scrapbook-shadow">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by caption, trip, location, or family member..."
              className="w-full rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#9EC1A8]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | "image" | "video")
            }
            className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3 py-2 text-xs font-semibold text-[#5C4D45]"
          >
            <option value="all">Photos &amp; Videos</option>
            <option value="image">Photos Only</option>
            <option value="video">Videos Only</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyStateIllustration
            title="No recent memories yet"
            description="Open any trip album to drag and drop your photos and videos in original quality."
            action={
              <Link
                href="/trips"
                className="px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold"
              >
                Open Trips
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <MediaGridCard
                key={item.id}
                item={item}
                showTripBadge
                onOpen={(m) => setActiveViewerId(m.id)}
                onToggleFavourite={async (m) => {
                  const res = await fetch(`/api/media/${m.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ is_favourite: !m.is_favourite }),
                  });
                  const data = (await res.json()) as { item?: MediaItem };
                  if (res.ok && data.item) {
                    setMedia((prev) =>
                      prev.map((x) => (x.id === m.id ? data.item! : x))
                    );
                  }
                }}
              />
            ))}
          </div>
        )}
      </div>

      <MediaViewerModal
        items={filtered}
        activeId={activeViewerId}
        currentUser={user}
        onClose={() => setActiveViewerId(null)}
        onChangeActive={(id) => setActiveViewerId(id)}
        onItemUpdated={(updated) => {
          setMedia((prev) =>
            prev.map((m) => (m.id === updated.id ? updated : m))
          );
        }}
        onItemDeleted={(deletedId) => {
          setMedia((prev) => prev.filter((m) => m.id !== deletedId));
          setActiveViewerId(null);
        }}
      />
    </AppShell>
  );
}

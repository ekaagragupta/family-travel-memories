"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarHeart,
  Camera,
  Clock,
  Compass,
  FolderHeart,
  Heart,
  MapPin,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  formatBytes,
  formatDateRange,
  formatRelativeTimeAgo,
} from "@/lib/format";
import type {
  DashboardStats,
  Family,
  MediaItem,
  Trip,
  UserProfile,
} from "@/lib/types";
import { AppShell } from "./AppShell";
import { CreateTripModal } from "./CreateTripModal";
import { MediaGridCard } from "./MediaGridCard";
import { MediaViewerModal } from "./MediaViewerModal";
import {
  EmptyStateIllustration,
  PaperPlaneDoodle,
  PassportStampBadge,
  WashiTapeStrip,
} from "./TravelDoodles";
import { TripCard } from "./TripCard";

interface MilestoneItem {
  trip_id: string;
  title: string;
  destination: string;
  start_date: string;
  years_ago: number;
  days_until_anniversary: number;
}

interface HomeDashboardClientProps {
  user: UserProfile;
  family: Family | null;
  initialStats: DashboardStats;
  initialTrips: Trip[];
  initialRecentMedia: MediaItem[];
  initialMemoryOfTheDay: MediaItem | null;
  milestones: MilestoneItem[];
}

export function HomeDashboardClient({
  user,
  family,
  initialStats,
  initialTrips,
  initialRecentMedia,
  initialMemoryOfTheDay,
  milestones,
}: HomeDashboardClientProps) {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [recentMedia, setRecentMedia] =
    useState<MediaItem[]>(initialRecentMedia);
  const [memoryOfTheDay, setMemoryOfTheDay] = useState<MediaItem | null>(
    initialMemoryOfTheDay
  );
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [viewerSource, setViewerSource] = useState<"recent" | "motd">("recent");
  const [createOpen, setCreateOpen] = useState(false);

  const favouriteTrips = trips.filter((t) => t.is_favourite);
  const featuredTrips =
    favouriteTrips.length > 0 ? favouriteTrips.slice(0, 6) : trips.slice(0, 6);

  const handleToggleTripFavourite = async (trip: Trip) => {
    const next = !trip.is_favourite;
    setTrips((prev) =>
      prev.map((t) => (t.id === trip.id ? { ...t, is_favourite: next } : t))
    );
    await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favourite: next }),
    });
  };

  const handleToggleMediaFavourite = async (item: MediaItem) => {
    const res = await fetch(`/api/media/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favourite: !item.is_favourite }),
    });
    const data = (await res.json()) as { item?: MediaItem };
    if (res.ok && data.item) {
      setRecentMedia((prev) =>
        prev.map((m) => (m.id === item.id ? data.item! : m))
      );
      if (memoryOfTheDay?.id === item.id) setMemoryOfTheDay(data.item);
    }
  };

  const viewerItems =
    viewerSource === "motd" && memoryOfTheDay ? [memoryOfTheDay] : recentMedia;

  return (
    <AppShell
      user={user}
      family={family}
      onTripCreated={(id) => router.push(`/trips/${id}`)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-12">
        {/* Hero Section */}
        <section className="relative rounded-[32px] border border-[#EADFD3] bg-gradient-to-br from-[#FDF2F4] via-[#FAF5EE] to-[#EFF6FC] p-6 sm:p-10 lg:p-12 overflow-hidden scrapbook-shadow">
          {/* Decorative soft travel elements */}
          <div className="pointer-events-none absolute -top-12 -right-12 w-64 h-64 rounded-full bg-[#F8E1E5]/55 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 w-72 h-72 rounded-full bg-[#DCEADF]/50 blur-2xl" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <PassportStampBadge
                  text={family?.name || "OUR FAMILY"}
                  subtext="TRAVEL DIARY"
                />
                <PaperPlaneDoodle className="w-24 h-12" />
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#2D2420] leading-[1.15]">
                Our Little World of Memories{" "}
                <span className="text-[#D95B72]">❤️</span>
              </h1>
              <p className="font-hand text-2xl sm:text-3xl text-[#7A5B40]">
                Every journey has a story. Let&apos;s keep ours forever.
              </p>
              <p className="text-sm sm:text-base text-[#5C4D45] max-w-xl leading-relaxed">
                Welcome back, <strong>{user.display_name}</strong>! Every photo
                and video shared here is preserved in its exact original quality
                so our family can relive and download every trip years from now.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#D97A88] hover:bg-[#C76876] text-white font-semibold text-sm shadow-md hover:shadow-lg transition cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  Create New Trip
                </button>
                <Link
                  href="/trips"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/90 hover:bg-white border border-[#E6D9CC] text-[#2D2420] font-semibold text-sm shadow-xs transition"
                >
                  <FolderHeart className="w-4 h-4 text-[#B85466]" />
                  Browse All Trips
                </Link>
                <Link
                  href="/map"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/80 hover:bg-white border border-[#E6D9CC] text-[#5C4D45] font-semibold text-sm transition"
                >
                  <MapPin className="w-4 h-4 text-[#46749B]" />
                  Travel Map
                </Link>
              </div>
            </div>

            {/* Right: Memory of the Day Polaroid */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              {memoryOfTheDay ? (
                <motion.div
                  whileHover={{ rotate: 0, scale: 1.02 }}
                  className="relative w-full max-w-sm rounded-[24px] bg-white border border-[#EADFD3] p-3.5 polaroid-shadow rotate-[1.5deg] transition cursor-pointer"
                  onClick={() => {
                    setViewerSource("motd");
                    setActiveMediaId(memoryOfTheDay.id);
                  }}
                >
                  <WashiTapeStrip
                    color="sage"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2"
                  />
                  <div className="flex items-center justify-between px-1 pb-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#476E53]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Memory of the Day
                    </span>
                    <span className="font-hand text-base text-[#B85466]">
                      Remember this day?
                    </span>
                  </div>
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#FAF5EE]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={memoryOfTheDay.preview_url}
                      alt={
                        memoryOfTheDay.caption ||
                        memoryOfTheDay.original_filename
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="pt-3 px-1 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-[#2D2420] truncate">
                        {memoryOfTheDay.trip_title}
                      </p>
                      <p className="text-xs text-[#8C7B72] truncate">
                        {memoryOfTheDay.caption ||
                          memoryOfTheDay.trip_destination}{" "}
                        ·{" "}
                        {formatRelativeTimeAgo(
                          memoryOfTheDay.taken_at || memoryOfTheDay.created_at
                        )}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#B85466] shrink-0">
                      View ❤️
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div className="w-full max-w-sm rounded-[24px] bg-white/85 border border-dashed border-[#DFD2C5] p-6 text-center space-y-2">
                  <Compass className="w-10 h-10 text-[#B85466] mx-auto opacity-80" />
                  <p className="font-hand text-2xl text-[#7A5B40]">
                    Your Memory of the Day
                  </p>
                  <p className="text-xs text-[#8C7B72]">
                    Once your family uploads photos, we&apos;ll surface a
                    nostalgic memory right here every day!
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Stats Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#FDF2F4] border border-[#F1C9D0] p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center text-[#B85466] shrink-0 shadow-xs">
              <FolderHeart className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                {initialStats.total_trips}
              </p>
              <p className="text-xs font-medium text-[#7A4B55]">
                Family Trips
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F2F7F3] border border-[#C3DAC8] p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center text-[#476E53] shrink-0 shadow-xs">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                {initialStats.total_media}
              </p>
              <p className="text-xs font-medium text-[#375942]">
                Photos &amp; Videos ({initialStats.total_photos}p ·{" "}
                {initialStats.total_videos}v)
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F1F7FC] border border-[#BDD9EE] p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center text-[#46749B] shrink-0 shadow-xs">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                {initialStats.total_destinations}
              </p>
              <p className="text-xs font-medium text-[#355D80]">
                Destinations Explored
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F6F3FB] border border-[#D3C6EB] p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center text-[#6B5494] shrink-0 shadow-xs">
              <Heart className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                {formatBytes(initialStats.total_storage_bytes)}
              </p>
              <p className="text-xs font-medium text-[#533D7A]">
                Originals Preserved
              </p>
            </div>
          </div>
        </section>

        {/* Featured / Favourite Trips */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#B85466]">
                Trip Albums
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                {favouriteTrips.length > 0
                  ? "Featured & Favourite Trips"
                  : "Our Family Trip Albums"}
              </h2>
            </div>
            <Link
              href="/trips"
              className="text-sm font-semibold text-[#B85466] hover:underline"
            >
              View all trips ({trips.length}) →
            </Link>
          </div>

          {featuredTrips.length === 0 ? (
            <EmptyStateIllustration
              title="Your family travel diary awaits!"
              description="Create your first trip album — like 'Goa Trip – December 2026' or 'Manali Vacation' — and invite family members to upload original photos and videos."
              action={
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#D97A88] hover:bg-[#C76876] text-white text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create First Trip Album
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredTrips.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  onToggleFavourite={handleToggleTripFavourite}
                />
              ))}
            </div>
          )}
        </section>

        {/* Recently Added Memories */}
        {recentMedia.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#476E53]">
                  Freshly Saved
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2420]">
                  Recently Added Memories
                </h2>
              </div>
              <Link
                href="/recently-added"
                className="text-sm font-semibold text-[#476E53] hover:underline"
              >
                See all recent uploads →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {recentMedia.slice(0, 8).map((item) => (
                <MediaGridCard
                  key={item.id}
                  item={item}
                  showTripBadge
                  onOpen={(m) => {
                    setViewerSource("recent");
                    setActiveMediaId(m.id);
                  }}
                  onToggleFavourite={handleToggleMediaFavourite}
                />
              ))}
            </div>
          </section>
        )}

        {/* Family Travel Timeline Preview & Important Dates */}
        {trips.length > 0 && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Timeline Preview */}
            <div className="lg:col-span-7 rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#46749B]">
                    Through the Years
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-[#2D2420]">
                    Travel History Timeline
                  </h2>
                </div>
                <Link
                  href="/timeline"
                  className="text-xs font-semibold text-[#46749B] hover:underline inline-flex items-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" /> Full Timeline →
                </Link>
              </div>

              <div className="relative pl-6 border-l-2 border-dashed border-[#DFD2C5] space-y-5">
                {trips.slice(0, 5).map((t) => (
                  <Link
                    key={t.id}
                    href={`/trips/${t.id}`}
                    className="block relative group"
                  >
                    <span className="absolute -left-[31px] top-2 w-3.5 h-3.5 rounded-full bg-[#D97A88] border-2 border-white shadow-xs group-hover:scale-125 transition" />
                    <div className="flex items-center gap-3.5 rounded-2xl bg-[#FAF5EE]/70 hover:bg-[#FDF2F4]/60 border border-[#EDE2D6] p-3 transition">
                      {t.cover_preview_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={t.cover_preview_url}
                          alt={t.title}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#F8E1E5] flex items-center justify-center text-[#B85466] shrink-0">
                          <MapPin className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#B85466]">
                          {formatDateRange(t.start_date, t.end_date)}
                        </p>
                        <p className="font-display text-base font-semibold text-[#2D2420] truncate">
                          {t.title}
                        </p>
                        <p className="text-xs text-[#8C7B72] truncate">
                          {t.destination} · {t.media_count ?? 0} memories
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Important Dates & Anniversaries */}
            <div className="lg:col-span-5 rounded-[28px] bg-[#FAF5EE] border border-[#EADFD3] p-6 scrapbook-shadow space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#6B5494]">
                  Milestones &amp; Anniversaries
                </span>
                <h2 className="font-display text-2xl font-semibold text-[#2D2420] flex items-center gap-2">
                  <CalendarHeart className="w-5 h-5 text-[#B85466]" />
                  Important Travel Dates
                </h2>
              </div>

              <div className="space-y-3">
                {milestones.map((m) => (
                  <Link
                    key={m.trip_id}
                    href={`/trips/${m.trip_id}`}
                    className="block rounded-2xl bg-white border border-[#EDE2D6] p-3.5 hover:border-[#D9C7B6] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-[#2D2420] truncate">
                        {m.title}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E7DFF5] text-[#533D7A] text-[11px] font-semibold shrink-0">
                        {m.days_until_anniversary === 0
                          ? "Today! 🎉"
                          : m.days_until_anniversary > 0
                            ? `In ${m.days_until_anniversary}d`
                            : `${Math.abs(m.days_until_anniversary)}d ago`}
                      </span>
                    </div>
                    <p className="text-xs text-[#8C7B72] mt-1">
                      {m.destination} · {m.start_date}
                      {m.years_ago > 0
                        ? ` (${m.years_ago} year${m.years_ago > 1 ? "s" : ""} ago)`
                        : ""}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <CreateTripModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={(id) => {
          setCreateOpen(false);
          router.push(`/trips/${id}`);
        }}
      />

      <MediaViewerModal
        items={viewerItems}
        activeId={activeMediaId}
        currentUser={user}
        onClose={() => setActiveMediaId(null)}
        onChangeActive={(id) => setActiveMediaId(id)}
        onItemUpdated={(updated) => {
          setRecentMedia((prev) =>
            prev.map((m) => (m.id === updated.id ? updated : m))
          );
          if (memoryOfTheDay?.id === updated.id) setMemoryOfTheDay(updated);
        }}
        onItemDeleted={(deletedId) => {
          setRecentMedia((prev) => prev.filter((m) => m.id !== deletedId));
          if (memoryOfTheDay?.id === deletedId) setMemoryOfTheDay(null);
          setActiveMediaId(null);
        }}
      />
    </AppShell>
  );
}

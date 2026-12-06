"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FolderHeart, Heart, Plus, Search } from "lucide-react";
import type { Family, Trip, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { CreateTripModal } from "./CreateTripModal";
import { EmptyStateIllustration } from "./TravelDoodles";
import { TripCard } from "./TripCard";

export function AllTripsClient({
  user,
  family,
  initialTrips,
}: {
  user: UserProfile;
  family: Family | null;
  initialTrips: Trip[];
}) {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const t of trips) {
      if (t.start_date?.length >= 4) set.add(t.start_date.slice(0, 4));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [trips]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (onlyFavs && !t.is_favourite) return false;
      if (yearFilter !== "all" && !t.start_date.startsWith(yearFilter))
        return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.participants.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [trips, search, yearFilter, onlyFavs]);

  const handleToggleFavourite = async (trip: Trip) => {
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

  return (
    <AppShell
      user={user}
      family={family}
      onTripCreated={(id) => router.push(`/trips/${id}`)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B85466]">
              <FolderHeart className="w-3.5 h-3.5" />
              Separate Trip Albums
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
              All Family Trips ({trips.length})
            </h1>
            <p className="text-sm text-[#6E5E55] mt-1">
              Every trip has its own private folder, day-by-day subfolders, and
              original-quality backup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#D97A88] hover:bg-[#C76876] text-white text-sm font-semibold shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create New Trip
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="rounded-2xl bg-white border border-[#EADFD3] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 scrapbook-shadow">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by trip name, destination, year, or family member..."
              className="w-full rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3 py-2 text-xs font-semibold text-[#5C4D45]"
            >
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyFavs((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                onlyFavs
                  ? "bg-[#FDF2F4] border-[#F1C9D0] text-[#B85466]"
                  : "bg-[#FDFBF7] border-[#EAE0D5] text-[#5C4D45]"
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  onlyFavs ? "fill-[#D95B72] text-[#D95B72]" : ""
                }`}
              />
              Favourites Only
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyStateIllustration
            title={
              trips.length === 0
                ? "No trips added yet"
                : "No matching trip albums"
            }
            description={
              trips.length === 0
                ? "Start your family travel archive by creating your very first trip album."
                : "Try clearing your search or year filter to see all family trips."
            }
            action={
              trips.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create First Trip
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onToggleFavourite={handleToggleFavourite}
              />
            ))}
          </div>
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
    </AppShell>
  );
}

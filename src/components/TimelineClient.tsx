"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calendar, Camera, Clock, Film, MapPin, Users } from "lucide-react";
import { TRIP_THEMES, formatDateRange } from "@/lib/format";
import type { Family, Trip, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { EmptyStateIllustration } from "./TravelDoodles";

export function TimelineClient({
  user,
  family,
  trips,
}: {
  user: UserProfile;
  family: Family | null;
  trips: Trip[];
}) {
  const [selectedYear, setSelectedYear] = useState<string>("all");

  const groupedByYear = useMemo(() => {
    const groups = new Map<string, Trip[]>();
    for (const t of trips) {
      const yr = t.start_date?.slice(0, 4) || "Other";
      const list = groups.get(yr) ?? [];
      list.push(t);
      groups.set(yr, list);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      b[0].localeCompare(a[0])
    );
  }, [trips]);

  const visibleGroups =
    selectedYear === "all"
      ? groupedByYear
      : groupedByYear.filter(([yr]) => yr === selectedYear);

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#46749B]">
              <Clock className="w-3.5 h-3.5" />
              Through the Years
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
              Family Travel Timeline
            </h1>
            <p className="text-sm text-[#6E5E55] mt-1">
              Walk back through every journey chronologically, year by year.
            </p>
          </div>

          {groupedByYear.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedYear("all")}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  selectedYear === "all"
                    ? "bg-[#2D2420] text-white"
                    : "bg-[#FAF5EE] text-[#5C4D45] border border-[#E6D9CC]"
                }`}
              >
                All Years
              </button>
              {groupedByYear.map(([yr]) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    selectedYear === yr
                      ? "bg-[#D97A88] text-white"
                      : "bg-[#FAF5EE] text-[#5C4D45] border border-[#E6D9CC]"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleGroups.length === 0 ? (
          <EmptyStateIllustration
            title="Your family timeline begins with Trip #1"
            description="Once you create trips, they'll appear here as a chronological travel storybook."
            action={
              <Link
                href="/trips"
                className="px-5 py-2.5 rounded-2xl bg-[#D97A88] text-white text-sm font-semibold"
              >
                Go to Trips
              </Link>
            }
          />
        ) : (
          <div className="space-y-12">
            {visibleGroups.map(([year, yearTrips]) => (
              <section key={year} className="space-y-5">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F8E1E5] border border-[#F1C9D0] text-[#8F3A4A] font-display text-xl font-semibold">
                  <span>{year}</span>
                  <span className="text-xs font-sans font-medium opacity-80">
                    ({yearTrips.length} trip{yearTrips.length > 1 ? "s" : ""})
                  </span>
                </div>

                <div className="relative pl-6 sm:pl-8 border-l-2 border-dashed border-[#DFD2C5] space-y-6">
                  {yearTrips.map((trip) => {
                    const theme =
                      TRIP_THEMES[trip.theme_color] || TRIP_THEMES.blush;
                    return (
                      <Link
                        key={trip.id}
                        href={`/trips/${trip.id}`}
                        className="block relative group"
                      >
                        <span
                          className="absolute -left-[33px] sm:-left-[41px] top-6 w-4 h-4 rounded-full border-[3px] border-white shadow-sm group-hover:scale-125 transition"
                          style={{ backgroundColor: theme.dot }}
                        />
                        <div className="rounded-[24px] bg-white border border-[#EADFD3] p-4 sm:p-5 scrapbook-shadow grid grid-cols-1 sm:grid-cols-12 gap-5 items-center group-hover:border-[#D9C7B6] transition">
                          <div className="sm:col-span-4 aspect-[4/3] rounded-2xl overflow-hidden bg-[#FAF5EE]">
                            {trip.cover_preview_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={trip.cover_preview_url}
                                alt={trip.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs text-[#8C7B72]">
                                <MapPin className="w-6 h-6 opacity-50" />
                              </div>
                            )}
                          </div>
                          <div className="sm:col-span-8 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${theme.badge}`}
                              >
                                📍 {trip.destination}
                              </span>
                              <span className="text-xs text-[#8C7B72] inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {formatDateRange(trip.start_date, trip.end_date)}
                              </span>
                            </div>
                            <h3 className="font-display text-2xl font-semibold text-[#2D2420] group-hover:text-[#B85466] transition">
                              {trip.title}
                            </h3>
                            {trip.description && (
                              <p className="text-sm text-[#5C4D45] line-clamp-2">
                                {trip.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#7A6B63]">
                              <span className="inline-flex items-center gap-1">
                                <Camera className="w-3.5 h-3.5 text-[#B85466]" />
                                {trip.photo_count ?? 0} photos
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Film className="w-3.5 h-3.5 text-[#46749B]" />
                                {trip.video_count ?? 0} videos
                              </span>
                              {trip.participants.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5" />
                                  {trip.participants.join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

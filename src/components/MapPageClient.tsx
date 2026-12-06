"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Compass, MapPin, Pencil } from "lucide-react";
import { TRIP_THEMES, formatDateRange } from "@/lib/format";
import type { Family, Trip, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { CreateTripModal } from "./CreateTripModal";

const TravelMapClient = dynamic(() => import("./TravelMapClient"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[520px] sm:h-[600px] rounded-[26px] border border-[#EADFD3] bg-[#EFF6FC] flex items-center justify-center text-sm text-[#46749B]">
      Loading interactive family travel map...
    </div>
  ),
});

export function MapPageClient({
  user,
  family,
  initialTrips,
}: {
  user: UserProfile;
  family: Family | null;
  initialTrips: Trip[];
}) {
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  const pinnedTrips = trips.filter(
    (t) => t.latitude !== null && t.longitude !== null
  );
  const unpinnedTrips = trips.filter(
    (t) => t.latitude === null || t.longitude === null
  );

  const refreshTrips = async () => {
    const res = await fetch("/api/trips");
    if (res.ok) {
      const data = (await res.json()) as { trips: Trip[] };
      setTrips(data.trips);
    }
  };

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#46749B]">
            <Compass className="w-3.5 h-3.5" />
            Interactive Travel Map
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
            Where We&apos;ve Been Together
          </h1>
          <p className="text-sm text-[#6E5E55] mt-1">
            Click any pin on the map to peek inside that trip&apos;s memories
            and open its album.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <TravelMapClient
              trips={trips}
              selectedTripId={selectedTripId}
              onSelectTrip={(id) => setSelectedTripId(id)}
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[24px] bg-white border border-[#EADFD3] p-5 scrapbook-shadow space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#2D2420]">
                Pinned Trips ({pinnedTrips.length})
              </h2>
              {pinnedTrips.length === 0 ? (
                <p className="text-xs text-[#8C7B72]">
                  No trips have map coordinates yet. Use &ldquo;Pin on
                  Map&rdquo; inside any trip&apos;s Edit modal!
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {pinnedTrips.map((t) => {
                    const theme =
                      TRIP_THEMES[t.theme_color] || TRIP_THEMES.blush;
                    const active = selectedTripId === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl border p-3 transition cursor-pointer ${
                          active
                            ? `${theme.bg} ${theme.border}`
                            : "bg-[#FAF5EE]/60 border-[#EDE2D6] hover:bg-[#FAF5EE]"
                        }`}
                        onClick={() => setSelectedTripId(t.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-[#2D2420] truncate">
                            {t.title}
                          </span>
                          <Link
                            href={`/trips/${t.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[11px] font-semibold text-[#B85466] hover:underline shrink-0"
                          >
                            Open →
                          </Link>
                        </div>
                        <p className="text-[11px] text-[#8C7B72] mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {t.destination} · {formatDateRange(t.start_date, t.end_date)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {unpinnedTrips.length > 0 && (
              <div className="rounded-[24px] bg-[#FAF5EE] border border-[#EADFD3] p-5 space-y-2.5">
                <h3 className="font-display text-base font-semibold text-[#2D2420]">
                  Trips Without Map Pins ({unpinnedTrips.length})
                </h3>
                <p className="text-xs text-[#8C7B72]">
                  Add a destination pin so these trips appear on your map:
                </p>
                <div className="space-y-2">
                  {unpinnedTrips.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 bg-white rounded-xl border border-[#EDE2D6] px-3 py-2"
                    >
                      <span className="text-xs font-medium text-[#2D2420] truncate">
                        {t.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingTrip(t)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#46749B] hover:underline shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Add Pin
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <CreateTripModal
        open={Boolean(editingTrip)}
        existingTrip={editingTrip}
        onClose={() => setEditingTrip(null)}
        onSaved={() => {
          setEditingTrip(null);
          void refreshTrips();
        }}
      />
    </AppShell>
  );
}

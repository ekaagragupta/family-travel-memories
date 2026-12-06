"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { formatBytes, formatDateRange } from "@/lib/format";
import type { Family, MediaItem, Trip, UserProfile } from "@/lib/types";
import { AppShell } from "./AppShell";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./ToastContext";
import { EmptyStateIllustration } from "./TravelDoodles";

export function RecycleBinClient({
  user,
  family,
  initialDeletedTrips,
  initialDeletedMedia,
}: {
  user: UserProfile;
  family: Family | null;
  initialDeletedTrips: Trip[];
  initialDeletedMedia: MediaItem[];
}) {
  const { showToast } = useToast();
  const [deletedTrips, setDeletedTrips] = useState<Trip[]>(initialDeletedTrips);
  const [deletedMedia, setDeletedMedia] =
    useState<MediaItem[]>(initialDeletedMedia);

  const [permTarget, setPermTarget] = useState<{
    kind: "trip" | "media";
    id: string;
    label: string;
  } | null>(null);
  const [working, setWorking] = useState(false);

  const handleRestoreTrip = async (trip: Trip) => {
    const res = await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: true }),
    });
    if (res.ok) {
      setDeletedTrips((prev) => prev.filter((t) => t.id !== trip.id));
      showToast(`Restored "${trip.title}"!`);
    } else {
      const d = (await res.json()) as { error?: string };
      showToast(d.error || "Could not restore trip.", "error");
    }
  };

  const handleRestoreMedia = async (item: MediaItem) => {
    const res = await fetch(`/api/media/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: true }),
    });
    if (res.ok) {
      setDeletedMedia((prev) => prev.filter((m) => m.id !== item.id));
      showToast(`Restored "${item.original_filename}"!`);
    } else {
      const d = (await res.json()) as { error?: string };
      showToast(d.error || "Could not restore file.", "error");
    }
  };

  const handlePermanentDelete = async () => {
    if (!permTarget) return;
    setWorking(true);
    try {
      const url =
        permTarget.kind === "trip"
          ? `/api/trips/${permTarget.id}?permanent=true`
          : `/api/media/${permTarget.id}?permanent=true`;
      const res = await fetch(url, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not permanently delete.", "error");
        return;
      }
      if (permTarget.kind === "trip") {
        setDeletedTrips((prev) => prev.filter((t) => t.id !== permTarget.id));
      } else {
        setDeletedMedia((prev) => prev.filter((m) => m.id !== permTarget.id));
      }
      showToast("Permanently deleted.");
      setPermTarget(null);
    } finally {
      setWorking(false);
    }
  };

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B8475A]">
            <Trash2 className="w-3.5 h-3.5" />
            Recently Deleted
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
            Recycle Bin
          </h1>
          <p className="text-sm text-[#6E5E55] mt-1">
            Recover accidentally deleted photos, videos, or trip albums — or
            permanently remove them.
          </p>
        </div>

        {deletedTrips.length === 0 && deletedMedia.length === 0 ? (
          <EmptyStateIllustration
            title="Recycle Bin is empty"
            description="Deleted photos, videos, and trips appear here first so nothing precious is lost by mistake."
          />
        ) : (
          <div className="space-y-8">
            {deletedTrips.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2D2420]">
                  Deleted Trip Albums ({deletedTrips.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {deletedTrips.map((trip) => (
                    <div
                      key={trip.id}
                      className="rounded-2xl bg-white border border-[#EADFD3] p-4 flex items-center justify-between gap-4 scrapbook-shadow"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-lg font-semibold text-[#2D2420] truncate">
                          {trip.title}
                        </p>
                        <p className="text-xs text-[#8C7B72]">
                          {trip.destination} ·{" "}
                          {formatDateRange(trip.start_date, trip.end_date)} ·{" "}
                          {trip.media_count ?? 0} files
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleRestoreTrip(trip)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DCEADF] hover:bg-[#CCE0D0] text-[#2F593B] text-xs font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                        {user.role === "admin" && (
                          <button
                            type="button"
                            onClick={() =>
                              setPermTarget({
                                kind: "trip",
                                id: trip.id,
                                label: trip.title,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FBE5E8] text-[#B8475A] text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Forever
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {deletedMedia.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2D2420]">
                  Deleted Photos &amp; Videos ({deletedMedia.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {deletedMedia.map((item) => {
                    const canManage =
                      user.role === "admin" || item.uploaded_by === user.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white border border-[#EADFD3] p-3 flex items-center gap-3.5 scrapbook-shadow"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.preview_url}
                          alt={item.original_filename}
                          className="w-20 h-20 rounded-xl object-cover shrink-0 bg-[#FAF5EE]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-semibold text-[#2D2420] truncate">
                            {item.caption || item.original_filename}
                          </p>
                          <p className="text-[11px] text-[#8C7B72] truncate">
                            {item.trip_title} · {formatBytes(item.file_size)}
                          </p>
                          <p className="text-[11px] text-[#8C7B72]">
                            By {item.uploader_name}
                          </p>
                          {canManage && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleRestoreMedia(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DCEADF] text-[#2F593B] text-[11px] font-semibold cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> Restore
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPermTarget({
                                    kind: "media",
                                    id: item.id,
                                    label: item.original_filename,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FBE5E8] text-[#B8475A] text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Delete Forever
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(permTarget)}
        title={`Permanently delete "${permTarget?.label}"?`}
        description="This action cannot be undone and will permanently remove the original quality file from storage."
        confirmLabel="Delete Forever"
        loading={working}
        onConfirm={() => void handlePermanentDelete()}
        onCancel={() => setPermTarget(null)}
      />
    </AppShell>
  );
}

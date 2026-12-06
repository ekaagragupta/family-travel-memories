"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  FolderPlus,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { TRIP_THEMES } from "@/lib/format";
import type { ItineraryItem, Trip, TripThemeColor } from "@/lib/types";
import { useToast } from "./ToastContext";

interface CreateTripModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (tripId: string) => void;
  existingTrip?: Trip | null;
}

interface GeocodeCandidate {
  display_name: string;
  latitude: number;
  longitude: number;
  city: string;
  country: string;
}

export function CreateTripModal({
  open,
  onClose,
  onSaved,
  existingTrip,
}: CreateTripModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <CreateTripModalInner
          key={existingTrip?.id || "new-trip"}
          onClose={onClose}
          onSaved={onSaved}
          existingTrip={existingTrip}
        />
      )}
    </AnimatePresence>
  );
}

function CreateTripModalInner({
  onClose,
  onSaved,
  existingTrip,
}: Omit<CreateTripModalProps, "open">) {
  const { showToast } = useToast();
  const isEditing = Boolean(existingTrip);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  const [title, setTitle] = useState(existingTrip?.title || "");
  const [destination, setDestination] = useState(existingTrip?.destination || "");
  const [city, setCity] = useState(existingTrip?.city || "");
  const [country, setCountry] = useState(existingTrip?.country || "");
  const [latitude, setLatitude] = useState<string>(
    existingTrip?.latitude !== null && existingTrip?.latitude !== undefined
      ? String(existingTrip.latitude)
      : ""
  );
  const [longitude, setLongitude] = useState<string>(
    existingTrip?.longitude !== null && existingTrip?.longitude !== undefined
      ? String(existingTrip.longitude)
      : ""
  );
  const [startDate, setStartDate] = useState(existingTrip?.start_date || today);
  const [endDate, setEndDate] = useState(existingTrip?.end_date || today);
  const [description, setDescription] = useState(existingTrip?.description || "");
  const [personalNotes, setPersonalNotes] = useState(
    existingTrip?.personal_notes || ""
  );
  const [participantsText, setParticipantsText] = useState(
    existingTrip?.participants.join(", ") || ""
  );
  const [placesText, setPlacesText] = useState(
    existingTrip?.places_visited.join(", ") || ""
  );
  const [themeColor, setThemeColor] = useState<TripThemeColor>(
    existingTrip?.theme_color || "blush"
  );
  const [starterFolders, setStarterFolders] = useState<string[]>([
    "Day 1 – Arrival",
  ]);
  const [itinerary, setItinerary] = useState<ItineraryItem[]>(
    existingTrip?.itinerary || []
  );
  const [geoResults, setGeoResults] = useState<GeocodeCandidate[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleLookupLocation = async () => {
    if (!destination.trim()) {
      showToast("Enter a destination first to pin it on the map.", "info");
      return;
    }
    setGeoLoading(true);
    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(destination.trim())}`
      );
      const data = (await res.json()) as { results?: GeocodeCandidate[] };
      setGeoResults(data.results || []);
      if (!data.results || data.results.length === 0) {
        showToast(
          "No automatic map matches found — you can enter coordinates manually if desired.",
          "info"
        );
      }
    } catch {
      showToast("Could not look up destination coordinates right now.", "info");
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const participants = participantsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const places = placesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const latNum = latitude.trim() ? Number(latitude) : null;
      const lngNum = longitude.trim() ? Number(longitude) : null;

      const payload = {
        title,
        destination,
        city,
        country,
        latitude: latNum !== null && !Number.isNaN(latNum) ? latNum : null,
        longitude: lngNum !== null && !Number.isNaN(lngNum) ? lngNum : null,
        start_date: startDate,
        end_date: endDate || startDate,
        description,
        personal_notes: personalNotes,
        participants,
        places_visited: places,
        itinerary,
        theme_color: themeColor,
        ...(isEditing ? {} : { starter_folders: starterFolders }),
      };

      const url = isEditing ? `/api/trips/${existingTrip!.id}` : "/api/trips";
      const method = isEditing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { id?: string; trip?: Trip; error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not save trip.", "error");
        return;
      }
      showToast(
        isEditing
          ? "Trip memory book updated!"
          : "New trip album created! Start adding photos & videos ✨"
      );
      onSaved(isEditing ? existingTrip!.id : data.id!);
    } catch {
      showToast("Failed to save trip.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2D2420]/45 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[28px] bg-[#FDFBF7] border border-[#EADFD3] p-6 sm:p-8 shadow-2xl"
      >
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B85466] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isEditing ? "Edit Trip Journal" : "New Trip Album"}
                </span>
                <h2 className="font-display text-2xl font-semibold text-[#2D2420] mt-0.5">
                  {isEditing
                    ? `Update "${existingTrip?.title}"`
                    : "Create a New Family Trip"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-[#FAF5EE] hover:bg-[#EFE4D4] text-[#5C4D45] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Theme Color Picker */}
              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-2">
                  Scrapbook Pastel Theme
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {(Object.keys(TRIP_THEMES) as TripThemeColor[]).map((key) => {
                    const theme = TRIP_THEMES[key];
                    const selected = themeColor === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setThemeColor(key)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          selected
                            ? `${theme.soft} ${theme.border} ring-2 ring-[#2D2420]/20 text-[#2D2420]`
                            : "bg-white border-[#EAE0D5] text-[#6E5E55] hover:bg-[#FAF5EE]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: theme.dot }}
                        />
                        {theme.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Trip Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Goa Trip – December 2026"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Destination *
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <MapPin className="w-4 h-4 text-[#B85466] absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        placeholder="e.g. Goa, India or Manali, Himachal Pradesh"
                        className="w-full rounded-xl border border-[#E6D9CC] bg-white pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleLookupLocation}
                      disabled={geoLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#DCEAF7] hover:bg-[#C9E0F3] text-[#355D80] text-xs font-semibold transition cursor-pointer shrink-0"
                    >
                      {geoLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      Pin on Map
                    </button>
                  </div>

                  {geoResults.length > 0 && (
                    <div className="mt-2 rounded-xl border border-[#DCEAF7] bg-[#F4F9FD] p-2 space-y-1">
                      <p className="text-[11px] font-semibold text-[#46749B] px-2">
                        Select location for Travel Map pin:
                      </p>
                      {geoResults.map((cand, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setLatitude(cand.latitude.toFixed(5));
                            setLongitude(cand.longitude.toFixed(5));
                            if (cand.city) setCity(cand.city);
                            if (cand.country) setCountry(cand.country);
                            setGeoResults([]);
                            showToast("Map coordinates pinned!");
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#2D2420] hover:bg-white transition cursor-pointer truncate"
                        >
                          📍 {cand.display_name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    City / Region
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Panaji"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. India"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Start Date *
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-2.5" />
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E6D9CC] bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    End Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-2.5" />
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E6D9CC] bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Map Latitude (optional)
                  </label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g. 15.2993"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Map Longitude (optional)
                  </label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g. 74.1240"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Family Members Who Joined (comma separated)
                </label>
                <input
                  type="text"
                  value={participantsText}
                  onChange={(e) => setParticipantsText(e.target.value)}
                  placeholder="e.g. Mom, Dad, Aarav, Diya, Grandma"
                  className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Short Story / Memory
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="A sunny coastal getaway filled with beach sunsets and family laughter..."
                  className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Places Visited (comma separated)
                </label>
                <input
                  type="text"
                  value={placesText}
                  onChange={(e) => setPlacesText(e.target.value)}
                  placeholder="e.g. Baga Beach, Fort Aguada, Dudhsagar Falls"
                  className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Personal Notes &amp; Highlights
                </label>
                <textarea
                  rows={2}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  placeholder="Little inside jokes, favourite restaurants, or unforgettable moments..."
                  className="w-full rounded-xl border border-[#E6D9CC] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
              </div>

              {/* Starter Subfolders (create mode) */}
              {!isEditing && (
                <div className="rounded-2xl bg-[#FAF5EE] border border-[#E8DDD1] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5C4D45] flex items-center gap-1.5">
                      <FolderPlus className="w-4 h-4 text-[#5F856B]" />
                      Subfolders Inside This Trip (e.g. Day 1, Day 2)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setStarterFolders((prev) => [
                          ...prev,
                          `Day ${prev.length + 1}`,
                        ])
                      }
                      className="text-xs font-semibold text-[#476E53] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Folder
                    </button>
                  </div>
                  <div className="space-y-2">
                    {starterFolders.map((folder, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={folder}
                          onChange={(e) =>
                            setStarterFolders((prev) =>
                              prev.map((f, i) => (i === idx ? e.target.value : f))
                            )
                          }
                          placeholder="e.g. Day 1 – Beach and Sunset"
                          className="flex-1 rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#9EC1A8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setStarterFolders((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-1.5 text-[#8C7B72] hover:text-[#B8475A] cursor-pointer"
                          aria-label="Remove folder"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Itinerary */}
              <div className="rounded-2xl bg-[#FAF5EE] border border-[#E8DDD1] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5C4D45]">
                    Optional Travel Itinerary
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItinerary((prev) => [
                        ...prev,
                        { day: `Day ${prev.length + 1}`, title: "", notes: "" },
                      ])
                    }
                    className="text-xs font-semibold text-[#B85466] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Day
                  </button>
                </div>
                {itinerary.length === 0 ? (
                  <p className="text-xs text-[#8C7B72]">
                    No itinerary entries yet — you can add them anytime.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {itinerary.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-start bg-white p-2.5 rounded-xl border border-[#EDE2D6]"
                      >
                        <input
                          type="text"
                          value={item.day}
                          onChange={(e) =>
                            setItinerary((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, day: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Day 1"
                          className="col-span-3 rounded-lg border border-[#E6D9CC] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            setItinerary((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, title: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Activity / Spot"
                          className="col-span-4 rounded-lg border border-[#E6D9CC] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) =>
                            setItinerary((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, notes: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Quick note..."
                          className="col-span-4 rounded-lg border border-[#E6D9CC] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setItinerary((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="col-span-1 p-1.5 text-[#8C7B72] hover:text-[#B8475A] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-sm font-medium text-[#5C4D45] bg-[#F3ECE1] hover:bg-[#EAE0D1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#D97A88] hover:bg-[#C76876] shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : isEditing
                      ? "Save Changes"
                      : "Create Trip Album"}
                </button>
              </div>
            </form>
      </motion.div>
    </motion.div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckSquare,
  Download,
  Edit3,
  Film,
  Folder,
  FolderPlus,
  Heart,
  MapPin,
  NotebookPen,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { TRIP_THEMES, formatBytes, formatDateRange } from "@/lib/format";
import type {
  Family,
  Folder as TripFolder,
  MediaItem,
  Trip,
  UserProfile,
} from "@/lib/types";
import { AppShell } from "./AppShell";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateTripModal } from "./CreateTripModal";
import { MediaGridCard } from "./MediaGridCard";
import { MediaUploader } from "./MediaUploader";
import { MediaViewerModal } from "./MediaViewerModal";
import { useToast } from "./ToastContext";
import { EmptyStateIllustration, PassportStampBadge } from "./TravelDoodles";

interface TripAlbumClientProps {
  user: UserProfile;
  family: Family | null;
  initialTrip: Trip;
  initialFolders: TripFolder[];
  initialMedia: MediaItem[];
}

const PAGE_SIZE = 36;

export function TripAlbumClient({
  user,
  family,
  initialTrip,
  initialFolders,
  initialMedia,
}: TripAlbumClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [trip, setTrip] = useState<Trip>(initialTrip);
  const [folders, setFolders] = useState<TripFolder[]>(initialFolders);
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);

  const [activeTab, setActiveTab] = useState<"memories" | "story">("memories");
  const [activeFolderId, setActiveFolderId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<
    "all" | "image" | "video" | "favourites"
  >("all");
  const [uploaderFilter, setUploaderFilter] = useState<string>("all");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Selection mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [moveTargetFolderId, setMoveTargetFolderId] = useState("");

  // Folder management
  const [newFolderName, setNewFolderName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [folderToDelete, setFolderToDelete] = useState<TripFolder | null>(null);

  // Modals & confirmations
  const [activeViewerId, setActiveViewerId] = useState<string | null>(null);
  const [editTripOpen, setEditTripOpen] = useState(false);
  const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const theme = TRIP_THEMES[trip.theme_color] || TRIP_THEMES.blush;

  const uploaders = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of media) {
      map.set(m.uploaded_by, m.uploader_name || "Family Member");
    }
    return Array.from(map.entries());
  }, [media]);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (activeFolderId === "unfiled" && m.folder_id !== null) return false;
      if (
        activeFolderId !== "all" &&
        activeFolderId !== "unfiled" &&
        m.folder_id !== activeFolderId
      ) {
        return false;
      }
      if (mediaTypeFilter === "image" && m.media_type !== "image") return false;
      if (mediaTypeFilter === "video" && m.media_type !== "video") return false;
      if (mediaTypeFilter === "favourites" && !m.is_favourite) return false;
      if (uploaderFilter !== "all" && m.uploaded_by !== uploaderFilter)
        return false;
      if (!q) return true;
      return (
        m.caption.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.location_name.toLowerCase().includes(q) ||
        m.original_filename.toLowerCase().includes(q)
      );
    });
  }, [media, activeFolderId, mediaTypeFilter, uploaderFilter, search]);

  const visibleMedia = filteredMedia.slice(0, visibleLimit);

  const refreshTripDetails = async () => {
    const res = await fetch(`/api/trips/${trip.id}`);
    if (!res.ok) return;
    const data = (await res.json()) as {
      trip: Trip;
      folders: TripFolder[];
      media: MediaItem[];
    };
    setTrip(data.trip);
    setFolders(data.folders);
    setMedia(data.media);
  };

  const handleToggleTripFav = async () => {
    const next = !trip.is_favourite;
    setTrip((prev) => ({ ...prev, is_favourite: next }));
    await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favourite: next }),
    });
  };

  const handleSetTripCover = async (mediaId: string) => {
    const res = await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cover_media_id: mediaId }),
    });
    const data = (await res.json()) as { trip?: Trip };
    if (res.ok && data.trip) {
      setTrip(data.trip);
      showToast("Trip cover photo updated!");
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const res = await fetch(`/api/trips/${trip.id}/folders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    const data = (await res.json()) as { folder?: TripFolder; error?: string };
    if (!res.ok || !data.folder) {
      showToast(data.error || "Failed to create folder.", "error");
      return;
    }
    setFolders((prev) => [...prev, data.folder!]);
    setActiveFolderId(data.folder.id);
    setNewFolderName("");
    showToast(`Folder "${data.folder.name}" created!`);
  };

  const handleRenameFolder = async (folderId: string) => {
    if (!renameText.trim()) return;
    const res = await fetch(`/api/folders/${folderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameText.trim() }),
    });
    if (res.ok) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId ? { ...f, name: renameText.trim() } : f
        )
      );
      setMedia((prev) =>
        prev.map((m) =>
          m.folder_id === folderId ? { ...m, folder_name: renameText.trim() } : m
        )
      );
      setRenamingFolderId(null);
      showToast("Subfolder renamed.");
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    const res = await fetch(`/api/folders/${folderToDelete.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setFolders((prev) => prev.filter((f) => f.id !== folderToDelete.id));
      setMedia((prev) =>
        prev.map((m) =>
          m.folder_id === folderToDelete.id
            ? { ...m, folder_id: null, folder_name: null }
            : m
        )
      );
      if (activeFolderId === folderToDelete.id) setActiveFolderId("all");
      showToast(
        "Subfolder removed. Its photos & videos remain safely in General Memories."
      );
    }
    setFolderToDelete(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadSelectedZip = async () => {
    if (selectedIds.size === 0) return;
    setDownloadingZip(true);
    try {
      const res = await fetch("/api/media/download-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaIds: Array.from(selectedIds),
          zipName: `${trip.title}-Selected`,
        }),
      });
      if (!res.ok) {
        showToast("Could not create ZIP archive.", "error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${trip.title.replace(/[^\w.-]+/g, "-")}-Selected-Originals.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Selected original files ZIP download started!");
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleBatchMove = async () => {
    if (selectedIds.size === 0) return;
    const res = await fetch("/api/media/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "move",
        mediaIds: Array.from(selectedIds),
        folderId: moveTargetFolderId || null,
      }),
    });
    if (res.ok) {
      await refreshTripDetails();
      setSelectedIds(new Set());
      setSelectMode(false);
      showToast("Moved selected memories!");
    }
  };

  const handleBatchDelete = async () => {
    const res = await fetch("/api/media/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete",
        mediaIds: Array.from(selectedIds),
      }),
    });
    const data = (await res.json()) as {
      affected?: number;
      skipped?: number;
      error?: string;
    };
    setConfirmBatchDelete(false);
    if (!res.ok) {
      showToast(data.error || "Could not delete selected files.", "error");
      return;
    }
    await refreshTripDetails();
    setSelectedIds(new Set());
    setSelectMode(false);
    showToast(
      data.skipped
        ? `Moved ${data.affected} of your files to Recycle Bin (${data.skipped} uploaded by others were kept).`
        : `Moved ${data.affected} memories to Recycle Bin.`
    );
  };

  const handleDeleteTrip = async () => {
    const res = await fetch(`/api/trips/${trip.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Trip moved to Recycle Bin.");
      router.push("/trips");
    } else {
      const d = (await res.json()) as { error?: string };
      showToast(d.error || "Could not delete trip.", "error");
    }
    setConfirmDeleteTrip(false);
  };

  const totalTripBytes = useMemo(
    () => media.reduce((sum, m) => sum + m.file_size, 0),
    [media]
  );

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        {/* Back link */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/trips"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6E5E55] hover:text-[#2D2420]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to All Trips
          </Link>
          <PassportStampBadge
            text="SEPARATE TRIP ALBUM"
            subtext="ORIGINAL BACKUP"
          />
        </div>

        {/* Trip Cover & Header Banner */}
        <section
          className={`rounded-[32px] border ${theme.border} ${theme.bg} p-5 sm:p-8 scrapbook-shadow`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
            {/* Cover Photo */}
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] rounded-[24px] overflow-hidden bg-white border border-[#EADFD3] polaroid-shadow relative">
                {trip.cover_preview_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trip.cover_preview_url}
                    alt={trip.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white/80">
                    <Camera className="w-10 h-10 text-[#B85466] mb-2 opacity-75" />
                    <p className="font-hand text-2xl text-[#7A5B40]">
                      Upload a photo to set your trip cover
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Trip Info */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${theme.badge}`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {trip.destination}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 border border-[#EADFD3] text-xs font-medium text-[#5C4D45]">
                  <Calendar className="w-3.5 h-3.5 text-[#5B8DB8]" />
                  {formatDateRange(trip.start_date, trip.end_date)}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] leading-tight">
                {trip.title}
              </h1>

              {trip.description && (
                <p className="text-sm sm:text-base text-[#5C4D45] leading-relaxed">
                  {trip.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C4D45]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#B85466]" />
                  <strong>With:</strong>{" "}
                  {trip.participants.length > 0
                    ? trip.participants.join(", ")
                    : "Family"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#476E53]" />
                  {media.filter((m) => m.media_type === "image").length} photos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-[#46749B]" />
                  {media.filter((m) => m.media_type === "video").length} videos
                </span>
                <span>· {formatBytes(totalTripBytes)} original size</span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {media.length > 0 && (
                  <a
                    href={`/api/trips/${trip.id}/download`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#476E53] hover:bg-[#3A5C45] text-white text-sm font-semibold shadow-sm transition"
                  >
                    <Download className="w-4 h-4" />
                    Download Entire Trip (.zip)
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleToggleTripFav}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border text-sm font-semibold transition cursor-pointer ${
                    trip.is_favourite
                      ? "bg-white border-[#F1C9D0] text-[#B85466]"
                      : "bg-white/85 border-[#E6D9CC] text-[#5C4D45] hover:bg-white"
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      trip.is_favourite ? "fill-[#D95B72] text-[#D95B72]" : ""
                    }`}
                  />
                  {trip.is_favourite ? "Favourited" : "Favourite"}
                </button>

                <button
                  type="button"
                  onClick={() => setEditTripOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/85 hover:bg-white border border-[#E6D9CC] text-sm font-semibold text-[#5C4D45] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  Edit Trip
                </button>

                {user.role === "admin" && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTrip(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/85 hover:bg-[#FBE5E8] border border-[#E6D9CC] text-sm font-semibold text-[#B8475A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Trip
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Sub-navigation Tabs: Memories & Subfolders vs Story, Places & Itinerary */}
        <div className="flex items-center gap-2 border-b border-[#EADFD3] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("memories")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === "memories"
                ? "bg-[#F8E1E5] text-[#8F3A4A]"
                : "text-[#6E5E55] hover:bg-[#F3ECE1]"
            }`}
          >
            <Camera className="w-4 h-4" />
            Photos, Videos &amp; Folders ({media.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("story")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === "story"
                ? "bg-[#DCEADF] text-[#375942]"
                : "text-[#6E5E55] hover:bg-[#F3ECE1]"
            }`}
          >
            <NotebookPen className="w-4 h-4" />
            Itinerary, Places &amp; Diary Notes
          </button>
        </div>

        {activeTab === "memories" ? (
          <div className="space-y-7">
            {/* Upload Zone */}
            <MediaUploader
              tripId={trip.id}
              folders={folders}
              selectedFolderId={
                activeFolderId !== "all" && activeFolderId !== "unfiled"
                  ? activeFolderId
                  : null
              }
              onFolderCreated={(folder) =>
                setFolders((prev) => [...prev, folder])
              }
              onUploaded={(newItems) => {
                setMedia((prev) => [...newItems, ...prev]);
                // If trip didn't have a cover photo yet, show preview immediately
                if (!trip.cover_preview_url && newItems[0]) {
                  void refreshTripDetails();
                }
              }}
            />

            {/* Subfolders inside this trip */}
            <div className="rounded-3xl bg-white border border-[#EADFD3] p-5 scrapbook-shadow space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#2D2420] flex items-center gap-2">
                    <Folder className="w-5 h-5 text-[#5F856B]" />
                    Trip Folders (Days, Locations &amp; Moments)
                  </h2>
                  <p className="text-xs text-[#8C7B72]">
                    Organize your trip memories just like chapters in a travel
                    scrapbook.
                  </p>
                </div>
                <form
                  onSubmit={handleCreateFolder}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="e.g. Day 1 – Beach and Sunset"
                    className="w-56 rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#9EC1A8]"
                  />
                  <button
                    type="submit"
                    disabled={!newFolderName.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5F856B] hover:bg-[#4D7058] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <FolderPlus className="w-3.5 h-3.5" /> New Folder
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveFolderId("all")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    activeFolderId === "all"
                      ? "bg-[#2D2420] text-white border-[#2D2420]"
                      : "bg-[#FAF5EE] text-[#5C4D45] border-[#E8DDD1] hover:bg-[#F3ECE1]"
                  }`}
                >
                  All Trip Media ({media.length})
                </button>

                {folders.map((folder) => {
                  const count = media.filter(
                    (m) => m.folder_id === folder.id
                  ).length;
                  const active = activeFolderId === folder.id;
                  return (
                    <div key={folder.id} className="inline-flex items-center gap-1">
                      {renamingFolderId === folder.id ? (
                        <div className="inline-flex items-center gap-1 bg-[#FAF5EE] border border-[#C3DAC8] rounded-xl px-2 py-1">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="text-xs bg-white border border-[#E6D9CC] rounded-lg px-2 py-1 w-36"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameFolder(folder.id)}
                            className="text-xs font-semibold text-[#476E53] px-1.5 cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingFolderId(null)}
                            className="text-xs text-[#8C7B72] px-1 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "bg-[#DCEADF] border-[#9EC1A8] text-[#2F593B]"
                              : "bg-[#FAF5EE] border-[#E8DDD1] text-[#5C4D45] hover:bg-[#F3ECE1]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveFolderId(folder.id)}
                            className="inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Folder className="w-3.5 h-3.5" />
                            <span>
                              {folder.name} ({count})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingFolderId(folder.id);
                              setRenameText(folder.name);
                            }}
                            title="Rename folder"
                            className="opacity-60 hover:opacity-100 ml-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setFolderToDelete(folder)}
                            title="Remove folder"
                            className="opacity-60 hover:opacity-100 hover:text-[#B8475A] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {media.some((m) => m.folder_id === null) && (
                  <button
                    type="button"
                    onClick={() => setActiveFolderId("unfiled")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      activeFolderId === "unfiled"
                        ? "bg-[#E7DFF5] text-[#533D7A] border-[#C6B6E5]"
                        : "bg-[#FAF5EE] text-[#5C4D45] border-[#E8DDD1]"
                    }`}
                  >
                    General Memories (
                    {media.filter((m) => m.folder_id === null).length})
                  </button>
                )}

                {activeFolderId !== "all" &&
                  activeFolderId !== "unfiled" &&
                  filteredMedia.length > 0 && (
                    <a
                      href={`/api/trips/${trip.id}/download?folderId=${encodeURIComponent(
                        activeFolderId
                      )}`}
                      className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF7F1] border border-[#C3DAC8] text-[#375942] text-xs font-semibold hover:bg-[#DCEADF]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Folder ZIP
                    </a>
                  )}
              </div>
            </div>

            {/* Search, Filter & Multi-Select Bar */}
            <div className="rounded-2xl bg-white border border-[#EADFD3] p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 scrapbook-shadow">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search captions, locations, or filenames..."
                  className="w-full rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={mediaTypeFilter}
                  onChange={(e) =>
                    setMediaTypeFilter(
                      e.target.value as "all" | "image" | "video" | "favourites"
                    )
                  }
                  className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3 py-2 text-xs font-semibold text-[#5C4D45]"
                >
                  <option value="all">All Types</option>
                  <option value="image">Photos Only</option>
                  <option value="video">Videos Only</option>
                  <option value="favourites">Favourites ❤️</option>
                </select>

                {uploaders.length > 1 && (
                  <select
                    value={uploaderFilter}
                    onChange={(e) => setUploaderFilter(e.target.value)}
                    className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3 py-2 text-xs font-semibold text-[#5C4D45]"
                  >
                    <option value="all">Uploaded by Anyone</option>
                    {uploaders.map(([uid, name]) => (
                      <option key={uid} value={uid}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    selectMode
                      ? "bg-[#FDF2F4] border-[#D97A88] text-[#8F3A4A]"
                      : "bg-[#FDFBF7] border-[#EAE0D5] text-[#5C4D45]"
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  {selectMode ? "Done Selecting" : "Select Multiple"}
                </button>
              </div>
            </div>

            {/* Batch Action Bar when selecting */}
            {selectMode && (
              <div className="rounded-2xl bg-[#FDF2F4] border border-[#F1C9D0] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-semibold text-[#8F3A4A]">
                  <span>{selectedIds.size} selected</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(new Set(filteredMedia.map((m) => m.id)))
                    }
                    className="underline cursor-pointer"
                  >
                    Select all ({filteredMedia.length})
                  </button>
                  {selectedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds(new Set())}
                      className="underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {selectedIds.size > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadSelectedZip}
                      disabled={downloadingZip}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#476E53] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {downloadingZip
                        ? "Preparing ZIP..."
                        : `Download Selected ZIP (${selectedIds.size})`}
                    </button>

                    {folders.length > 0 && (
                      <div className="inline-flex items-center gap-1">
                        <select
                          value={moveTargetFolderId}
                          onChange={(e) => setMoveTargetFolderId(e.target.value)}
                          className="rounded-xl border border-[#E6D9CC] bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="">Move to General</option>
                          {folders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleBatchMove}
                          className="px-3 py-2 rounded-xl bg-white border border-[#E6D9CC] text-xs font-semibold text-[#2D2420] cursor-pointer"
                        >
                          Move
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmBatchDelete(true)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-[#EAB8C0] text-[#B8475A] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Media Grid */}
            {filteredMedia.length === 0 ? (
              <EmptyStateIllustration
                title={
                  media.length === 0
                    ? "No photos or videos in this trip yet"
                    : "No memories match these filters"
                }
                description={
                  media.length === 0
                    ? "Drag and drop your favorite trip photos and videos above — every original file will be safely preserved!"
                    : "Try switching folders or clearing your search box."
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {visibleMedia.map((item) => (
                    <MediaGridCard
                      key={item.id}
                      item={item}
                      selectable={selectMode}
                      selected={selectedIds.has(item.id)}
                      onSelectToggle={toggleSelect}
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

                {filteredMedia.length > visibleLimit && (
                  <div className="text-center pt-4">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                      className="px-6 py-2.5 rounded-2xl bg-[#FAF5EE] hover:bg-[#EFE4D4] border border-[#E6D9CC] text-sm font-semibold text-[#5C4D45] cursor-pointer"
                    >
                      Show More Memories ({filteredMedia.length - visibleLimit}{" "}
                      remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* Story, Itinerary, Places Visited & Personal Notes Tab */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#2D2420] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#B85466]" />
                  Travel Itinerary
                </h2>
                <button
                  type="button"
                  onClick={() => setEditTripOpen(true)}
                  className="text-xs font-semibold text-[#B85466] hover:underline cursor-pointer"
                >
                  Edit Itinerary
                </button>
              </div>

              {trip.itinerary.length === 0 ? (
                <p className="text-sm text-[#8C7B72]">
                  No day-by-day itinerary added yet. Click &ldquo;Edit
                  Trip&rdquo; to jot down your itinerary!
                </p>
              ) : (
                <div className="space-y-3">
                  {trip.itinerary.map((entry, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#FAF5EE] border border-[#EDE2D6] p-4"
                    >
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F8E1E5] text-[#8F3A4A] text-[11px] font-bold mb-1">
                        {entry.day}
                      </span>
                      <h3 className="font-display text-lg font-semibold text-[#2D2420]">
                        {entry.title || "Exploring"}
                      </h3>
                      {entry.notes && (
                        <p className="text-sm text-[#5C4D45] mt-1 leading-relaxed">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-3">
                <h2 className="font-display text-xl font-semibold text-[#2D2420] flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#476E53]" />
                  Places Visited
                </h2>
                {trip.places_visited.length === 0 ? (
                  <p className="text-xs text-[#8C7B72]">
                    No specific places tagged yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {trip.places_visited.map((place, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-full bg-[#EFF7F1] border border-[#C3DAC8] text-xs font-semibold text-[#375942]"
                      >
                        📍 {place}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[28px] bg-[#FAF5EE] border border-[#EADFD3] p-6 scrapbook-shadow space-y-3">
                <h2 className="font-display text-xl font-semibold text-[#2D2420]">
                  Personal Notes &amp; Memories
                </h2>
                <p className="font-hand text-2xl text-[#5C4D45] leading-relaxed whitespace-pre-wrap">
                  {trip.personal_notes ||
                    "Write down funny moments, favourite meals, or little stories from this trip so you never forget them..."}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Full-screen Media Viewer */}
      <MediaViewerModal
        items={filteredMedia}
        activeId={activeViewerId}
        currentUser={user}
        folders={folders}
        onClose={() => setActiveViewerId(null)}
        onChangeActive={(id) => setActiveViewerId(id)}
        onSetTripCover={handleSetTripCover}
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

      <CreateTripModal
        open={editTripOpen}
        existingTrip={trip}
        onClose={() => setEditTripOpen(false)}
        onSaved={() => {
          setEditTripOpen(false);
          void refreshTripDetails();
        }}
      />

      <ConfirmDialog
        open={confirmDeleteTrip}
        title={`Move "${trip.title}" to Recycle Bin?`}
        description="The entire trip album and its memories will be moved to the Recycle Bin. Family admins can restore it or permanently delete it later."
        confirmLabel="Move Trip to Recycle Bin"
        onConfirm={() => void handleDeleteTrip()}
        onCancel={() => setConfirmDeleteTrip(false)}
      />

      <ConfirmDialog
        open={confirmBatchDelete}
        title={`Move ${selectedIds.size} selected memories to Recycle Bin?`}
        description="You can restore these photos and videos from the Recycle Bin anytime. Note: regular members can only delete files they uploaded themselves."
        confirmLabel="Move to Recycle Bin"
        onConfirm={() => void handleBatchDelete()}
        onCancel={() => setConfirmBatchDelete(false)}
      />

      <ConfirmDialog
        open={Boolean(folderToDelete)}
        title={`Remove folder "${folderToDelete?.name}"?`}
        description="Removing a folder will NOT delete your photos or videos — they will simply move back to General Memories inside this trip."
        confirmLabel="Remove Folder"
        onConfirm={() => void handleDeleteFolder()}
        onCancel={() => setFolderToDelete(null)}
      />
    </AppShell>
  );
}

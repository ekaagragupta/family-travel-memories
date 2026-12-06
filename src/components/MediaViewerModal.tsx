"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  MapPin,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatBytes, formatDuration } from "@/lib/format";
import type {
  Folder,
  MediaComment,
  MediaItem,
  ReactionEmoji,
  UserProfile,
} from "@/lib/types";
import { UserAvatar } from "./AppShell";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./ToastContext";

interface MediaViewerModalProps {
  items: MediaItem[];
  activeId: string | null;
  currentUser: UserProfile;
  folders?: Folder[];
  onClose: () => void;
  onChangeActive: (id: string) => void;
  onItemUpdated: (updated: MediaItem) => void;
  onItemDeleted: (deletedId: string) => void;
  onSetTripCover?: (mediaId: string) => Promise<void>;
}

const REACTION_EMOJIS: ReactionEmoji[] = ["❤️", "😂", "🥹", "😍"];

export function MediaViewerModal(props: MediaViewerModalProps) {
  const activeIndex = props.items.findIndex((m) => m.id === props.activeId);
  const item = activeIndex >= 0 ? props.items[activeIndex] : null;
  if (!item) return null;

  return (
    <AnimatePresence>
      <MediaViewerModalInner
        key={item.id}
        {...props}
        item={item}
        activeIndex={activeIndex}
      />
    </AnimatePresence>
  );
}

function MediaViewerModalInner({
  items,
  item,
  activeIndex,
  currentUser,
  folders = [],
  onClose,
  onChangeActive,
  onItemUpdated,
  onItemDeleted,
  onSetTripCover,
}: MediaViewerModalProps & { item: MediaItem; activeIndex: number }) {
  const { showToast } = useToast();

  const [zoom, setZoom] = useState(1);
  const [editingMeta, setEditingMeta] = useState(false);
  const [caption, setCaption] = useState(item.caption || "");
  const [description, setDescription] = useState(item.description || "");
  const [locationName, setLocationName] = useState(item.location_name || "");
  const [takenAt, setTakenAt] = useState(
    item.taken_at ? item.taken_at.slice(0, 10) : ""
  );
  const [folderId, setFolderId] = useState<string>(item.folder_id || "");
  const [savingMeta, setSavingMeta] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && activeIndex > 0) {
        onChangeActive(items[activeIndex - 1].id);
      }
      if (e.key === "ArrowRight" && activeIndex < items.length - 1) {
        onChangeActive(items[activeIndex + 1].id);
      }
      if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(4, +(z + 0.35).toFixed(2)));
      }
      if (e.key === "-") {
        setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items, onClose, onChangeActive]);

  const canDelete =
    currentUser.role === "admin" || item.uploaded_by === currentUser.id;

  const handleToggleFavourite = async () => {
    const res = await fetch(`/api/media/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favourite: !item.is_favourite }),
    });
    const data = (await res.json()) as { item?: MediaItem };
    if (res.ok && data.item) {
      onItemUpdated(data.item);
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/media/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption,
          description,
          location_name: locationName,
          taken_at: takenAt ? new Date(`${takenAt}T12:00:00Z`).toISOString() : null,
          folder_id: folderId || null,
        }),
      });
      const data = (await res.json()) as { item?: MediaItem; error?: string };
      if (!res.ok || !data.item) {
        showToast(data.error || "Failed to update details.", "error");
        return;
      }
      onItemUpdated(data.item);
      setEditingMeta(false);
      showToast("Memory details saved!");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleReaction = async (emoji: ReactionEmoji) => {
    const res = await fetch(`/api/media/${item.id}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    });
    if (!res.ok) return;
    // Optimistically refresh media item reactions
    const existing = item.reactions || [];
    const updatedReactions = REACTION_EMOJIS.map((e) => {
      const curr = existing.find((r) => r.emoji === e) || {
        emoji: e,
        count: 0,
        reacted_by_me: false,
        users: [],
      };
      if (e !== emoji) return curr;
      if (curr.reacted_by_me) {
        return {
          ...curr,
          count: Math.max(0, curr.count - 1),
          reacted_by_me: false,
          users: curr.users.filter((u) => u.id !== currentUser.id),
        };
      }
      return {
        ...curr,
        count: curr.count + 1,
        reacted_by_me: true,
        users: [
          ...curr.users,
          { id: currentUser.id, display_name: currentUser.display_name },
        ],
      };
    });
    onItemUpdated({ ...item, reactions: updatedReactions });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/media/${item.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      const data = (await res.json()) as {
        comment?: MediaComment;
        error?: string;
      };
      if (!res.ok || !data.comment) {
        showToast(data.error || "Could not post comment.", "error");
        return;
      }
      const nextComments = [...(item.comments || []), data.comment];
      onItemUpdated({
        ...item,
        comments: nextComments,
        comment_count: nextComments.length,
      });
      setCommentText("");
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (!res.ok) return;
    const nextComments = (item.comments || []).filter((c) => c.id !== commentId);
    onItemUpdated({
      ...item,
      comments: nextComments,
      comment_count: nextComments.length,
    });
  };

  const handleMoveToRecycleBin = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/media/${item.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not delete file.", "error");
        return;
      }
      showToast("Moved to Recycle Bin. You can restore it anytime.");
      setConfirmDeleteOpen(false);
      onItemDeleted(item.id);
    } finally {
      setDeleting(false);
    }
  };

  const exif = item.exif || {};

  return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[95] bg-[#1E1714]/92 backdrop-blur-md flex flex-col lg:flex-row"
      >
        {/* Top / Left Media Stage */}
        <div className="relative flex-1 flex flex-col min-h-[45vh] lg:min-h-0 overflow-hidden">
          {/* Top toolbar */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/50 to-transparent text-white z-20">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer"
                aria-label="Close viewer"
              >
                <X className="w-5 h-5" />
              </button>
              <span className="text-xs font-medium text-white/80">
                {activeIndex + 1} / {items.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {item.media_type === "image" && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))
                    }
                    className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold min-w-[44px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.min(4, +(z + 0.35).toFixed(2)))
                    }
                    className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                      title="Reset Zoom"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}

              <a
                href={item.download_url}
                download={item.original_filename}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#D97A88] hover:bg-[#C76876] text-white text-xs font-semibold shadow-md transition"
              >
                <Download className="w-3.5 h-3.5" />
                Download Original ({formatBytes(item.file_size)})
              </a>
            </div>
          </div>

          {/* Media Display */}
          <div className="flex-1 flex items-center justify-center p-4 overflow-auto relative">
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={() => onChangeActive(items[activeIndex - 1].id)}
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition cursor-pointer"
                aria-label="Previous memory"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {item.media_type === "image" ? (
              <div className="max-w-full max-h-full flex items-center justify-center overflow-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.original_url}
                  alt={item.caption || item.original_filename}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "center center",
                  }}
                  className="max-h-[78vh] max-w-full object-contain rounded-xl transition-transform duration-200 select-none"
                />
              </div>
            ) : (
              <video
                key={item.id}
                src={item.original_url}
                poster={item.preview_url}
                controls
                playsInline
                className="max-h-[78vh] max-w-full rounded-xl shadow-2xl bg-black"
              />
            )}

            {activeIndex < items.length - 1 && (
              <button
                type="button"
                onClick={() => onChangeActive(items[activeIndex + 1].id)}
                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition cursor-pointer"
                aria-label="Next memory"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>

        {/* Right Journal Sidebar */}
        <div className="w-full lg:w-[400px] bg-[#FDFBF7] border-t lg:border-t-0 lg:border-l border-[#EADFD3] flex flex-col max-h-[52vh] lg:max-h-full overflow-y-auto">
          <div className="p-5 space-y-5">
            {/* Uploader & Quick Actions */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  name={item.uploader_name || "Family"}
                  avatarUrl={item.uploader_avatar}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2D2420] truncate">
                    {item.uploader_name}
                  </p>
                  <p className="text-[11px] text-[#8C7B72]">
                    Uploaded{" "}
                    {new Date(item.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleFavourite}
                  className={`p-2 rounded-xl border transition cursor-pointer ${
                    item.is_favourite
                      ? "bg-[#FDF2F4] border-[#F1C9D0] text-[#D95B72]"
                      : "bg-white border-[#EAE0D5] text-[#6E5E55]"
                  }`}
                  title="Favourite memory"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      item.is_favourite ? "fill-[#D95B72]" : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMeta((v) => !v)}
                  className="p-2 rounded-xl bg-white border border-[#EAE0D5] text-[#6E5E55] hover:text-[#2D2420] cursor-pointer"
                  title="Edit caption & details"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="p-2 rounded-xl bg-white border border-[#EAE0D5] text-[#B8475A] hover:bg-[#FDF2F4] cursor-pointer"
                    title="Move to Recycle Bin"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Set as Trip Cover button */}
            {onSetTripCover && item.media_type === "image" && (
              <button
                type="button"
                onClick={() => void onSetTripCover(item.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#FAF5EE] hover:bg-[#F1E6D8] border border-[#E6D9CC] text-xs font-semibold text-[#5C4D45] transition cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#B85466]" />
                Use This Photo as Trip Cover
              </button>
            )}

            {/* Caption / Details or Edit Form */}
            {editingMeta ? (
              <form
                onSubmit={handleSaveMeta}
                className="space-y-3 rounded-2xl bg-[#FAF5EE] border border-[#E8DDD1] p-3.5"
              >
                <div>
                  <label className="text-[11px] font-semibold text-[#5C4D45]">
                    Caption
                  </label>
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a warm caption..."
                    className="mt-1 w-full rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#5C4D45]">
                    Story / Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write the memory behind this shot..."
                    className="mt-1 w-full rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-[#5C4D45]">
                      Location
                    </label>
                    <input
                      type="text"
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      placeholder="Place name"
                      className="mt-1 w-full rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#5C4D45]">
                      Date Taken
                    </label>
                    <input
                      type="date"
                      value={takenAt}
                      onChange={(e) => setTakenAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                {folders.length > 0 && (
                  <div>
                    <label className="text-[11px] font-semibold text-[#5C4D45]">
                      Subfolder
                    </label>
                    <select
                      value={folderId}
                      onChange={(e) => setFolderId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6D9CC] bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="">General Trip Album</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMeta(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#5C4D45] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMeta}
                    className="px-3.5 py-1.5 rounded-lg bg-[#D97A88] text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingMeta ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#2D2420]">
                  {item.caption || item.original_filename}
                </h3>
                {item.description && (
                  <p className="text-xs text-[#5C4D45] leading-relaxed">
                    {item.description}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#7A6B63]">
                  {item.location_name && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF5EE] border border-[#EAE0D5]">
                      <MapPin className="w-3 h-3 text-[#B85466]" />
                      {item.location_name}
                    </span>
                  )}
                  {item.taken_at && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF5EE] border border-[#EAE0D5]">
                      <Calendar className="w-3 h-3 text-[#5B8DB8]" />
                      {new Date(item.taken_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  )}
                  {item.folder_name && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF5EE] border border-[#EAE0D5]">
                      <FolderOpen className="w-3 h-3 text-[#5F856B]" />
                      {item.folder_name}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Original Quality & Technical Metadata */}
            <div className="rounded-2xl bg-[#F2F7F3] border border-[#C3DAC8] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#375942]">
                <ShieldCheck className="w-4 h-4" />
                Original Quality File Preserved
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#4B6353]">
                <div className="truncate">
                  <span className="opacity-70">File:</span>{" "}
                  {item.original_filename}
                </div>
                <div>
                  <span className="opacity-70">Size:</span>{" "}
                  {formatBytes(item.file_size)}
                </div>
                {item.width && item.height && (
                  <div>
                    <span className="opacity-70">Resolution:</span>{" "}
                    {item.width} × {item.height}
                  </div>
                )}
                {item.duration_seconds !== null && (
                  <div>
                    <span className="opacity-70">Duration:</span>{" "}
                    {formatDuration(item.duration_seconds)}
                  </div>
                )}
                {item.fps && (
                  <div>
                    <span className="opacity-70">Frame rate:</span> {item.fps} fps
                  </div>
                )}
                <div>
                  <span className="opacity-70">Format:</span> {item.mime_type}
                </div>
                {Boolean(exif.make || exif.model) && (
                  <div className="col-span-2 flex items-center gap-1 truncate">
                    <Camera className="w-3 h-3 shrink-0" />
                    <span>
                      {[exif.make, exif.model, exif.focalLength, exif.aperture]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Reactions */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#5C4D45]">
                Family Reactions
              </p>
              <div className="flex flex-wrap gap-2">
                {REACTION_EMOJIS.map((emoji) => {
                  const summary = item.reactions?.find((r) => r.emoji === emoji);
                  const count = summary?.count || 0;
                  const active = summary?.reacted_by_me || false;
                  const who = summary?.users.map((u) => u.display_name).join(", ");
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => void handleReaction(emoji)}
                      title={who ? `Reacted by: ${who}` : `React with ${emoji}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#FDF2F4] border-[#E59AA7] text-[#8F3A4A]"
                          : "bg-white border-[#EAE0D5] text-[#5C4D45] hover:bg-[#FAF5EE]"
                      }`}
                    >
                      <span>{emoji}</span>
                      {count > 0 && <span>{count}</span>}
                    </button>
                  );
                })}
              </div>
              {item.reactions?.some((r) => r.count > 0) && (
                <div className="text-[11px] text-[#8C7B72] space-y-0.5">
                  {item.reactions
                    .filter((r) => r.count > 0)
                    .map((r) => (
                      <p key={r.emoji}>
                        {r.emoji}{" "}
                        {r.users.map((u) => u.display_name).join(", ")}
                      </p>
                    ))}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="space-y-3 pt-2 border-t border-[#EDE2D6]">
              <p className="text-xs font-semibold text-[#5C4D45]">
                Comments ({item.comments?.length || 0})
              </p>

              <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                {(!item.comments || item.comments.length === 0) && (
                  <p className="text-xs text-[#9C8B82] italic">
                    Leave the first family note on this memory...
                  </p>
                )}
                {item.comments?.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-white border border-[#EDE2D6] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#2D2420]">
                        {c.user_name}
                      </span>
                      {(currentUser.role === "admin" ||
                        c.user_id === currentUser.id) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteComment(c.id)}
                          className="text-[10px] text-[#9C8B82] hover:text-[#B8475A] cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[#5C4D45] leading-relaxed">{c.content}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a sweet memory or comment..."
                  className="flex-1 rounded-xl border border-[#E6D9CC] bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#D97A88] hover:bg-[#C76876] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Move memory to Recycle Bin?"
          description="This photo or video will be moved to the Recycle Bin where you can restore it or permanently delete it later."
          confirmLabel="Move to Recycle Bin"
          loading={deleting}
          onConfirm={() => void handleMoveToRecycleBin()}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      </motion.div>
  );
}

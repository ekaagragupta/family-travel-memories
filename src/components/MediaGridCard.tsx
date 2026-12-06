"use client";

import { motion } from "framer-motion";
import {
  Check,
  Download,
  Film,
  Heart,
  MessageCircle,
  Play,
} from "lucide-react";
import { formatDuration } from "@/lib/format";
import type { MediaItem } from "@/lib/types";
import { UserAvatar } from "./AppShell";

interface MediaGridCardProps {
  item: MediaItem;
  selectable?: boolean;
  selected?: boolean;
  showTripBadge?: boolean;
  onSelectToggle?: (id: string) => void;
  onOpen: (item: MediaItem) => void;
  onToggleFavourite?: (item: MediaItem) => void;
}

export function MediaGridCard({
  item,
  selectable = false,
  selected = false,
  showTripBadge = false,
  onSelectToggle,
  onOpen,
  onToggleFavourite,
}: MediaGridCardProps) {
  const totalReactions =
    item.reactions?.reduce((acc, r) => acc + r.count, 0) ?? 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`group relative rounded-2xl bg-white border p-2 transition polaroid-shadow cursor-pointer ${
        selected
          ? "border-[#D97A88] ring-2 ring-[#D97A88]/40"
          : "border-[#EADFD3] hover:border-[#D9C7B6]"
      }`}
      onClick={() => {
        if (selectable && onSelectToggle) {
          onSelectToggle(item.id);
        } else {
          onOpen(item);
        }
      }}
    >
      {/* Thumbnail Preview (separate from untouched original!) */}
      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#FAF5EE]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.preview_url}
          alt={item.caption || item.original_filename}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
        />

        {/* Video badge */}
        {item.media_type === "video" && (
          <>
            <div className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition">
              <div className="w-11 h-11 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center shadow-md">
                <Play className="w-5 h-5 text-[#2D2420] fill-[#2D2420] ml-0.5" />
              </div>
            </div>
            <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-white text-[11px] font-semibold">
              <Film className="w-3 h-3" />
              {item.duration_seconds
                ? formatDuration(item.duration_seconds)
                : "Video"}
            </div>
          </>
        )}

        {/* Multi-select checkbox */}
        {(selectable || selected) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectToggle?.(item.id);
            }}
            className={`absolute top-2 left-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition cursor-pointer ${
              selected
                ? "bg-[#D97A88] border-[#D97A88] text-white"
                : "bg-white/85 border-[#8C7B72]/60 text-transparent hover:border-[#D97A88]"
            }`}
            aria-label="Select memory"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Quick actions top right */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition">
          {onToggleFavourite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavourite(item);
              }}
              title={item.is_favourite ? "Unfavourite" : "Favourite"}
              className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center hover:scale-110 transition cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${
                  item.is_favourite
                    ? "text-[#D95B72] fill-[#D95B72]"
                    : "text-[#6E5E55]"
                }`}
              />
            </button>
          )}
          <a
            href={item.download_url}
            download={item.original_filename}
            onClick={(e) => e.stopPropagation()}
            title="Download untouched original file"
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center hover:scale-110 transition text-[#476E53]"
          >
            <Download className="w-4 h-4" />
          </a>
        </div>

        {item.is_favourite && (
          <div className="sm:group-hover:hidden absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow-xs">
            <Heart className="w-3.5 h-3.5 text-[#D95B72] fill-[#D95B72]" />
          </div>
        )}
      </div>

      {/* Caption & Uploader */}
      <div className="px-1.5 pt-2.5 pb-1 space-y-1.5">
        {showTripBadge && item.trip_title && (
          <p className="text-[11px] font-semibold text-[#B85466] truncate">
            {item.trip_title}
          </p>
        )}
        <p className="text-xs font-medium text-[#2D2420] line-clamp-1">
          {item.caption || item.original_filename}
        </p>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#8C7B72]">
          <div className="flex items-center gap-1.5 min-w-0">
            <UserAvatar
              name={item.uploader_name || "Family"}
              avatarUrl={item.uploader_avatar}
              size="sm"
            />
            <span className="truncate">{item.uploader_name}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {totalReactions > 0 && <span>❤️ {totalReactions}</span>}
            {(item.comment_count ?? 0) > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <MessageCircle className="w-3 h-3" />
                {item.comment_count}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

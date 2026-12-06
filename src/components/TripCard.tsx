"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Calendar, Camera, Film, Heart, MapPin, Users } from "lucide-react";
import { TRIP_THEMES, formatDateRange } from "@/lib/format";
import type { Trip } from "@/lib/types";
import { VintageCameraDoodle, WashiTapeStrip } from "./TravelDoodles";

interface TripCardProps {
  trip: Trip;
  onToggleFavourite?: (trip: Trip) => void;
}

export function TripCard({ trip, onToggleFavourite }: TripCardProps) {
  const theme = TRIP_THEMES[trip.theme_color] || TRIP_THEMES.blush;

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group relative rounded-[26px] bg-white border border-[#EADFD3] p-3.5 polaroid-shadow flex flex-col"
    >
      {/* Cute Washi Tape */}
      <WashiTapeStrip
        color={trip.theme_color}
        className="absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2 z-10"
      />

      {/* Cover Photo Area */}
      <Link
        href={`/trips/${trip.id}`}
        className={`relative block aspect-[4/3] rounded-[18px] overflow-hidden ${theme.bg} border ${theme.border}`}
      >
        {trip.cover_preview_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={trip.cover_preview_url}
            alt={trip.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            <VintageCameraDoodle className="w-14 h-14 mb-2 opacity-85" />
            <span className="font-hand text-xl text-[#7A5B40]">
              Ready for memories!
            </span>
          </div>
        )}

        {/* Media count overlay */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-xs text-[11px] font-semibold text-[#2D2420] shadow-xs">
            <Camera className="w-3 h-3 text-[#B85466]" />
            {trip.photo_count ?? 0}
          </span>
          {(trip.video_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-xs text-[11px] font-semibold text-[#2D2420] shadow-xs">
              <Film className="w-3 h-3 text-[#46749B]" />
              {trip.video_count}
            </span>
          )}
        </div>
      </Link>

      {/* Favourite Button */}
      {onToggleFavourite && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavourite(trip);
          }}
          title={trip.is_favourite ? "Unfavourite trip" : "Favourite trip"}
          className="absolute top-6 right-6 z-10 w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center hover:scale-110 transition cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              trip.is_favourite
                ? "text-[#D95B72] fill-[#D95B72]"
                : "text-[#8C7B72]"
            }`}
          />
        </button>
      )}

      {/* Details */}
      <div className="pt-3.5 px-1.5 pb-1 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${theme.badge}`}
          >
            <MapPin className="w-3 h-3" />
            {trip.destination}
          </span>
        </div>

        <Link
          href={`/trips/${trip.id}`}
          className="font-display text-lg font-semibold text-[#2D2420] group-hover:text-[#B85466] transition line-clamp-1 mt-1"
        >
          {trip.title}
        </Link>

        <p className="text-xs text-[#8C7B72] flex items-center gap-1.5 mt-1">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>{formatDateRange(trip.start_date, trip.end_date)}</span>
        </p>

        {trip.description && (
          <p className="text-xs text-[#6E5E55] mt-2 line-clamp-2 leading-relaxed">
            {trip.description}
          </p>
        )}

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-[#F3ECE1]">
          <div className="flex items-center gap-1 text-[11px] text-[#7A6B63] truncate">
            <Users className="w-3.5 h-3.5 shrink-0 text-[#9C8B82]" />
            <span className="truncate">
              {trip.participants.length > 0
                ? trip.participants.join(", ")
                : "Family"}
            </span>
          </div>
          <Link
            href={`/trips/${trip.id}`}
            className="text-xs font-semibold text-[#B85466] hover:underline shrink-0"
          >
            Open Album →
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

import type { TripThemeColor } from "./types";

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins % 60).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatDateRange(start: string, end: string): string {
  if (!start) return "";
  const s = new Date(`${start}T00:00:00`);
  const e = end ? new Date(`${end}T00:00:00`) : s;
  if (Number.isNaN(s.getTime())) return start;

  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  };
  if (start === end || !end) {
    return s.toLocaleDateString("en-US", opts);
  }
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${e.getDate()}, ${e.getFullYear()}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    return `${s.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${e.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${e.getFullYear()}`;
  }
  return `${s.toLocaleDateString("en-US", opts)} – ${e.toLocaleDateString("en-US", opts)}`;
}

export function formatRelativeTimeAgo(dateIso: string): string {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? "s" : ""} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years > 1 ? "s" : ""} ago`;
}

export const TRIP_THEMES: Record<
  TripThemeColor,
  {
    label: string;
    bg: string;
    soft: string;
    border: string;
    accent: string;
    badge: string;
    dot: string;
  }
> = {
  blush: {
    label: "Blush Rose",
    bg: "bg-[#FDF2F4]",
    soft: "bg-[#F8E1E5]",
    border: "border-[#F1C9D0]",
    accent: "text-[#B85466]",
    badge: "bg-[#F8E1E5] text-[#8F3A4A]",
    dot: "#E59AA7",
  },
  sage: {
    label: "Sage Meadow",
    bg: "bg-[#F2F7F3]",
    soft: "bg-[#DCEADF]",
    border: "border-[#C3DAC8]",
    accent: "text-[#476E53]",
    badge: "bg-[#DCEADF] text-[#375942]",
    dot: "#7FA98C",
  },
  lavender: {
    label: "Lavender Mist",
    bg: "bg-[#F6F3FB]",
    soft: "bg-[#E7DFF5]",
    border: "border-[#D3C6EB]",
    accent: "text-[#6B5494]",
    badge: "bg-[#E7DFF5] text-[#533D7A]",
    dot: "#9B87C4",
  },
  sky: {
    label: "Sky Breeze",
    bg: "bg-[#F1F7FC]",
    soft: "bg-[#D9EAF7]",
    border: "border-[#BDD9EE]",
    accent: "text-[#46749B]",
    badge: "bg-[#D9EAF7] text-[#355D80]",
    dot: "#7AAAD1",
  },
  cream: {
    label: "Warm Kraft",
    bg: "bg-[#FAF5EE]",
    soft: "bg-[#EFE3D2]",
    border: "border-[#DFCCB4]",
    accent: "text-[#7A5B40]",
    badge: "bg-[#EFE3D2] text-[#634832]",
    dot: "#C29E79",
  },
};

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Clock,
  Compass,
  FolderHeart,
  Heart,
  Home,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { Family, UserProfile } from "@/lib/types";
import { CreateTripModal } from "./CreateTripModal";
import { useToast } from "./ToastContext";

interface AppShellProps {
  user: UserProfile;
  family: Family | null;
  children: React.ReactNode;
  onTripCreated?: (tripId: string) => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/trips", label: "All Trips", icon: FolderHeart },
  { href: "/timeline", label: "Timeline", icon: Clock },
  { href: "/map", label: "Travel Map", icon: MapPin },
  { href: "/favourites", label: "Favourites", icon: Heart },
  { href: "/recently-added", label: "Recently Added", icon: Sparkles },
  { href: "/family", label: "Family", icon: Users },
];

export function UserAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm"
      ? "w-7 h-7 text-xs"
      : size === "lg"
        ? "w-14 h-14 text-lg"
        : "w-9 h-9 text-sm";

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className={`${dims} rounded-full object-cover border border-[#E8DAD0] shrink-0`}
      />
    );
  }

  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`${dims} rounded-full bg-gradient-to-br from-[#F8E1E5] via-[#E7DFF5] to-[#D9EAF7] border border-[#E5D7CE] flex items-center justify-center font-semibold text-[#5C4D45] shrink-0`}
    >
      {initials || "F"}
    </div>
  );
}

export function AppShell({
  user,
  family,
  children,
  onTripCreated,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    showToast("Signed out safely.", "info");
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FDFBF7]/88 border-b border-[#EDE2D6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F8E1E5] to-[#DCEAF7] border border-[#E8D8CC] flex items-center justify-center shadow-xs group-hover:rotate-[-6deg] transition">
              <Compass className="w-5 h-5 text-[#B85466]" />
            </div>
            <div>
              <span className="font-display text-lg font-semibold text-[#2D2420] block leading-none">
                Little World
              </span>
              <span className="text-[11px] text-[#8C7B72] font-medium block mt-0.5 truncate max-w-[140px]">
                {family?.name || "Family Memories"}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-[#F8E1E5]/75 text-[#8F3A4A]"
                      : "text-[#5C4D45] hover:bg-[#F3ECE1]/70 hover:text-[#2D2420]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97A88] hover:bg-[#C76876] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Trip
            </button>

            <Link
              href="/recycle-bin"
              title="Recycle Bin"
              className={`p-2 rounded-xl transition ${
                pathname.startsWith("/recycle-bin")
                  ? "bg-[#F8E1E5]/80 text-[#8F3A4A]"
                  : "text-[#6E5E55] hover:bg-[#F3ECE1]"
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </Link>

            <Link
              href="/settings"
              title="Settings"
              className={`p-2 rounded-xl transition ${
                pathname.startsWith("/settings")
                  ? "bg-[#DCEADF]/80 text-[#375942]"
                  : "text-[#6E5E55] hover:bg-[#F3ECE1]"
              }`}
            >
              <Settings className="w-4 h-4" />
            </Link>

            <Link
              href="/settings"
              className="hidden md:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#FAF5EE] border border-[#E8DDD1] hover:border-[#D9C7B6] transition"
            >
              <UserAvatar name={user.display_name} avatarUrl={user.avatar_url} size="sm" />
              <span className="text-xs font-semibold text-[#2D2420] max-w-[100px] truncate">
                {user.display_name}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="hidden md:inline-flex p-2 rounded-xl text-[#8C7B72] hover:text-[#B8475A] hover:bg-[#FBE5E8]/60 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-[#FAF5EE] border border-[#E8DDD1] text-[#2D2420] cursor-pointer"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden border-t border-[#EDE2D6] bg-[#FDFBF7] px-4 py-3 space-y-1 overflow-hidden"
            >
              {[
                ...NAV_ITEMS,
                { href: "/recycle-bin", label: "Recycle Bin", icon: Trash2 },
                { href: "/settings", label: "Settings", icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? "bg-[#F8E1E5]/80 text-[#8F3A4A]"
                        : "text-[#5C4D45] hover:bg-[#F3ECE1]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setCreateOpen(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D97A88] text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" /> Create New Trip
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF5EE] border border-[#E8DDD1] text-sm font-medium text-[#5C4D45]"
                >
                  Sign Out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#EDE2D6] bg-[#FAF5EE]/70 py-7 mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8C7B72]">
          <p className="flex items-center gap-1.5">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-[#D97A88] fill-[#D97A88]" />
            <span>
              for {family?.name || "our family"} — Original photos &amp; videos
              preserved forever
            </span>
          </p>
          <div className="flex items-center gap-4">
            <Link href="/trips" className="hover:text-[#2D2420]">
              Trips
            </Link>
            <Link href="/map" className="hover:text-[#2D2420]">
              Map
            </Link>
            <Link href="/timeline" className="hover:text-[#2D2420]">
              Timeline
            </Link>
            <Link href="/settings" className="hover:text-[#2D2420]">
              Settings
            </Link>
          </div>
        </div>
      </footer>

      <CreateTripModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={(tripId) => {
          setCreateOpen(false);
          if (onTripCreated) {
            onTripCreated(tripId);
          } else {
            router.push(`/trips/${tripId}`);
          }
        }}
      />
    </div>
  );
}

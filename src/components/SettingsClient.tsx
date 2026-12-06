"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Database,
  HardDrive,
  Lock,
  MapPin,
  Save,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { DashboardStats, Family, UserProfile } from "@/lib/types";
import { AppShell, UserAvatar } from "./AppShell";
import { useToast } from "./ToastContext";

interface SettingsClientProps {
  user: UserProfile;
  family: Family | null;
  stats: DashboardStats;
  storageProvider: "local" | "supabase";
  supabaseConfigured: boolean;
}

export function SettingsClient({
  user: initialUser,
  family: initialFamily,
  stats,
  storageProvider,
  supabaseConfigured,
}: SettingsClientProps) {
  const { showToast } = useToast();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [user, setUser] = useState<UserProfile>(initialUser);
  const [familyName, setFamilyName] = useState(initialFamily?.name || "");
  const [displayName, setDisplayName] = useState(initialUser.display_name);
  const [bio, setBio] = useState(initialUser.bio || "");
  const [favoriteDestination, setFavoriteDestination] = useState(
    initialUser.favorite_destination || ""
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFamily, setSavingFamily] = useState(false);

  const handleAvatarUpload = async (file: File) => {
    const form = new FormData();
    form.append("avatar", file);
    const res = await fetch("/api/auth/me", { method: "PATCH", body: form });
    const data = (await res.json()) as { avatar_url?: string; error?: string };
    if (res.ok && data.avatar_url) {
      setUser((prev) => ({ ...prev, avatar_url: data.avatar_url! }));
      showToast("Profile picture updated!");
    } else {
      showToast(data.error || "Could not upload avatar.", "error");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          bio,
          favorite_destination: favoriteDestination,
          ...(newPassword
            ? { current_password: currentPassword, new_password: newPassword }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        showToast(data.error || "Could not update profile.", "error");
        return;
      }
      setUser(data.user);
      setCurrentPassword("");
      setNewPassword("");
      showToast("Profile settings saved!");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveFamilyName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFamily(true);
    try {
      const res = await fetch("/api/family", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: familyName }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to update family name.", "error");
        return;
      }
      showToast("Family workspace name updated!");
    } finally {
      setSavingFamily(false);
    }
  };

  return (
    <AppShell
      user={user}
      family={initialFamily ? { ...initialFamily, name: familyName } : null}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#476E53]">
            <Settings className="w-3.5 h-3.5" />
            Account, Statistics &amp; Storage
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
            Family Diary Settings
          </h1>
        </div>

        {/* Detailed Trip & Storage Statistics */}
        <section className="rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#2D2420] flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-[#B85466]" />
            Family Travel Statistics &amp; Storage
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl bg-[#FDF2F4] border border-[#F1C9D0] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {stats.total_trips}
              </p>
              <p className="text-xs text-[#7A4B55]">Total Trips</p>
            </div>
            <div className="rounded-2xl bg-[#F2F7F3] border border-[#C3DAC8] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {stats.countries_count}
              </p>
              <p className="text-xs text-[#375942]">Countries Visited</p>
            </div>
            <div className="rounded-2xl bg-[#F1F7FC] border border-[#BDD9EE] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {stats.cities_count || stats.total_destinations}
              </p>
              <p className="text-xs text-[#355D80]">Cities &amp; Places</p>
            </div>
            <div className="rounded-2xl bg-[#FAF5EE] border border-[#DFCCB4] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {stats.total_photos}
              </p>
              <p className="text-xs text-[#7A5B40]">Original Photos</p>
            </div>
            <div className="rounded-2xl bg-[#F6F3FB] border border-[#D3C6EB] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {stats.total_videos}
              </p>
              <p className="text-xs text-[#533D7A]">Original Videos</p>
            </div>
            <div className="rounded-2xl bg-[#EFF7F1] border border-[#C3DAC8] p-4">
              <p className="font-display text-2xl font-semibold text-[#2D2420]">
                {formatBytes(stats.total_storage_bytes)}
              </p>
              <p className="text-xs text-[#375942]">Storage Used</p>
            </div>
          </div>

          {stats.top_destinations.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-semibold text-[#5C4D45] mb-2">
                Most Frequently Visited Destinations
              </p>
              <div className="flex flex-wrap gap-2">
                {stats.top_destinations.map((d) => (
                  <span
                    key={d.destination}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF5EE] border border-[#E6D9CC] text-xs font-semibold text-[#2D2420]"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#B85466]" />
                    {d.destination} ({d.count}x)
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Profile Form */}
          <section className="lg:col-span-7 rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2D2420] flex items-center gap-2">
                <User className="w-5 h-5 text-[#B85466]" />
                Your Profile
              </h2>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF5EE] border border-[#E6D9CC] text-[#5C4D45] capitalize">
                Role: {user.role}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <UserAvatar
                name={user.display_name}
                avatarUrl={user.avatar_url}
                size="lg"
              />
              <div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAvatarUpload(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF5EE] hover:bg-[#EFE4D4] border border-[#E6D9CC] text-xs font-semibold text-[#2D2420] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#B85466]" />
                  Change Profile Picture
                </button>
                <p className="text-[11px] text-[#8C7B72] mt-1">{user.email}</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1">
                  Favorite Travel Destination
                </label>
                <input
                  type="text"
                  value={favoriteDestination}
                  onChange={(e) => setFavoriteDestination(e.target.value)}
                  placeholder="e.g. Kashmir, Italy, Manali"
                  className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1">
                  Short Family Bio
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Official family photographer & sunset chaser..."
                  className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="pt-2 border-t border-[#F3ECE1] space-y-3">
                <p className="text-xs font-semibold text-[#5C4D45] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Change Password (optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2 text-xs"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (6+ chars)"
                    className="rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97A88] hover:bg-[#C76876] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </section>

          {/* Family & Storage Backend Info */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#2D2420]">
                Family Workspace
              </h2>
              <form onSubmit={handleSaveFamilyName} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1">
                    Family Diary Title
                  </label>
                  <input
                    type="text"
                    value={familyName}
                    disabled={user.role !== "admin"}
                    onChange={(e) => setFamilyName(e.target.value)}
                    className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3.5 py-2.5 text-sm disabled:opacity-70"
                  />
                </div>
                {user.role === "admin" ? (
                  <button
                    type="submit"
                    disabled={savingFamily}
                    className="px-4 py-2 rounded-xl bg-[#5F856B] hover:bg-[#4D7058] text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingFamily ? "Updating..." : "Update Family Name"}
                  </button>
                ) : (
                  <p className="text-[11px] text-[#8C7B72]">
                    Only family admins can rename the workspace.
                  </p>
                )}
              </form>
            </section>

            <section className="rounded-[28px] bg-[#F2F7F3] border border-[#C3DAC8] p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#2F593B] flex items-center gap-2">
                <Database className="w-5 h-5" />
                Private Original-Quality Storage
              </h2>
              <p className="text-xs text-[#375942] leading-relaxed">
                Active Storage Provider:{" "}
                <strong className="uppercase">{storageProvider}</strong>{" "}
                {storageProvider === "local"
                  ? "(Private SQLite + Local Object Store with HMAC-signed URLs)"
                  : "(Supabase PostgreSQL + Private Storage Buckets)"}
              </p>
              <div className="rounded-xl bg-white/80 border border-[#C3DAC8] p-3 text-[11px] text-[#375942] space-y-1">
                <p className="font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Zero-Loss Guarantee
                </p>
                <p>
                  Every uploaded file is written byte-for-byte into the private{" "}
                  <code>originals/</code> store with SHA-256 verification.
                  Thumbnails are generated separately in <code>previews/</code>.
                </p>
              </div>
              {!supabaseConfigured && (
                <p className="text-[11px] text-[#4B6353]">
                  Want to connect cloud Supabase PostgreSQL &amp; Storage later?
                  Run <code>supabase/migrations/001_init.sql</code> and set the
                  keys in <code>.env.local</code> (see <code>.env.example</code>
                  ).
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

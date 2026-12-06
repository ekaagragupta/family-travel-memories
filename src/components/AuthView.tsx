"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Heart, Lock, Mail, Plane, Sparkles, User, Users } from "lucide-react";
import { PaperPlaneDoodle, PassportStampBadge, VintageCameraDoodle } from "./TravelDoodles";
import { useToast } from "./ToastContext";

interface AuthViewProps {
  onSuccess: () => void;
  inviteToken?: string;
  inviteFamilyName?: string;
  inviteEmail?: string;
}

export function AuthView({
  onSuccess,
  inviteToken,
  inviteFamilyName,
  inviteEmail,
}: AuthViewProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"login" | "register">(
    inviteToken ? "register" : "login"
  );
  const [email, setEmail] = useState(inviteEmail || "");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [favoriteDestination, setFavoriteDestination] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              email,
              password,
              displayName,
              familyName,
              favoriteDestination,
              inviteToken,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Authentication failed", "error");
        return;
      }
      showToast(
        mode === "login"
          ? "Welcome back to your family travel diary!"
          : "Welcome! Your family travel diary is ready ❤️"
      );
      onSuccess();
    } catch {
      showToast("Something went wrong. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      {/* Soft pastel background blobs */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#F8E1E5]/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#DCEADF]/60 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 right-1/4 w-72 h-72 rounded-full bg-[#E7DFF5]/50 blur-3xl" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Story Panel */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-6 space-y-6 text-center lg:text-left px-2"
        >
          <div className="flex items-center justify-center lg:justify-start gap-3">
            <PassportStampBadge text="PRIVATE FAMILY DIARY" subtext="ORIGINAL QUALITY" />
            <PaperPlaneDoodle className="w-24 h-12" />
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#2D2420] leading-[1.15]">
            Our Little World of Memories <span className="text-[#D97A88]">❤️</span>
          </h1>
          <p className="font-hand text-2xl sm:text-3xl text-[#7A5B40]">
            Every journey has a story. Let&apos;s keep ours forever.
          </p>
          <p className="text-sm sm:text-base text-[#5C4D45] leading-relaxed max-w-lg mx-auto lg:mx-0">
            A cozy, private digital scrapbook for your whole family. Upload photos
            and videos in <strong>100% untouched original quality</strong>, organize
            every trip into day-by-day folders, pin adventures on your family map,
            and download complete albums anytime.
          </p>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto lg:mx-0 pt-2">
            <div className="rounded-2xl bg-white/80 border border-[#EDE2D6] p-3.5 text-center shadow-xs">
              <VintageCameraDoodle className="w-9 h-9 mx-auto mb-1" />
              <p className="text-xs font-semibold text-[#2D2420]">Zero Compression</p>
              <p className="text-[11px] text-[#8C7B72]">Original EXIF &amp; 4K</p>
            </div>
            <div className="rounded-2xl bg-white/80 border border-[#EDE2D6] p-3.5 text-center shadow-xs">
              <div className="w-9 h-9 mx-auto mb-1 rounded-xl bg-[#DCEADF] flex items-center justify-center text-[#476E53]">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#2D2420]">Private Family</p>
              <p className="text-[11px] text-[#8C7B72]">Invite-only space</p>
            </div>
            <div className="rounded-2xl bg-white/80 border border-[#EDE2D6] p-3.5 text-center shadow-xs">
              <div className="w-9 h-9 mx-auto mb-1 rounded-xl bg-[#D9EAF7] flex items-center justify-center text-[#46749B]">
                <Plane className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#2D2420]">Trip Albums</p>
              <p className="text-[11px] text-[#8C7B72]">ZIP backup anytime</p>
            </div>
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="lg:col-span-6"
        >
          <div className="rounded-[28px] bg-white/95 border border-[#EADFD3] p-6 sm:p-8 scrapbook-shadow">
            {inviteToken && inviteFamilyName && (
              <div className="mb-5 rounded-2xl bg-[#EFF7F1] border border-[#C3DAC8] p-4 flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-[#476E53] shrink-0" />
                <div className="text-sm text-[#2F593B]">
                  You&apos;ve been invited to join{" "}
                  <strong className="font-semibold">{inviteFamilyName}</strong>!
                  Create your member account below to view and share trips.
                </div>
              </div>
            )}

            <div className="flex rounded-2xl bg-[#FAF5EE] p-1 border border-[#EDE2D6] mb-6">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-[#2D2420] shadow-xs"
                    : "text-[#7A6B63] hover:text-[#2D2420]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  mode === "register"
                    ? "bg-white text-[#2D2420] shadow-xs"
                    : "text-[#7A6B63] hover:text-[#2D2420]"
                }`}
              >
                {inviteToken ? "Accept Invite" : "Start Family Diary"}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                      Your Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Mom, Aarav, Grandma"
                        className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                      />
                    </div>
                  </div>

                  {!inviteToken && (
                    <div>
                      <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                        Family Name
                      </label>
                      <div className="relative">
                        <Heart className="w-4 h-4 text-[#D97A88] absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          required
                          value={familyName}
                          onChange={(e) => setFamilyName(e.target.value)}
                          placeholder="e.g. The Sharma Family"
                          className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@family.com"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>
              </div>

              {mode === "register" && (
                <div>
                  <label className="block text-xs font-semibold text-[#5C4D45] mb-1.5">
                    Dream or Favorite Destination (optional)
                  </label>
                  <input
                    type="text"
                    value={favoriteDestination}
                    onChange={(e) => setFavoriteDestination(e.target.value)}
                    placeholder="e.g. Kashmir, Swiss Alps, Goa Beaches"
                    className="w-full rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#D97A88] to-[#C86A78] text-white font-semibold text-sm shadow-md hover:shadow-lg hover:brightness-105 transition cursor-pointer disabled:opacity-60 mt-2"
              >
                {loading
                  ? "Opening diary..."
                  : mode === "login"
                    ? "Open Family Diary"
                    : inviteToken
                      ? "Join Family Travel Diary"
                      : "Create Family Travel Diary"}
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

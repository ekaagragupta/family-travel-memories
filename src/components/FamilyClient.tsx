"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Link2,
  Mail,
  MapPin,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { Family, Invitation, UserProfile, UserRole } from "@/lib/types";
import { AppShell, UserAvatar } from "./AppShell";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./ToastContext";

interface FamilyClientProps {
  user: UserProfile;
  family: Family | null;
  initialMembers: UserProfile[];
  initialInvitations: Invitation[];
}

export function FamilyClient({
  user,
  family,
  initialMembers,
  initialInvitations,
}: FamilyClientProps) {
  const { showToast } = useToast();
  const [members, setMembers] = useState<UserProfile[]>(initialMembers);
  const [invitations, setInvitations] =
    useState<Invitation[]>(initialInvitations);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("member");
  const [creating, setCreating] = useState(false);
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<UserProfile | null>(null);
  const [mountTimeMs] = useState(() => Date.now());

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/family/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = (await res.json()) as {
        invitation?: Invitation;
        inviteUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.invitation) {
        showToast(data.error || "Could not create invitation.", "error");
        return;
      }
      setInvitations((prev) => [data.invitation!, ...prev]);
      setLatestInviteUrl(data.inviteUrl || null);
      setInviteEmail("");
      showToast("Family invitation link created! Share it with them ❤️");
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async (token: string, id: string) => {
    const url = `${window.location.origin}/invite/${token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    showToast("Invitation link copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleRevokeInvite = async (id: string) => {
    const res = await fetch(`/api/family/invitations/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setInvitations((prev) => prev.filter((i) => i.id !== id));
      showToast("Invitation revoked.");
    }
  };

  const handleToggleRole = async (member: UserProfile) => {
    const nextRole: UserRole = member.role === "admin" ? "member" : "admin";
    const res = await fetch(`/api/family/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m))
      );
      showToast(`${member.display_name} is now a family ${nextRole}.`);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    const res = await fetch(`/api/family/members/${memberToRemove.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== memberToRemove.id));
      showToast(`${memberToRemove.display_name} removed from family.`);
    }
    setMemberToRemove(null);
  };

  return (
    <AppShell user={user} family={family}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B85466]">
            <Users className="w-3.5 h-3.5" />
            Private Family Circle
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2420] mt-1">
            {family?.name || "Our Family"} Members
          </h1>
          <p className="text-sm text-[#6E5E55] mt-1">
            Invite parents, siblings, grandparents, and relatives so everyone can
            upload, comment, and download original memories together.
          </p>
        </div>

        {/* Invite Form */}
        <section className="rounded-[28px] bg-gradient-to-br from-[#FDF2F4] via-white to-[#EFF7F1] border border-[#EADFD3] p-6 scrapbook-shadow space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#F8E1E5] text-[#B85466] flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#2D2420]">
                Invite a Family Member
              </h2>
              <p className="text-xs text-[#6E5E55]">
                Generate a private invitation link to send via WhatsApp,
                iMessage, or email.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSendInvite}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-[#9C8B82] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="family.member@example.com"
                className="w-full rounded-xl border border-[#E6D9CC] bg-white pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
              />
            </div>

            {user.role === "admin" && (
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UserRole)}
                className="rounded-xl border border-[#E6D9CC] bg-white px-3.5 py-2.5 text-sm font-medium text-[#5C4D45]"
              >
                <option value="member">Family Member</option>
                <option value="admin">Family Admin</option>
              </select>
            )}

            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97A88] hover:bg-[#C76876] text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Link2 className="w-4 h-4" />
              {creating ? "Creating..." : "Create Invite Link"}
            </button>
          </form>

          {latestInviteUrl && (
            <div className="rounded-2xl bg-[#EFF7F1] border border-[#C3DAC8] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-[#2F593B] truncate">
                <strong>Share this private link:</strong>{" "}
                <span className="font-mono">{latestInviteUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(latestInviteUrl);
                  showToast("Invite link copied!");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#C3DAC8] text-xs font-semibold text-[#2F593B] shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Link
              </button>
            </div>
          )}
        </section>

        {/* Member Profiles */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {members.map((member) => (
            <div
              key={member.id}
              className="rounded-[24px] bg-white border border-[#EADFD3] p-5 scrapbook-shadow flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start gap-3.5">
                <UserAvatar
                  name={member.display_name}
                  avatarUrl={member.avatar_url}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-lg font-semibold text-[#2D2420] truncate">
                      {member.display_name}
                    </h3>
                    {member.role === "admin" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F8E1E5] text-[#8F3A4A] text-[10px] font-bold uppercase">
                        <Crown className="w-3 h-3" /> Admin
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCEADF] text-[#375942] text-[10px] font-bold uppercase">
                        Member
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#8C7B72] truncate">
                    {member.email}
                  </p>
                  {member.favorite_destination && (
                    <p className="text-xs text-[#5C4D45] mt-1.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#B85466]" />
                      Loves: {member.favorite_destination}
                    </p>
                  )}
                  {member.bio && (
                    <p className="text-xs text-[#6E5E55] mt-1.5 italic">
                      &ldquo;{member.bio}&rdquo;
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#F3ECE1] flex items-center justify-between text-xs text-[#7A6B63]">
                <span>
                  {member.upload_count ?? 0} uploads ·{" "}
                  {formatBytes(member.storage_bytes ?? 0)}
                </span>

                {user.role === "admin" && member.id !== user.id && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleRole(member)}
                      title={
                        member.role === "admin"
                          ? "Change to Member"
                          : "Make Family Admin"
                      }
                      className="p-1.5 rounded-lg hover:bg-[#FAF5EE] text-[#5C4D45] cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(member)}
                      title="Remove member"
                      className="p-1.5 rounded-lg hover:bg-[#FBE5E8] text-[#B8475A] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </section>

        {/* Pending & Accepted Invitations */}
        {invitations.length > 0 && (
          <section className="rounded-[28px] bg-white border border-[#EADFD3] p-6 scrapbook-shadow space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2D2420]">
              Family Invitations ({invitations.length})
            </h2>
            <div className="space-y-2.5">
              {invitations.map((inv) => {
                const accepted = Boolean(inv.accepted_at);
                const expired =
                  !accepted && new Date(inv.expires_at).getTime() < mountTimeMs;
                return (
                  <div
                    key={inv.id}
                    className="rounded-2xl bg-[#FAF5EE] border border-[#EDE2D6] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#2D2420]">
                        {inv.email}{" "}
                        <span className="text-xs font-normal text-[#8C7B72]">
                          ({inv.role})
                        </span>
                      </p>
                      <p className="text-xs text-[#8C7B72]">
                        Invited by {inv.invited_by_name || "Family"} ·{" "}
                        {accepted
                          ? "Joined ✓"
                          : expired
                            ? "Expired"
                            : "Waiting to join"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!accepted && !expired && (
                        <button
                          type="button"
                          onClick={() => void copyLink(inv.token, inv.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6D9CC] text-xs font-semibold text-[#5C4D45] cursor-pointer"
                        >
                          {copiedId === inv.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#476E53]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy Link
                            </>
                          )}
                        </button>
                      )}
                      {(user.role === "admin" ||
                        inv.invited_by === user.id) && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv.id)}
                          className="p-1.5 rounded-xl hover:bg-[#FBE5E8] text-[#B8475A] cursor-pointer"
                          title="Revoke invitation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title={`Remove ${memberToRemove?.display_name}?`}
        description="They will no longer be able to access your private family travel diary."
        confirmLabel="Remove Member"
        onConfirm={() => void handleRemoveMember()}
        onCancel={() => setMemberToRemove(null)}
      />
    </AppShell>
  );
}

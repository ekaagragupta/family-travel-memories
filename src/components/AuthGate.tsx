"use client";

import { useRouter } from "next/navigation";
import { AuthView } from "./AuthView";

export function AuthGate({
  inviteToken,
  inviteFamilyName,
  inviteEmail,
}: {
  inviteToken?: string;
  inviteFamilyName?: string;
  inviteEmail?: string;
}) {
  const router = useRouter();
  return (
    <AuthView
      inviteToken={inviteToken}
      inviteFamilyName={inviteFamilyName}
      inviteEmail={inviteEmail}
      onSuccess={() => {
        router.push("/");
        router.refresh();
      }}
    />
  );
}

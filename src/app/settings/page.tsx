import { getSessionUser } from "@/lib/auth";
import { STORAGE_PROVIDER, isSupabaseConfigured } from "@/lib/config";
import { getDashboardStats, getFamilyById } from "@/lib/queries";
import { AuthGate } from "@/components/AuthGate";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) return <AuthGate />;

  const [family, stats] = await Promise.all([
    getFamilyById(user.family_id),
    getDashboardStats(user.family_id),
  ]);

  return (
    <SettingsClient
      user={user}
      family={family}
      stats={stats}
      storageProvider={STORAGE_PROVIDER}
      supabaseConfigured={isSupabaseConfigured()}
    />
  );
}

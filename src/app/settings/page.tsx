import { requirePageAuth } from "@/lib/auth/page-guard";
import { SettingsView } from "@/components/SettingsView";

export default async function SettingsPage() {
  await requirePageAuth("/settings");
  return <SettingsView />;
}

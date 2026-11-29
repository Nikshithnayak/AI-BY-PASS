import { requirePageAuth } from "@/lib/auth/page-guard";
import { QueueView } from "@/components/QueueView";

export default async function JobsPage() {
  await requirePageAuth("/jobs");
  return <QueueView />;
}

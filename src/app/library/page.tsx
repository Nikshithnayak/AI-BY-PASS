import { requirePageAuth } from "@/lib/auth/page-guard";
import { ArchiveView } from "@/components/ArchiveView";

export default async function LibraryPage() {
  await requirePageAuth("/library");
  return <ArchiveView />;
}

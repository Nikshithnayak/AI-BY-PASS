import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("ai-video-cleaner");

export default function AiVideoCleanerPage() {
  return <ToolHubPage slug="ai-video-cleaner" />;
}

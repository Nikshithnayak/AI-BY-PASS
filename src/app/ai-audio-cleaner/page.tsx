import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("ai-audio-cleaner");

export default function AiAudioCleanerPage() {
  return <ToolHubPage slug="ai-audio-cleaner" />;
}

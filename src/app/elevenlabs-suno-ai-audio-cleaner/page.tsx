import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("elevenlabs-suno-ai-audio-cleaner");

export default function ElevenLabsSunoAudioCleanerPage() {
  return <ToolHubPage slug="elevenlabs-suno-ai-audio-cleaner" />;
}

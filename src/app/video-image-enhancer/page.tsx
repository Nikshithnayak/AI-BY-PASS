import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("video-image-enhancer");

export default function VideoImageEnhancerPage() {
  return <ToolHubPage slug="video-image-enhancer" />;
}

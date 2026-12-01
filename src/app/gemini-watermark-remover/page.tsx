import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("gemini-watermark-remover");

export default function GeminiWatermarkRemoverPage() {
  return <ToolHubPage slug="gemini-watermark-remover" />;
}

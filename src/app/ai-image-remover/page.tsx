import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("ai-image-remover");

export default function AiImageRemoverPage() {
  return <ToolHubPage slug="ai-image-remover" />;
}

import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("chatgpt-claude-invisible-watermark-remover");

export default function ChatGptClaudeTextCleanerPage() {
  return <ToolHubPage slug="chatgpt-claude-invisible-watermark-remover" />;
}

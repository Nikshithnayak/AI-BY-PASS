import { getToolHubMetadata, ToolHubPage } from "@/components/ToolHubPage";

export const metadata = getToolHubMetadata("media-converter");

export default function MediaConverterPage() {
  return <ToolHubPage slug="media-converter" />;
}

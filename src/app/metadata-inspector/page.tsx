import { permanentRedirect } from "next/navigation";

export default function MetadataInspectorRedirectPage() {
  permanentRedirect("/tools/metadata-inspector");
}

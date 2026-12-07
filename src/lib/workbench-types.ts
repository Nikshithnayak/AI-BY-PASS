export interface MediaVersionItem {
  id: string;
  versionNumber: number;
  label: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string | null;
  metadataStripped: boolean;
  provenanceStatus: string;
  createdAt: string;
}

export interface MediaAssetItem {
  id: string;
  originalName: string;
  mediaType: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  fps: number | null;
  codec: string | null;
  hasAudio: boolean | null;
  createdAt: string;
  versions: MediaVersionItem[];
  provenanceRecords: Array<{ status: string; manifestPresent: boolean }>;
  metadataReports: Array<{ riskLevel: string }>;
}

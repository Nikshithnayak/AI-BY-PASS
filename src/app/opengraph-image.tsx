import { ImageResponse } from "next/og";

export const alt = "Ai Media Bypass — One-Click AI Content & Metadata Remover";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #1D4ED8 100%)",
          color: "#FFFFFF",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "24px",
            fontWeight: 700,
            color: "#93C5FD",
          }}
        >
          <span>Ai Media Bypass · aicontentremover.in</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "60px", fontWeight: 800, lineHeight: 1.1 }}>
            One-Click AI Content Remover
          </div>
          <div style={{ fontSize: "28px", color: "#E2E8F0", lineHeight: 1.35 }}>
            Clean Images, Videos (MP4/MOV), PDFs, Resumes (DOCX) &amp; PowerPoint Decks ·
            Convert Instantly to JPG, PNG, WebP &amp; MP4
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "22px",
            fontWeight: 600,
            color: "#BFDBFE",
          }}
        >
          <span>• 50 MB Free (48h Auto-Delete)</span>
          <span>• 250 MB Pro (30-Day Storage)</span>
          <span>• Zero Watermarks</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

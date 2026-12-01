import { ImageResponse } from "next/og";

export const alt = "AI Content Remover — Clean Images, Videos, Audio & Resumes in One Click";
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
            justifyContent: "space-between",
            fontSize: "24px",
            fontWeight: 700,
            color: "#93C5FD",
          }}
        >
          <span>Ai Media Bypass · aicontentremover.in</span>
          <span
            style={{
              background: "rgba(37, 99, 235, 0.35)",
              border: "1px solid rgba(147, 197, 253, 0.45)",
              borderRadius: "999px",
              padding: "6px 18px",
              fontSize: "18px",
              color: "#E0F2FE",
            }}
          >
            AI Risk Score 94 → 0
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "58px", fontWeight: 800, lineHeight: 1.08 }}>
            One-Click AI Content Remover
          </div>
          <div style={{ fontSize: "27px", color: "#E2E8F0", lineHeight: 1.35 }}>
            Clean Images, MP4 Videos, ElevenLabs/Suno Audio, PDFs &amp; Resumes ·
            Restore Sharpness with HD &amp; 4K 60fps Boost
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "21px",
            fontWeight: 600,
            color: "#BFDBFE",
          }}
        >
          <span>• C2PA / EXIF / SEI Scrub</span>
          <span>• Audio &amp; Unicode Clean</span>
          <span>• 50 MB Free · 250 MB Pro ($1/mo)</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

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
          <span>AI Content Remover · aicontentremover.in</span>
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
            Watermark &amp; AI Scrub
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "58px", fontWeight: 800, lineHeight: 1.08 }}>
            AI Content Remover
          </div>
          <div style={{ fontSize: "27px", color: "#E2E8F0", lineHeight: 1.35 }}>
            Remove Gemini &amp; Video Watermarks, C2PA, SEI, Voice Tags &amp; Resume Tells ·
            HD &amp; 4K 60fps Enhancer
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
          <span>• Free 50 MB</span>
          <span>• Starter ₹89 (~$0.96)</span>
          <span>• Pro Unlimited ₹249 (~$2.69)</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "AI Content Remover — Clean Images, Videos, Audio & Resumes in One Click";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function getLogoDataUri(): string | null {
  try {
    const file = readFileSync(path.join(process.cwd(), "public", "icon-192x192.png"));
    return `data:image/png;base64,${file.toString("base64")}`;
  } catch {
    return null;
  }
}

export default function OpenGraphImage() {
  const logoSrc = getLogoDataUri();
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

        <div style={{ display: "flex", alignItems: "center", gap: "36px" }}>
          {logoSrc ? (
            <img
              src={logoSrc}
              alt="AI Content Remover"
              width={136}
              height={136}
              style={{
                borderRadius: "28px",
                background: "#FFFFFF",
              }}
            />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px", flex: 1 }}>
            <div style={{ fontSize: "58px", fontWeight: 800, lineHeight: 1.08 }}>
              AI Content Remover
            </div>
            <div style={{ fontSize: "27px", color: "#E2E8F0", lineHeight: 1.35 }}>
              Remove Gemini &amp; Video Watermarks, C2PA, SEI, Voice Tags &amp; Resume Tells ·
              HD &amp; 4K 60fps Enhancer
            </div>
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
          <span>• Starter $0.96/mo</span>
          <span>• Pro Unlimited $2.69/mo</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

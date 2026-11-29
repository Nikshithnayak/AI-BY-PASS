import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ai Media Bypass — Media Inspection & Optimization Workbench",
  description:
    "Inspect EXIF, GPS, AI workflow chunks, and C2PA manifests. Scrub metadata, optimize images, and transcode videos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F4F6F9] text-[#0F172A] antialiased selection:bg-[#2563EB]/15 selection:text-[#0F172A]">
        {children}
      </body>
    </html>
  );
}

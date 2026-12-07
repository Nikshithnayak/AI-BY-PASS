import type { Metadata } from "next";
import Link from "next/link";
import { TechnicalGuideLayout } from "@/components/TechnicalGuideLayout";
import { TECHNICAL_GUIDES } from "@/lib/seo";

const SLUG = "strip-ai-video-metadata-ffmpeg";
const GUIDE = TECHNICAL_GUIDES.find((g) => g.slug === SLUG)!;

export const metadata: Metadata = {
  title: GUIDE.metaTitle,
  description: GUIDE.metaDescription,
  alternates: { canonical: `/guides/${SLUG}` },
  openGraph: {
    title: `${GUIDE.metaTitle} | AI Content Remover`,
    description: GUIDE.metaDescription,
    url: `/guides/${SLUG}`,
    type: "article",
  },
};

export default function StripAiVideoMetadataFfmpegGuidePage() {
  return (
    <TechnicalGuideLayout
      slug={SLUG}
      breadcrumbLabel="Strip AI Video Metadata & FFmpeg Tags"
      title={GUIDE.title}
      description={GUIDE.metaDescription}
      publishedAt={GUIDE.publishedAt}
      updatedAt={GUIDE.updatedAt}
      summary={
        <>
          MP4, MOV, and WebM videos store generator names, GPS coordinates, and FFmpeg{" "}
          <code className="font-mono-tabular">Lavf</code> muxer strings inside ISO BMFF container
          boxes (<code className="font-mono-tabular">udta</code>,{" "}
          <code className="font-mono-tabular">meta</code>,{" "}
          <code className="font-mono-tabular">uuid</code>) AND compressed video{" "}
          <strong>H.264/HEVC SEI NAL units</strong>. Slice header/tail atoms locally first in our{" "}
          <Link href="/tools/video-metadata-checker" className="font-semibold text-[#2563EB] hover:underline">
            MP4 &amp; WebM Metadata Checker
          </Link>{" "}
          before running clean video re-encoding.
        </>
      }
      tableTitle="ISO BMFF Container Boxes & Bitstream SEI Layers in MP4/MOV Clips"
      tableColumns={["Layer", "Box / NAL Location", "Example AI / Encoder Payload", "Cleaning Command Strategy"]}
      tableRows={[
        [
          "Container udta / ilst",
          "moov → udta → meta → ilst",
          "Lavf60.16.100, Sora, Runway, creation_time",
          "-map_metadata -1 -map_chapters -1 -fflags +bitexact",
        ],
        [
          "C2PA Video Boxes",
          "uuid / c2pa / jumb atoms",
          "Signed JUMBF provenance manifest for Sora / Firefly video",
          "Fresh H.264/HEVC mux without custom uuid containers",
        ],
        [
          "QuickTime GPS Atoms",
          "com.apple.quicktime.location.ISO6709",
          "Exact capture lat/long & camera device identifier",
          "Drop QuickTime keys and non-A/V data streams (-dn -sn)",
        ],
        [
          "Elementary Stream SEI",
          "H.264 NAL type 6 / HEVC 39-40",
          "x264 encoder settings & user_data_unregistered payloads",
          "Bitstream filter_units + clean frame/AAC re-encoding",
        ],
      ]}
      sections={[
        {
          heading: "1. Why '-c copy -map_metadata -1' Still Leaves Traces Behind",
          paragraphs: [
            <>
              Running <code className="font-mono-tabular">ffmpeg -i input.mp4 -map_metadata -1 -c copy out.mp4</code>{" "}
              strips high-level container keys while blindly copying the elementary H.264/HEVC video
              packets—along with embedded{" "}
              <code className="font-mono-tabular">SEI user_data_unregistered</code> NAL units inside
              keyframe chunks—and still tags the output container with{" "}
              <code className="font-mono-tabular">Lavf</code> unless{" "}
              <code className="font-mono-tabular">-flags +bitexact</code> and clean muxer mapping are
              enforced.
            </>,
            <>
              Even better, you can scan the first and last 512 KB of any large MP4 or WebM file
              completely offline in milliseconds via{" "}
              <Link href="/tools/video-metadata-checker" className="font-semibold text-[#2563EB] hover:underline">
                Free Video Header &amp; Atom Checker
              </Link>{" "}
              (or inspect photos + videos together on{" "}
              <Link href="/metadata-inspector" className="font-semibold text-[#2563EB] hover:underline">
                Free C2PA Metadata Inspector
              </Link>
              ).
            </>,
          ],
        },
        {
          heading: "2. Cross-Converting Videos & Corner Badges Without Re-Adding Muxer Tags",
          paragraphs: [
            <>
              When converting MOV/WebM renders to MP4—or converting static AI PNG images into Reels
              MP4 clips—combining container stripping, H.264 SEI removal, optional corner delogo, and
              AAC audio normalization yields clean deliverables ready for social uploads.
            </>,
            <>
              Try it right now inside{" "}
              <Link href="/media-converter" className="font-semibold text-[#2563EB] hover:underline">
                Clean &amp; Convert AI Images &amp; Video
              </Link>{" "}
              or scrub Sora/Veo corner badges cleanly in our{" "}
              <Link href="/ai-video-cleaner" className="font-semibold text-[#2563EB] hover:underline">
                Video AI &amp; SEI Cleaner
              </Link>
              .
            </>,
          ],
        },
      ]}
      limitsBody={
        <>
          Container atom purging and H.264/HEVC SEI bitstream filtering remove all inspectable muxer,
          GPS, C2PA, and frame user-data strings. Imperceptible temporal video watermarks spanning pixel
          motion frames cannot be undone by header stripping alone.
        </>
      }
      relatedLinks={[
        { href: "/tools/video-metadata-checker", label: "Scan MP4/MOV Atoms Offline" },
        { href: "/ai-video-cleaner", label: "Strip Video SEI & Corner Logos" },
        { href: "/guides/strip-c2pa-exif-ai-metadata", label: "Compare Image vs Video Containers" },
      ]}
      primaryCta={{
        href: "/media-converter",
        label: "Clean & Convert AI Videos Free",
      }}
    />
  );
}

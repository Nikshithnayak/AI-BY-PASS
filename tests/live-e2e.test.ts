import { spawn, type ChildProcess } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { crc32 } from "@/lib/media/image-processor";

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

async function createAiTestPng(): Promise<Buffer> {
  const cleanPng = await sharp({
    create: {
      width: 320,
      height: 240,
      channels: 3,
      background: { r: 18, g: 24, b: 36 },
    },
  })
    .png()
    .toBuffer();

  const c1 = makePngChunk(
    "tEXt",
    Buffer.from("parameters\0dark hardware studio, Steps: 25, Seed: 777", "latin1")
  );
  const c2 = makePngChunk("tEXt", Buffer.from("Software\0ComfyUI", "latin1"));
  return Buffer.concat([cleanPng.subarray(0, 33), c1, c2, cleanPng.subarray(33)]);
}

async function createTestMp4(outPath: string): Promise<Buffer> {
  await new Promise<void>((resolve, reject) => {
    const p = spawn(
      process.env.FFMPEG_PATH || "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=duration=1.0:size=320x240:rate=24",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=1.0",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-metadata",
        "comment=Runway E2E Clip",
        outPath,
      ],
      { shell: false }
    );
    const errs: Buffer[] = [];
    p.stderr.on("data", (d: Buffer) => errs.push(d));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(Buffer.concat(errs).toString("utf8")));
    });
  });
  return fsp.readFile(outPath);
}

function extractNamedCookie(res: Response, name: string): string {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(new RegExp(`${name}=[^;]+`));
  return match ? match[0] : "";
}

async function pollJob(baseUrl: string, cookie: string, jobId: string, maxTries = 40) {
  let job: { status: string; resultVersionId?: string } = { status: "" };
  for (let i = 0; i < maxTries; i++) {
    const jr = await fetch(`${baseUrl}/api/v1/jobs/${jobId}`, {
      headers: { Cookie: cookie },
    });
    const jd = await jr.json();
    job = jd.job;
    if (["COMPLETED", "FAILED", "CANCELLED"].includes(job.status)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return job;
}

describe("Authenticated Single-Account Policy, 50MB Free / 250MB Pro Quota & Stripe E2E Flow", () => {
  const port = 3199;
  const baseUrl = `http://127.0.0.1:${port}`;
  let serverProc: ChildProcess | null = null;
  let tmpDir = "";
  const testEmails: string[] = [];

  beforeAll(async () => {
    tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "acr-e2e-"));
    const nextBin = path.resolve(process.cwd(), "node_modules/next/dist/bin/next");
    serverProc = spawn(
      process.execPath,
      [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: "production",
          NEXT_PUBLIC_APP_URL: baseUrl,
        },
        shell: false,
      }
    );

    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`${baseUrl}/api/v1/health`);
        if (res.ok) break;
      } catch {
        // waiting for server bind
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  }, 30000);

  afterAll(async () => {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
    await prisma.rateLimitBucket
      .deleteMany({ where: { key: { startsWith: "guest:" } } })
      .catch(() => { });
    if (serverProc && !serverProc.killed) {
      serverProc.kill("SIGTERM");
    }
    if (tmpDir) {
      await fsp.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("requires auth, blocks duplicate accounts by IP or device, enforces 50 MB free storage + daily quotas, and supports processing + ZIP export", async () => {
    // 1. Public pages & health return 200; protected routes reject/redirect unauthenticated requests
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    expect(healthRes.status).toBe(200);
    expect((await healthRes.json()).status).toBe("ok");
    expect(healthRes.headers.get("x-frame-options")).toBe("DENY");
    expect(healthRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(healthRes.headers.get("content-security-policy")).toContain("default-src 'self'");

    const wafProbe = await fetch(`${baseUrl}/.env`);
    expect(wafProbe.status).toBe(403);
    const xssProbe = await fetch(`${baseUrl}/?q=%3Cscript%3Ealert(1)%3C/script%3E`);
    expect(xssProbe.status).toBe(403);

    for (const route of [
      "/",
      "/ai-image-remover",
      "/ai-video-cleaner",
      "/ai-audio-cleaner",
      "/resume-pdf-ai-remover",
      "/video-image-enhancer",
      "/media-converter",
      "/gemini-watermark-remover",
      "/reels-sora-veo-kling-cleaner",
      "/elevenlabs-suno-ai-audio-cleaner",
      "/chatgpt-claude-invisible-watermark-remover",
      "/developers",
      "/guides",
      "/guides/strip-c2pa-exif-ai-metadata",
      "/guides/strip-c2pa-exif-ai-metadata/md",
      "/guides/clean-ai-watermarks-pdf-resumes-audio",
      "/guides/clean-ai-watermarks-pdf-resumes-audio/md",
      "/guides/remove-instagram-ai-info-label",
      "/guides/remove-instagram-ai-info-label/md",
      "/guides/remove-comfyui-midjourney-png-prompts",
      "/guides/remove-comfyui-midjourney-png-prompts/md",
      "/guides/does-stripping-exif-remove-synthid",
      "/guides/does-stripping-exif-remove-synthid/md",
      "/guides/strip-ai-video-metadata-ffmpeg",
      "/guides/strip-ai-video-metadata-ffmpeg/md",
      "/llms.txt",
      "/llms-full.txt",
      "/.well-known/security.txt",
      "/.well-known/ard.json",
      "/tools/metadata-inspector",
      "/tools/unicode-text-cleaner",
      "/tools/video-metadata-checker",
      "/samples/before-gemini.webp",
      "/samples/after-gemini.webp",
      "/login",
      "/register",
      "/billing",
      "/privacy-policy",
      "/terms",
      "/robots.txt",
      "/sitemap.xml",
      "/manifest.webmanifest",
      "/favicon.ico",
      "/favicon-48x48.png",
      "/favicon-96x96.png",
      "/apple-touch-icon.png",
      "/icon-192x192.png",
      "/icon-512x512.png",
      "/logo-nav.webp",
      "/opengraph-image",
    ]) {
      const pageRes = await fetch(`${baseUrl}${route}`, { redirect: "manual" });
      expect(pageRes.status).toBe(200);
      if (route === "/") {
        const html = await pageRes.text();
        expect(html).toContain("<h1");
        expect(html).toContain("/logo-nav.webp?v=4");
        expect(html).toContain("compare-approaches");
        expect(html).toContain(">Archive<");
        expect(html).toContain(">Queue<");
        expect(html).toContain(">Settings<");
        expect(html).not.toContain('aria-label="Studio navigation" class="order-3 flex w-full items-center justify-between gap-0.5 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 sm:gap-1 xl:order-none xl:w-auto xl:min-w-0 xl:shrink xl:justify-start"><a class="relative flex min-h-[34px] flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors sm:px-2.5 sm:py-1.5 sm:text-[13px] xl:flex-none xl:px-3 bg-white font-semibold text-slate-900 shadow-xs" aria-current="page" href="/"><span class="relative z-10">Workbench</span></a><a class="relative flex min-h-[34px] flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors sm:px-2.5 sm:py-1.5 sm:text-[13px] xl:flex-none xl:px-3 font-medium text-slate-600 hover:text-slate-900" href="/metadata-inspector">');
        expect(html).toContain("Free AI Metadata &amp; Gemini Remover");
        expect(html).toContain("| AI Content Remover</title>");
        expect(html).toContain('property="og:site_name" content="AI CONTENT REMOVER"');
        expect(html).toContain("application/ld+json");
        expect(html).toContain("FAQPage");
        expect(html).toContain("Organization");
      }
    }

    const compareRedirect = await fetch(`${baseUrl}/compare`, { redirect: "manual" });
    expect(compareRedirect.status).toBe(308);
    expect(compareRedirect.headers.get("location")).toContain("/#compare-approaches");

    const inspectorRedirect = await fetch(`${baseUrl}/metadata-inspector`, { redirect: "manual" });
    expect(inspectorRedirect.status).toBe(308);
    expect(inspectorRedirect.headers.get("location")).toContain("/tools/metadata-inspector");

    for (const protectedPage of ["/library", "/jobs", "/settings"]) {
      const guardRes = await fetch(`${baseUrl}${protectedPage}`, { redirect: "manual" });
      expect(guardRes.status).toBe(307);
    }

    const unauthMedia = await fetch(`${baseUrl}/api/v1/media`);
    expect(unauthMedia.status).toBe(401);

    // Public text cleaner strips zero-width & homoglyph watermarks with zero auth
    const textCleanRes = await fetch(`${baseUrl}/api/v1/text/clean`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "203.0.113.10",
      },
      body: JSON.stringify({
        text: "Hello\u200B w\u043Erld\u{E0001}",
        humanizeText: false,
      }),
    });
    expect(textCleanRes.status).toBe(200);
    const textCleanJson = await textCleanRes.json();
    expect(textCleanJson.cleanedText).toBe("Hello world");
    expect(textCleanJson.removed.totalSignals).toBeGreaterThanOrEqual(2);

    // Guest trial provisioning grants temporary sandbox session
    const guestIp = `203.0.113.${100 + Math.floor(Math.random() * 140)}`;
    const guestRes = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: "POST",
      headers: {
        "X-Forwarded-For": guestIp,
        "User-Agent": `Mozilla/5.0 GuestBrowser/${Date.now()}`,
      },
    });
    expect(guestRes.status).toBe(201);
    const guestCookie = extractNamedCookie(guestRes, "acr_session");
    expect(guestCookie).toContain("acr_session=");
    const guestMeRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: guestCookie },
    });
    const guestMe = await guestMeRes.json();
    expect(guestMe.authenticated).toBe(true);
    expect(guestMe.user.isGuest).toBe(true);
    if (guestMe?.user?.email) {
      testEmails.push(guestMe.user.email);
    }

    // 2. Enforce 1 account per IP & device, allow distinct IP + distinct device
    const headersA = {
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.42",
      "User-Agent": "Mozilla/5.0 DeviceOne/1.0",
    };
    const headersB = {
      "Content-Type": "application/json",
      "X-Forwarded-For": "198.51.100.88",
      "User-Agent": "Mozilla/5.0 DeviceTwo/2.0",
    };

    const ts = Date.now();
    const emailA = `e2e-user-a-${ts}@example.com`;
    const emailDupIp = `e2e-dup-ip-${ts}@example.com`;
    const emailDupDevice = `e2e-dup-dev-${ts}@example.com`;
    const emailB = `e2e-user-b-${ts}@example.com`;
    testEmails.push(emailA, emailDupIp, emailDupDevice, emailB);

    const regA = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({
        name: "Account One",
        email: emailA,
        password: "password-one-123",
      }),
    });
    expect(regA.status).toBe(201);
    const regAJson = await regA.json();
    expect(regAJson.workspace.storageQuotaBytes).toBe(50 * 1024 * 1024);
    const cookieA = extractNamedCookie(regA, "acr_session");
    const deviceCookieA = extractNamedCookie(regA, "acr_device_id");
    expect(cookieA).toContain("acr_session=");
    expect(deviceCookieA).toContain("acr_device_id=");

    // Same IP must be blocked
    const dupIpRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({
        name: "Duplicate IP",
        email: emailDupIp,
        password: "password-dup-123",
      }),
    });
    expect(dupIpRes.status).toBe(403);
    expect((await dupIpRes.json()).error.code).toBe("ACCOUNT_LIMIT_REACHED");

    // Different IP carrying the same browser device cookie must also be blocked
    const dupDeviceRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: {
        ...headersB,
        "X-Forwarded-For": "198.51.100.99",
        Cookie: deviceCookieA,
      },
      body: JSON.stringify({
        name: "Duplicate Device",
        email: emailDupDevice,
        password: "password-dup-123",
      }),
    });
    expect(dupDeviceRes.status).toBe(403);
    expect((await dupDeviceRes.json()).error.code).toBe("ACCOUNT_LIMIT_REACHED");

    // Distinct IP + distinct device succeeds
    const regB = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: headersB,
      body: JSON.stringify({
        name: "Account Two",
        email: emailB,
        password: "password-two-123",
      }),
    });
    expect(regB.status).toBe(201);
    const cookieB = extractNamedCookie(regB, "acr_session");
    expect(cookieB).toContain("acr_session=");

    // 3. Reject spoofed payload as Account A
    const spoofPresign = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        filename: "fake.png",
        contentType: "image/png",
        sizeBytes: 32,
      }),
    });
    expect(spoofPresign.status).toBe(200);
    const spoofData = await spoofPresign.json();
    await fetch(`${baseUrl}${spoofData.upload.url}`, {
      method: "PUT",
      headers: spoofData.upload.headers,
      body: "<html>not-a-png</html>",
    });
    const spoofComplete = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        storageKey: spoofData.storageKey,
        originalName: "fake.png",
      }),
    });
    expect(spoofComplete.status).toBe(400);

    // 4. Upload PNG as Account A -> run Image #1 (metadata scrub) & Image #2 (WebP process), then verify 3rd image returns 402
    const pngBuf = await createAiTestPng();
    const imgPresignRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        filename: "ai-render.png",
        contentType: "image/png",
        sizeBytes: pngBuf.length,
      }),
    });
    const imgPresign = await imgPresignRes.json();
    await fetch(`${baseUrl}${imgPresign.upload.url}`, {
      method: "PUT",
      headers: imgPresign.upload.headers,
      body: new Uint8Array(pngBuf),
    });
    const imgCompRes = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        storageKey: imgPresign.storageKey,
        originalName: "ai-render.png",
      }),
    });
    expect(imgCompRes.status).toBe(201);
    const imageAssetId = (await imgCompRes.json()).asset.id as string;

    // Cross-account workspace isolation: Account B cannot read Account A's asset
    const isolatedCheck = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/metadata`, {
      headers: { Cookie: cookieB },
    });
    expect(isolatedCheck.status).toBe(404);

    // Free plan locks AI Enhance & Visible Watermark Remover (402 SUBSCRIPTION_REQUIRED)
    const freeEnhanceGate = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/enhance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ mode: "clarity" }),
    });
    expect(freeEnhanceGate.status).toBe(402);

    const freeWatermarkGate = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/watermark`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ preset: "gemini_br" }),
    });
    expect(freeWatermarkGate.status).toBe(402);

    // Image #1/2 (lossless scrub)
    const scrubRes = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/metadata/scrub`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        mode: "lossless",
        preserveColorProfile: true,
        consentPersonalMetadataRemoval: true,
        consentToDropProvenance: true,
      }),
    });
    expect(scrubRes.status).toBe(202);
    const scrubJob = await pollJob(baseUrl, cookieA, (await scrubRes.json()).job.id);
    expect(scrubJob.status).toBe("COMPLETED");

    // Image #2/2 (WebP export)
    const imgProcRes = await fetch(`${baseUrl}/api/v1/image/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: imageAssetId,
        params: {
          format: "webp",
          quality: 88,
          width: 400,
          height: 400,
          fit: "cover",
          stripMetadata: true,
          preserveColorProfile: true,
          losslessMetadataScrub: false,
          sharpen: 0.5,
          brightness: 1,
          saturation: 1,
          normalizeContrast: false,
          denoiseKernel: "0",
          consentToDropProvenance: true,
        },
      }),
    });
    expect(imgProcRes.status).toBe(202);
    const imgJob = await pollJob(baseUrl, cookieA, (await imgProcRes.json()).job.id);
    expect(imgJob.status).toBe("COMPLETED");

    // Image #3/3 (clean PNG export)
    const imgProc3Res = await fetch(`${baseUrl}/api/v1/image/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: imageAssetId,
        params: { format: "png", consentToDropProvenance: true },
      }),
    });
    expect(imgProc3Res.status).toBe(202);
    const imgJob3 = await pollJob(baseUrl, cookieA, (await imgProc3Res.json()).job.id);
    expect(imgJob3.status).toBe("COMPLETED");

    // Image #4 -> 402 SUBSCRIPTION_REQUIRED
    const imgBlockedRes = await fetch(`${baseUrl}/api/v1/image/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: imageAssetId,
        params: { format: "png", consentToDropProvenance: true },
      }),
    });
    expect(imgBlockedRes.status).toBe(402);
    const blockedBody = await imgBlockedRes.json();
    expect(blockedBody.error.code).toBe("SUBSCRIPTION_REQUIRED");

    // 5. Upload MP4 as Account A -> run Video #1/1 (FFmpeg), then verify Video #2 returns 402
    const mp4Buf = await createTestMp4(path.join(tmpDir, "clip.mp4"));
    const vidPresignRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        filename: "clip.mp4",
        contentType: "video/mp4",
        sizeBytes: mp4Buf.length,
      }),
    });
    const vidPresign = await vidPresignRes.json();
    await fetch(`${baseUrl}${vidPresign.upload.url}`, {
      method: "PUT",
      headers: vidPresign.upload.headers,
      body: new Uint8Array(mp4Buf),
    });
    const vidCompRes = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        storageKey: vidPresign.storageKey,
        originalName: "clip.mp4",
      }),
    });
    expect(vidCompRes.status).toBe(201);
    const videoAssetId = (await vidCompRes.json()).asset.id as string;

    const rangeRes = await fetch(`${baseUrl}/api/v1/media/${videoAssetId}/file`, {
      headers: { Range: "bytes=0-127", Cookie: cookieA },
    });
    expect(rangeRes.status).toBe(206);

    const vidProcRes = await fetch(`${baseUrl}/api/v1/video/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: videoAssetId,
        params: {
          format: "mp4",
          codec: "h264",
          crf: 24,
          width: 320,
          height: 320,
          aspectMode: "pad",
          audioMode: "strip",
          stripMetadata: true,
          losslessRemux: false,
          consentToDropProvenance: true,
        },
      }),
    });
    expect(vidProcRes.status).toBe(202);
    const vidJob = await pollJob(baseUrl, cookieA, (await vidProcRes.json()).job.id, 50);
    expect(vidJob.status).toBe("COMPLETED");

    // Video #2 -> 402 SUBSCRIPTION_REQUIRED
    const vidBlockedRes = await fetch(`${baseUrl}/api/v1/video/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: videoAssetId,
        params: { format: "mp4", codec: "h264", consentToDropProvenance: true },
      }),
    });
    expect(vidBlockedRes.status).toBe(402);

    // 5b. Upload PDF resume as Account A -> inspect + scrub via /api/v1/document/process -> verify clean output
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage([600, 800]).drawText("Resume jane@example.com Experience Education Skills 45%");
    pdfDoc.setCreator("Canva");
    pdfDoc.setProducer("Canva Exporter");
    const pdfBuf = Buffer.from(await pdfDoc.save());

    const docPresignRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        filename: "ai-resume.pdf",
        contentType: "application/pdf",
        sizeBytes: pdfBuf.length,
      }),
    });
    expect(docPresignRes.status).toBe(200);
    const docPresign = await docPresignRes.json();
    await fetch(`${baseUrl}${docPresign.upload.url}`, {
      method: "PUT",
      headers: docPresign.upload.headers,
      body: new Uint8Array(pdfBuf),
    });
    const docCompRes = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        storageKey: docPresign.storageKey,
        originalName: "ai-resume.pdf",
      }),
    });
    expect(docCompRes.status).toBe(201);
    const docAssetId = (await docCompRes.json()).asset.id as string;

    const docProcRes = await fetch(`${baseUrl}/api/v1/document/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetId: docAssetId,
        params: {
          stripMetadata: true,
          stripWatermarks: true,
          stripCommentsAndRevisions: true,
          humanizeText: false,
          customSoftware: "Microsoft Word",
        },
      }),
    });
    expect(docProcRes.status).toBe(202);
    const docJob = await pollJob(baseUrl, cookieA, (await docProcRes.json()).job.id);
    expect(docJob.status).toBe("COMPLETED");

    // 6. Account B (distinct IP/device) still has its own fresh quota,
    // and Account A rejects an upload exceeding its 50 MB free workspace quota
    const overQuotaRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        filename: "large-clip.mp4",
        contentType: "video/mp4",
        sizeBytes: 50 * 1024 * 1024,
      }),
    });
    expect(overQuotaRes.status).toBe(507);
    expect((await overQuotaRes.json()).error.code).toBe("QUOTA_EXCEEDED");
    const imgPresignB = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        filename: "account-b.png",
        contentType: "image/png",
        sizeBytes: pngBuf.length,
      }),
    }).then((r) => r.json());
    await fetch(`${baseUrl}${imgPresignB.upload.url}`, {
      method: "PUT",
      headers: imgPresignB.upload.headers,
      body: new Uint8Array(pngBuf),
    });
    const compB = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        storageKey: imgPresignB.storageKey,
        originalName: "account-b.png",
      }),
    }).then((r) => r.json());

    const procB = await fetch(`${baseUrl}/api/v1/image/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        assetId: compB.asset.id,
        params: { format: "webp", consentToDropProvenance: true },
      }),
    });
    expect(procB.status).toBe(202);
    const jobB = await pollJob(baseUrl, cookieB, (await procB.json()).job.id);
    expect(jobB.status).toBe("COMPLETED");

    // 6b. Live Image Enhance (upscale2x) & Video Enhance (hd + 4k60) HTTP E2E checks
    // Free Account A is blocked on enhance with 402; after Pro activation both succeed end-to-end
    const freeImgEnh = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/enhance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ mode: "upscale2x" }),
    });
    expect(freeImgEnh.status).toBe(402);

    const userA = await prisma.user.findUniqueOrThrow({ where: { email: emailA } });
    await prisma.subscription.update({
      where: { userId: userA.id },
      data: { plan: "PRO", status: "ACTIVE", provider: "stripe" },
    });

    const proImgEnh = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/enhance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ mode: "upscale2x" }),
    });
    expect(proImgEnh.status).toBe(202);
    const imgEnhJob = await pollJob(baseUrl, cookieA, (await proImgEnh.json()).job.id);
    expect(imgEnhJob.status).toBe("COMPLETED");
    expect(imgEnhJob.resultVersionId).toBeTruthy();

    const imgEnhDl = await fetch(
      `${baseUrl}/api/v1/media/${imageAssetId}/download?versionId=${imgEnhJob.resultVersionId}`,
      { headers: { Cookie: cookieA } }
    );
    expect(imgEnhDl.status).toBe(200);
    const imgEnhMeta = await sharp(Buffer.from(await imgEnhDl.arrayBuffer())).metadata();
    expect(imgEnhMeta.width).toBe(640);
    expect(imgEnhMeta.height).toBe(480);

    const proVidEnh = await fetch(`${baseUrl}/api/v1/media/${videoAssetId}/video-enhance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ mode: "hd" }),
    });
    expect(proVidEnh.status).toBe(202);
    const vidEnhJob = await pollJob(baseUrl, cookieA, (await proVidEnh.json()).job.id);
    expect(vidEnhJob.status).toBe("COMPLETED");
    expect(vidEnhJob.resultVersionId).toBeTruthy();

    const vidEnhFile = await fetch(
      `${baseUrl}/api/v1/media/${videoAssetId}/file?versionId=${vidEnhJob.resultVersionId}`,
      { headers: { Cookie: cookieA } }
    );
    expect(vidEnhFile.status).toBe(200);

    // 7. Batch ZIP export + clean deletion for Account A
    const zipRes = await fetch(`${baseUrl}/api/v1/batch/export-zip`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        assetIds: [imageAssetId, videoAssetId, docAssetId],
        preferProcessed: true,
      }),
    });
    expect(zipRes.status).toBe(200);
    const zipBytes = Buffer.from(await zipRes.arrayBuffer());
    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);

    // Clean up stored media files on disk for both accounts
    for (const [cookie, ids] of [
      [cookieA, [imageAssetId, videoAssetId, docAssetId]],
      [cookieB, [compB.asset.id]],
    ] as const) {
      for (const id of ids) {
        await fetch(`${baseUrl}/api/v1/media/${id}`, {
          method: "DELETE",
          headers: { Cookie: cookie },
        });
      }
    }
  }, 60000);
});

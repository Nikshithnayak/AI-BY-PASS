import { spawn, type ChildProcess } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

describe("Live Auth-Free Workbench E2E Flow", () => {
  const port = 3199;
  const baseUrl = `http://127.0.0.1:${port}`;
  let serverProc: ChildProcess | null = null;
  let tmpDir = "";
  const createdIds: string[] = [];

  beforeAll(async () => {
    tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "amb-e2e-"));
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
    for (const id of createdIds) {
      await fetch(`${baseUrl}/api/v1/media/${id}`, { method: "DELETE" }).catch(
        () => {}
      );
    }
    if (serverProc && !serverProc.killed) {
      serverProc.kill("SIGTERM");
    }
    if (tmpDir) {
      await fsp.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads Workbench directly without auth, processes image & video, scrubs metadata, streams Range, and exports ZIP", async () => {
    // 1. Health & direct UI pages return 200 without auth redirects
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");

    for (const route of ["/", "/library", "/jobs", "/settings"]) {
      const pageRes = await fetch(`${baseUrl}${route}`, { redirect: "manual" });
      expect(pageRes.status).toBe(200);
    }

    // 2. Reject spoofed payload disguised as PNG
    const spoofPresign = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storageKey: spoofData.storageKey,
        originalName: "fake.png",
      }),
    });
    expect(spoofComplete.status).toBe(400);

    // 3. Upload real PNG with AI prompt metadata
    const pngBuf = await createAiTestPng();
    const imgPresignRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "ai-render.png",
        contentType: "image/png",
        sizeBytes: pngBuf.length,
      }),
    });
    expect(imgPresignRes.status).toBe(200);
    const imgPresign = await imgPresignRes.json();

    const imgPut = await fetch(`${baseUrl}${imgPresign.upload.url}`, {
      method: "PUT",
      headers: imgPresign.upload.headers,
      body: new Uint8Array(pngBuf),
    });
    expect(imgPut.status).toBe(200);

    const imgCompRes = await fetch(`${baseUrl}/api/v1/uploads/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storageKey: imgPresign.storageKey,
        originalName: "ai-render.png",
      }),
    });
    expect(imgCompRes.status).toBe(201);
    const imageAssetId = (await imgCompRes.json()).asset.id as string;
    createdIds.push(imageAssetId);

    // 4. Metadata inspection & consent-gated lossless scrub
    const metaBefore = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/metadata`);
    expect(metaBefore.status).toBe(200);
    const metaJson = await metaBefore.json();
    expect(metaJson.before.summary.aiTagCount).toBeGreaterThanOrEqual(2);

    const scrubRes = await fetch(`${baseUrl}/api/v1/media/${imageAssetId}/metadata/scrub`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "lossless",
        preserveColorProfile: true,
        consentPersonalMetadataRemoval: true,
        consentToDropProvenance: true,
      }),
    });
    expect(scrubRes.status).toBe(202);
    const scrubJobId = (await scrubRes.json()).job.id as string;

    let scrubJobStatus = "";
    for (let i = 0; i < 30; i++) {
      const jr = await fetch(`${baseUrl}/api/v1/jobs/${scrubJobId}`);
      const jd = await jr.json();
      scrubJobStatus = jd.job.status;
      if (["COMPLETED", "FAILED", "CANCELLED"].includes(scrubJobStatus)) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    expect(scrubJobStatus).toBe("COMPLETED");

    // 5. Image processing -> WebP 400x400
    const imgProcRes = await fetch(`${baseUrl}/api/v1/image/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
    const imgJobId = (await imgProcRes.json()).job.id as string;

    let imgJob: { status: string; resultVersionId?: string } = { status: "" };
    for (let i = 0; i < 30; i++) {
      const jr = await fetch(`${baseUrl}/api/v1/jobs/${imgJobId}`);
      const jd = await jr.json();
      imgJob = jd.job;
      if (["COMPLETED", "FAILED", "CANCELLED"].includes(imgJob.status)) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    expect(imgJob.status).toBe("COMPLETED");
    expect(imgJob.resultVersionId).toBeTruthy();

    // 6. Upload MP4, test Range 206, and render FFmpeg output
    const mp4Buf = await createTestMp4(path.join(tmpDir, "clip.mp4"));
    const vidPresignRes = await fetch(`${baseUrl}/api/v1/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storageKey: vidPresign.storageKey,
        originalName: "clip.mp4",
      }),
    });
    expect(vidCompRes.status).toBe(201);
    const videoAssetId = (await vidCompRes.json()).asset.id as string;
    createdIds.push(videoAssetId);

    const rangeRes = await fetch(`${baseUrl}/api/v1/media/${videoAssetId}/file`, {
      headers: { Range: "bytes=0-127" },
    });
    expect(rangeRes.status).toBe(206);

    const vidProcRes = await fetch(`${baseUrl}/api/v1/video/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
    const vidJobId = (await vidProcRes.json()).job.id as string;

    let vidStatus = "";
    for (let i = 0; i < 50; i++) {
      const jr = await fetch(`${baseUrl}/api/v1/jobs/${vidJobId}`);
      const jd = await jr.json();
      vidStatus = jd.job.status;
      if (["COMPLETED", "FAILED", "CANCELLED"].includes(vidStatus)) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(vidStatus).toBe("COMPLETED");

    // 7. Batch ZIP export
    const zipRes = await fetch(`${baseUrl}/api/v1/batch/export-zip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assetIds: [imageAssetId, videoAssetId],
        preferProcessed: true,
      }),
    });
    expect(zipRes.status).toBe(200);
    const zipBytes = Buffer.from(await zipRes.arrayBuffer());
    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);
  }, 45000);
});

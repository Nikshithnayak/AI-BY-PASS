import { spawn } from "node:child_process";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

let cachedBinaries: { ffmpeg: boolean; ffprobe: boolean; expiresAt: number } | null = null;

async function checkBinary(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, ["-version"], { shell: false });
    proc.on("error", () => resolve(false));
    proc.on("close", (code) => resolve(code === 0));
  });
}

async function getBinaryStatus(): Promise<{ ffmpeg: boolean; ffprobe: boolean }> {
  const now = Date.now();
  if (cachedBinaries && now < cachedBinaries.expiresAt) {
    return { ffmpeg: cachedBinaries.ffmpeg, ffprobe: cachedBinaries.ffprobe };
  }
  const [ffmpeg, ffprobe] = await Promise.all([
    checkBinary(env.ffmpegPath),
    checkBinary(env.ffprobePath),
  ]);
  cachedBinaries = {
    ffmpeg,
    ffprobe,
    expiresAt: now + 60_000,
  };
  return { ffmpeg, ffprobe };
}

export async function GET() {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const { ffmpeg: ffmpegOk, ffprobe: ffprobeOk } = await getBinaryStatus();

  const healthy = dbOk && ffmpegOk && ffprobeOk;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      checks: {
        database: dbOk,
        storageDriver: env.storageDriver,
        ffmpeg: ffmpegOk,
        ffprobe: ffprobeOk,
        googleOAuthConfigured: env.googleOAuthEnabled,
      },
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}

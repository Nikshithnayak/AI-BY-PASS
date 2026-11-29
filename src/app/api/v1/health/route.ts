import { spawn } from "node:child_process";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

async function checkBinary(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, ["-version"], { shell: false });
    proc.on("error", () => resolve(false));
    proc.on("close", (code) => resolve(code === 0));
  });
}

export async function GET() {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const [ffmpegOk, ffprobeOk] = await Promise.all([
    checkBinary(env.ffmpegPath),
    checkBinary(env.ffprobePath),
  ]);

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

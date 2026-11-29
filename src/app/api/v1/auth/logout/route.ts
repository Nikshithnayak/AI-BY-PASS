import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  deleteSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value?.trim() || "";
  if (rawToken) {
    await deleteSessionByRawToken(rawToken);
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}

import { NextResponse } from "next/server";
import { getAuthContext, type AuthContext } from "./session";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export async function requireApiAuth(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthContext();
  return { ok: true, ctx };
}

import { NextResponse } from "next/server";
import { getOptionalAuthContext, type AuthContext } from "./session";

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
  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: apiError(
        401,
        "AUTH_REQUIRED",
        "Sign in or create an account to process and store media."
      ),
    };
  }
  return { ok: true, ctx };
}

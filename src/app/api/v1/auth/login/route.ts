import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/auth/api-guard";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSessionForUser,
  extractRequestClientMeta,
  setSessionCookie,
} from "@/lib/auth/session";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid login input"
    );
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        include: { workspace: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  if (!user || !user.passwordHash) {
    return apiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return apiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }

  const meta = extractRequestClientMeta(req);
  const session = await createSessionForUser(user.id, meta);
  const billing = await getBillingAndQuotaSummary(user.id);

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    workspace: user.memberships[0]?.workspace ?? null,
    billing,
  });
  setSessionCookie(res, session.rawToken, req);
  return res;
}

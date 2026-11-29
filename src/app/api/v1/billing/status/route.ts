import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/api-guard";
import { getBillingAndQuotaSummary } from "@/lib/billing/quota";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;
  const billing = await getBillingAndQuotaSummary(auth.ctx.user.id);
  return NextResponse.json({ billing });
}

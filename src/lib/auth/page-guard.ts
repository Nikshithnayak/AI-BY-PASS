import { redirect } from "next/navigation";
import { getOptionalAuthContext, type AuthContext } from "./session";

export async function requirePageAuth(nextPath = "/"): Promise<AuthContext> {
  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return ctx;
}

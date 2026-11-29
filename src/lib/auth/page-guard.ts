import { getAuthContext, type AuthContext } from "./session";

export async function requirePageAuth(): Promise<AuthContext> {
  return getAuthContext();
}

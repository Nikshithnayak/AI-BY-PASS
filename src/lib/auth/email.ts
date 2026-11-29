import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; mode: "console" | "resend" }> {
  if (env.emailProvider === "resend" && env.resendApiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      logger.error("email.resend_failed", { status: res.status, body });
      throw new Error("Failed to send transactional email via Resend");
    }
    return { delivered: true, mode: "resend" };
  }

  // In local/console mode, log safely to server stdout for developer verification.
  logger.info("email.console_delivery", {
    to: input.to,
    subject: input.subject,
    preview: input.text,
  });
  return { delivered: false, mode: "console" };
}

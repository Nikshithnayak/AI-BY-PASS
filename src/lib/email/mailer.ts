import nodemailer from "nodemailer";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; driver: "resend" | "smtp" | "console" }> {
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
      const body = await res.text().catch(() => "");
      throw new Error(`Resend API error (${res.status}): ${body.slice(0, 300)}`);
    }
    return { delivered: true, driver: "resend" };
  }

  if (env.emailProvider === "smtp" && env.smtpEnabled) {
    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
    await transporter.sendMail({
      from: env.emailFrom,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    return { delivered: true, driver: "smtp" };
  }

  logger.info("email.console_preview", {
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
  return { delivered: false, driver: "console" };
}

export async function issueEmailVerification(input: {
  userId: string;
  email: string;
  name: string;
  baseUrl?: string;
}) {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.verificationToken.deleteMany({ where: { userId: input.userId } });
  await prisma.verificationToken.create({
    data: { userId: input.userId, tokenHash, expiresAt },
  });

  const origin = (input.baseUrl || env.appUrl).replace(/\/+$/, "");
  const verifyUrl = `${origin}/api/v1/auth/verify-email?token=${encodeURIComponent(rawToken)}`;

  await sendTransactionalEmail({
    to: input.email,
    subject: "Verify your AI Content Remover account",
    text: `Hi ${input.name}, verify your email by opening: ${verifyUrl}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#0f172a;">Verify your email</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">Hi ${input.name}, click below to confirm your email for <strong>AI Content Remover</strong>.</p>
      <p style="margin:24px 0;"><a href="${verifyUrl}" style="background:#2563EB;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Verify Email Address</a></p>
      <p style="color:#94a3b8;font-size:12px;">This link expires in 24 hours.</p>
    </div>`,
  });

  return { verifyUrl };
}

export async function issuePasswordReset(input: {
  userId: string;
  email: string;
  name: string;
  baseUrl?: string;
}) {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: { userId: input.userId, tokenHash, expiresAt },
  });

  const origin = (input.baseUrl || env.appUrl).replace(/\/+$/, "");
  const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

  await sendTransactionalEmail({
    to: input.email,
    subject: "Reset your AI Content Remover password",
    text: `Hi ${input.name}, reset your password using: ${resetUrl} (expires in 1 hour).`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#0f172a;">Reset your password</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">Hi ${input.name}, click below to choose a new password.</p>
      <p style="margin:24px 0;"><a href="${resetUrl}" style="background:#2563EB;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a></p>
      <p style="color:#94a3b8;font-size:12px;">Expires in 1 hour. If you did not request this, ignore this email.</p>
    </div>`,
  });

  return { resetUrl };
}

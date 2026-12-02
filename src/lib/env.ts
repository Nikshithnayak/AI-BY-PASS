import crypto from "node:crypto";
import path from "node:path";

const isProd = process.env.NODE_ENV === "production";

const globalSecrets = globalThis as unknown as {
  __acrEphemeralAuthSecret?: string;
};

function getEphemeralSecret(): string {
  if (!globalSecrets.__acrEphemeralAuthSecret) {
    globalSecrets.__acrEphemeralAuthSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalSecrets.__acrEphemeralAuthSecret;
}

function getSecret(name: string, devFallback: string): string {
  const val = process.env[name]?.trim();
  if (val && val.length >= 16 && !val.startsWith("replace-with-")) {
    return val;
  }
  if (isProd) {
    // Allow derived or ephemeral CSPRNG secret so initial Railway deploys do not crash-loop
    const authSeed = process.env.AUTH_SECRET?.trim();
    if (name === "STORAGE_SIGNING_SECRET" && authSeed && authSeed.length >= 16) {
      return crypto
        .createHmac("sha256", authSeed)
        .update("storage-signing-key")
        .digest("hex");
    }
    return getEphemeralSecret();
  }
  return devFallback;
}

export const env = {
  get appUrl(): string {
    return (
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      (process.env.RAILWAY_PUBLIC_DOMAIN
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`
        : "http://localhost:3000")
    );
  },
  get databaseUrl(): string {
    return process.env.DATABASE_URL?.trim() || "file:./dev.db";
  },
  get authSecret(): string {
    return getSecret("AUTH_SECRET", "dev-auth-secret-change-in-production-32bytes");
  },
  get storageSigningSecret(): string {
    return getSecret(
      "STORAGE_SIGNING_SECRET",
      "dev-storage-signing-secret-change-in-prod-32b"
    );
  },
  get googleClientId(): string {
    return process.env.GOOGLE_CLIENT_ID?.trim() || "";
  },
  get googleClientSecret(): string {
    return process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  },
  get googleRedirectUri(): string {
    return (
      process.env.GOOGLE_REDIRECT_URI?.trim() ||
      `${this.appUrl}/api/v1/auth/google/callback`
    );
  },
  get googleOAuthEnabled(): boolean {
    return Boolean(this.googleClientId && this.googleClientSecret);
  },
  get storageDriver(): "local" | "s3" {
    if (process.env.STORAGE_DRIVER === "s3" || process.env.STORAGE_DRIVER === "r2") return "s3";
    if (process.env.STORAGE_DRIVER === "local") return "local";
    return this.s3Bucket && this.s3AccessKeyId && this.s3SecretAccessKey
      ? "s3"
      : "local";
  },
  get localStorageDir(): string {
    const raw = process.env.LOCAL_STORAGE_DIR?.trim() || "./storage/private";
    return path.isAbsolute(raw)
      ? raw
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), raw);
  },
  get s3Bucket(): string {
    return (
      process.env.S3_BUCKET?.trim() ||
      process.env.R2_BUCKET?.trim() ||
      ""
    );
  },
  get s3Region(): string {
    return process.env.S3_REGION?.trim() || "auto";
  },
  get s3Endpoint(): string {
    const explicit =
      process.env.S3_ENDPOINT?.trim() || process.env.R2_ENDPOINT?.trim() || "";
    if (explicit) return explicit;
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    return accountId
      ? `https://${accountId}.r2.cloudflarestorage.com`
      : "";
  },
  get s3AccessKeyId(): string {
    return (
      process.env.S3_ACCESS_KEY_ID?.trim() ||
      process.env.R2_ACCESS_KEY_ID?.trim() ||
      ""
    );
  },
  get s3SecretAccessKey(): string {
    return (
      process.env.S3_SECRET_ACCESS_KEY?.trim() ||
      process.env.R2_SECRET_ACCESS_KEY?.trim() ||
      ""
    );
  },
  get s3ForcePathStyle(): boolean {
    return process.env.S3_FORCE_PATH_STYLE === "true";
  },
  get s3UseDirectProxy(): boolean {
    return process.env.S3_USE_DIRECT_PROXY === "true";
  },
  get maxImageUploadBytes(): number {
    const mb = Number(process.env.MAX_IMAGE_UPLOAD_MB || "50");
    return (Number.isFinite(mb) && mb > 0 ? mb : 50) * 1024 * 1024;
  },
  get maxVideoUploadBytes(): number {
    const mb = Number(process.env.MAX_VIDEO_UPLOAD_MB || "250");
    return (Number.isFinite(mb) && mb > 0 ? mb : 250) * 1024 * 1024;
  },
  get maxDocumentUploadBytes(): number {
    const mb = Number(process.env.MAX_DOCUMENT_UPLOAD_MB || "50");
    return (Number.isFinite(mb) && mb > 0 ? mb : 50) * 1024 * 1024;
  },
  get freeMaxUploadBytes(): number {
    return this.maxImageUploadBytes;
  },
  get proMaxFileUploadBytes(): number {
    const mb = Number(process.env.PRO_MAX_FILE_UPLOAD_MB || "100");
    return (Number.isFinite(mb) && mb > 0 ? mb : 100) * 1024 * 1024;
  },
  get freeWorkspaceStorageBytes(): number {
    const mb = Number(process.env.MAX_WORKSPACE_STORAGE_MB || "50");
    return (Number.isFinite(mb) && mb > 0 ? mb : 50) * 1024 * 1024;
  },
  get starterWorkspaceStorageBytes(): number {
    const mb = Number(process.env.STARTER_WORKSPACE_STORAGE_MB || "150");
    return (Number.isFinite(mb) && mb > 0 ? mb : 150) * 1024 * 1024;
  },
  get proWorkspaceStorageBytes(): number {
    const mb = Number(process.env.PRO_WORKSPACE_STORAGE_MB || "250");
    return (Number.isFinite(mb) && mb > 0 ? mb : 250) * 1024 * 1024;
  },
  get maxWorkspaceStorageBytes(): number {
    return this.freeWorkspaceStorageBytes;
  },
  get archiveRetentionHours(): number {
    const hours = Number(process.env.ARCHIVE_RETENTION_HOURS || "48");
    return Number.isFinite(hours) && hours > 0 ? hours : 48;
  },
  get proArchiveRetentionHours(): number {
    const hours = Number(process.env.PRO_ARCHIVE_RETENTION_HOURS || "720");
    return Number.isFinite(hours) && hours > 0 ? hours : 720;
  },
  get workerConcurrency(): number {
    const c = Number(process.env.WORKER_CONCURRENCY || "2");
    return Number.isFinite(c) && c >= 1 && c <= 8 ? Math.floor(c) : 2;
  },
  get ffmpegPath(): string {
    return process.env.FFMPEG_PATH?.trim() || "ffmpeg";
  },
  get ffprobePath(): string {
    return process.env.FFPROBE_PATH?.trim() || "ffprobe";
  },
  get emailProvider(): "console" | "resend" | "smtp" {
    const raw = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
    if (raw === "resend" && this.resendApiKey) return "resend";
    if (raw === "smtp" && this.smtpEnabled) return "smtp";
    if (this.resendApiKey) return "resend";
    if (this.smtpEnabled) return "smtp";
    return "console";
  },
  get resendApiKey(): string {
    return process.env.RESEND_API_KEY?.trim() || "";
  },
  get smtpHost(): string {
    return process.env.SMTP_HOST?.trim() || "";
  },
  get smtpPort(): number {
    const n = Number(process.env.SMTP_PORT || "587");
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 587;
  },
  get smtpSecure(): boolean {
    return process.env.SMTP_SECURE?.trim() === "true" || this.smtpPort === 465;
  },
  get smtpUser(): string {
    return process.env.SMTP_USER?.trim() || "";
  },
  get smtpPass(): string {
    return process.env.SMTP_PASS?.trim() || "";
  },
  get smtpEnabled(): boolean {
    return Boolean(this.smtpHost && this.smtpUser && this.smtpPass);
  },
  get emailFrom(): string {
    return process.env.EMAIL_FROM?.trim() || this.smtpUser || "no-reply@aicontentremover.in";
  },
  get freeDailyImageLimit(): number {
    const n = Number(process.env.FREE_DAILY_IMAGE_LIMIT || "2");
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2;
  },
  get freeDailyVideoLimit(): number {
    const n = Number(process.env.FREE_DAILY_VIDEO_LIMIT || "1");
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1;
  },
  get freeDailyDocumentLimit(): number {
    const n = Number(process.env.FREE_DAILY_DOCUMENT_LIMIT || "2");
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2;
  },
  get freeDailyAudioLimit(): number {
    const n = Number(process.env.FREE_DAILY_AUDIO_LIMIT || "2");
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2;
  },
  get starterMonthlyImageLimit(): number {
    const n = Number(process.env.STARTER_MONTHLY_IMAGE_LIMIT || "20");
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 20;
  },
  get starterMonthlyVideoLimit(): number {
    const n = Number(process.env.STARTER_MONTHLY_VIDEO_LIMIT || "10");
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 10;
  },
  get starterMonthlyDocumentLimit(): number {
    const n = Number(process.env.STARTER_MONTHLY_DOCUMENT_LIMIT || "20");
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 20;
  },
  get starterMonthlyAudioLimit(): number {
    const n = Number(process.env.STARTER_MONTHLY_AUDIO_LIMIT || "20");
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 20;
  },
  get youpiApiUrl(): string {
    const raw =
      process.env.YOUPI_API_URL?.trim() ||
      process.env.BASE_PAYMENT_API_URL?.trim() ||
      "";
    return raw.replace(/\/+$/, "");
  },
  get youpiCheckoutUrl(): string {
    const raw =
      process.env.YOUPI_CHECKOUT_URL?.trim() ||
      process.env.BASE_CHECKOUT_URL?.trim() ||
      "";
    return raw.replace(/\/+$/, "");
  },
  get youpiMerchantId(): string {
    return process.env.YOUPI_MERCHANT_ID?.trim() || "";
  },
  get youpiMerchantKey(): string {
    return (
      process.env.YOUPI_MERCHANT_KEY?.trim() ||
      process.env.YOUPI_MERCHANT_API_KEY?.trim() ||
      ""
    );
  },
  get youpiWebhookSecret(): string {
    return process.env.YOUPI_WEBHOOK_SECRET?.trim() || "";
  },
  get youpiPaymentMethod(): "UPI" | "MANUAL_UPI" {
    return process.env.YOUPI_PAYMENT_METHOD?.trim().toUpperCase() === "MANUAL_UPI"
      ? "MANUAL_UPI"
      : "UPI";
  },
  get youpiCurrency(): string {
    return (process.env.YOUPI_CURRENCY?.trim() || "INR").toUpperCase();
  },
  get youpiStarterAmount(): string {
    const raw = process.env.YOUPI_STARTER_AMOUNT?.trim() || "89.00";
    return /^\d+(\.\d{1,2})?$/.test(raw) && Number(raw) > 0 ? raw : "89.00";
  },
  get youpiProAmount(): string {
    const raw = process.env.YOUPI_PRO_AMOUNT?.trim() || "249.00";
    return /^\d+(\.\d{1,2})?$/.test(raw) && Number(raw) > 0 ? raw : "249.00";
  },
  get youpiAmount(): string {
    const raw = process.env.YOUPI_AMOUNT?.trim() || this.youpiProAmount;
    return /^\d+(\.\d{1,2})?$/.test(raw) && Number(raw) > 0 ? raw : "249.00";
  },
  get youpiAcceptObservedSuccess(): boolean {
    return (
      process.env.YOUPI_ACCEPT_OBSERVED_SUCCESS?.trim().toLowerCase() === "true"
    );
  },
  get youpiEnabled(): boolean {
    if (process.env.YOUPI_ENABLED?.trim().toLowerCase() === "false") {
      return false;
    }
    return Boolean(
      this.youpiApiUrl &&
      this.youpiMerchantId &&
      (this.youpiMerchantKey || this.youpiWebhookSecret)
    );
  },
  get stripeSecretKey(): string {
    return process.env.STRIPE_SECRET_KEY?.trim() || "";
  },
  get stripePublishableKey(): string {
    return (
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ||
      process.env.STRIPE_PUBLISHABLE_KEY?.trim() ||
      ""
    );
  },
  get stripeWebhookSecret(): string {
    return process.env.STRIPE_WEBHOOK_SECRET?.trim() || "";
  },
  get stripeStarterPriceId(): string {
    return process.env.STRIPE_STARTER_PRICE_ID?.trim() || "";
  },
  get stripeProPriceId(): string {
    return process.env.STRIPE_PRO_PRICE_ID?.trim() || "";
  },
  get stripeStarterAmountCents(): number {
    const n = Number(process.env.STRIPE_STARTER_AMOUNT_CENTS || "96");
    return Number.isFinite(n) && n >= 50 ? Math.floor(n) : 96;
  },
  get stripeProAmountCents(): number {
    const n = Number(process.env.STRIPE_PRO_AMOUNT_CENTS || "269");
    return Number.isFinite(n) && n >= 50 ? Math.floor(n) : 269;
  },
  get stripeEnabled(): boolean {
    return Boolean(this.stripeSecretKey);
  },
  get razorpayKeyId(): string {
    return process.env.RAZORPAY_KEY_ID?.trim() || "";
  },
  get razorpayKeySecret(): string {
    return process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  },
  get razorpayWebhookSecret(): string {
    return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";
  },
  get razorpayStarterPaise(): number {
    const n = Number(process.env.RAZORPAY_STARTER_PAISE || "8900");
    return Number.isFinite(n) && n >= 100 ? Math.floor(n) : 8900;
  },
  get razorpayProPaise(): number {
    const n = Number(process.env.RAZORPAY_PRO_PAISE || "24900");
    return Number.isFinite(n) && n >= 100 ? Math.floor(n) : 24900;
  },
  get razorpayEnabled(): boolean {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
  get falKey(): string {
    return process.env.FAL_KEY?.trim() || "";
  },
  get replicateApiToken(): string {
    return process.env.REPLICATE_API_TOKEN?.trim() || "";
  },
  get neuralInpaintEnabled(): boolean {
    return Boolean(this.falKey || this.replicateApiToken);
  },
  get adminUnlimitedEmails(): Set<string> {
    const raw = process.env.UNLIMITED_ADMIN_EMAILS?.trim() || "";
    const emails = new Set<string>(["nikshithnayak6@gmail.com"]);
    for (const part of raw.split(",")) {
      const clean = part.trim().toLowerCase();
      if (clean) emails.add(clean);
    }
    return emails;
  },
  get adminWorkspaceStorageBytes(): number {
    return 1024 * 1024 * 1024; // 1 GB for unlimited owner/admin accounts
  },
};

export function SafeEmailLink({
  email = "nikshithnayak6@gmail.com",
  label,
  className = "font-semibold text-[#2563EB] hover:underline",
}: {
  email?: string;
  label?: string;
  className?: string;
}) {
  // Prevent Cloudflare Email Obfuscation from rewriting mailto links into /cdn-cgi/l/email-protection (404 for crawlers).
  const safeClass = className.replace(/"/g, "");
  const safeEmail = email.replace(/[<>"'&]/g, "");
  const safeLabel = (label || safeEmail)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return (
    <span
      dangerouslySetInnerHTML={{
        __html: `<!--email_off--><a href="mailto:${safeEmail}" class="${safeClass}">${safeLabel}</a><!--/email_off-->`,
      }}
    />
  );
}

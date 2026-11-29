import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { detectMediaSignature, sanitizeFilename } from "@/lib/media/validation";
import { assertSafeStorageKey } from "@/lib/storage/types";

describe("Media signature & security validation", () => {
  it("detects real JPEG, PNG, and WebP magic bytes", async () => {
    const base = sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 30, g: 120, b: 200 },
      },
    });

    const jpg = await base.clone().jpeg().toBuffer();
    const png = await base.clone().png().toBuffer();
    const webp = await base.clone().webp().toBuffer();

    expect(detectMediaSignature(jpg)?.format).toBe("jpeg");
    expect(detectMediaSignature(png)?.format).toBe("png");
    expect(detectMediaSignature(webp)?.format).toBe("webp");
  });

  it("rejects spoofed text/HTML payload pretending to be an image", () => {
    const spoofed = Buffer.from("<html><script>alert(1)</script></html>");
    expect(detectMediaSignature(spoofed)).toBeNull();
  });

  it("blocks path traversal in storage keys and filenames", () => {
    expect(() => assertSafeStorageKey("../secret.txt")).toThrow();
    expect(() => assertSafeStorageKey("/etc/passwd")).toThrow();
    expect(() => assertSafeStorageKey("C:\\Windows\\win.ini")).toThrow();
    expect(sanitizeFilename("../../evil<script>.png")).toBe("evil_script_.png");
  });
});

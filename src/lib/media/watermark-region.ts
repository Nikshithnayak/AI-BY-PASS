import { z } from "zod";

export const WatermarkPresetSchema = z.enum([
  "none",
  "gemini_br",
  "br",
  "bl",
  "tr",
  "tl",
  "custom",
]);

export type WatermarkPreset = z.infer<typeof WatermarkPresetSchema>;

export const WatermarkBoxSchema = z.object({
  preset: WatermarkPresetSchema.default("none"),
  xPct: z.number().min(0).max(96).optional(),
  yPct: z.number().min(0).max(96).optional(),
  wPct: z.number().min(2).max(60).optional(),
  hPct: z.number().min(2).max(60).optional(),
});

export type WatermarkBoxInput = z.input<typeof WatermarkBoxSchema>;

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Resolves a named corner preset (such as Gemini's bottom-right sparkle badge)
 * or percentage rectangle into safely clamped integer pixel bounds `[2 .. dim - 2]`.
 */
export function resolveWatermarkPixelRect(input: {
  preset?: WatermarkPreset;
  xPct?: number;
  yPct?: number;
  wPct?: number;
  hPct?: number;
  width: number;
  height: number;
}): PixelRect | null {
  const preset = input.preset ?? "none";
  if (preset === "none") return null;

  const imgW = Math.max(16, Math.round(input.width));
  const imgH = Math.max(16, Math.round(input.height));

  let xRatio: number;
  let yRatio: number;
  let wRatio: number;
  let hRatio: number;

  if (preset === "gemini_br") {
    wRatio = 0.125;
    hRatio = 0.115;
    xRatio = 1 - wRatio - 0.008;
    yRatio = 1 - hRatio - 0.008;
  } else if (preset === "br") {
    wRatio = 0.2;
    hRatio = 0.12;
    xRatio = 0.785;
    yRatio = 0.865;
  } else if (preset === "bl") {
    wRatio = 0.2;
    hRatio = 0.12;
    xRatio = 0.015;
    yRatio = 0.865;
  } else if (preset === "tr") {
    wRatio = 0.2;
    hRatio = 0.12;
    xRatio = 0.785;
    yRatio = 0.015;
  } else if (preset === "tl") {
    wRatio = 0.2;
    hRatio = 0.12;
    xRatio = 0.015;
    yRatio = 0.015;
  } else {
    xRatio = (input.xPct ?? 78) / 100;
    yRatio = (input.yPct ?? 86) / 100;
    wRatio = (input.wPct ?? 18) / 100;
    hRatio = (input.hPct ?? 12) / 100;
  }

  const maxX = Math.max(2, imgW - 10);
  const maxY = Math.max(2, imgH - 10);
  const x = Math.min(maxX, Math.max(2, Math.round(xRatio * imgW)));
  const y = Math.min(maxY, Math.max(2, Math.round(yRatio * imgH)));
  const w = Math.min(imgW - x - 2, Math.max(6, Math.round(wRatio * imgW)));
  const h = Math.min(imgH - y - 2, Math.max(6, Math.round(hRatio * imgH)));

  if (w < 4 || h < 4) return null;
  return { x, y, w, h };
}

/**
 * Shared Motion Tokens & Reduced-Motion Gate
 * Follows ECC motion-foundations & gstack design-motion rules:
 * - No layout-property animations (transform & opacity only)
 * - No ease-in on interactive UI, no scale(0)
 * - Strict prefers-reduced-motion compliance
 */

export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.16,
    normal: 0.28,
    slow: 0.45,
  },
  easing: {
    out: [0.16, 1, 0.3, 1] as const,
    inOut: [0.65, 0, 0.35, 1] as const,
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 14,
  },
  scale: {
    press: 0.97,
    subtle: 0.985,
  },
} as const;

export const springs = {
  snappy: { type: "spring" as const, stiffness: 380, damping: 32 },
  gentle: { type: "spring" as const, stiffness: 180, damping: 22 },
  pill: { type: "spring" as const, stiffness: 420, damping: 34 },
} as const;

export function getReducedFadeTransition(reduced: boolean | null) {
  return reduced
    ? { duration: 0.12, ease: motionTokens.easing.out }
    : { duration: motionTokens.duration.normal, ease: motionTokens.easing.out };
}

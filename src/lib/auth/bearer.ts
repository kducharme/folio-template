import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time bearer check. Missing or empty secrets never match. */
export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const presented = header.slice("Bearer ".length);
  if (!presented) return false;
  const a = createHash("sha256").update(presented).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

import { createHash, timingSafeEqual } from "node:crypto";

/* The demo account's password check (lib/demo), kept apart so it can be
   tested without a database. Constant-time: both sides are hashed to the
   same length first, like the machine API's token check. */

export function demoPasswordMatches(input: string, expected: string | undefined = process.env.DEMO_INVITE_PASSWORD) {
  if (!expected?.trim() || !input) return false;
  const a = createHash("sha256").update(input.trim()).digest();
  const b = createHash("sha256").update(expected.trim()).digest();
  return timingSafeEqual(a, b);
}

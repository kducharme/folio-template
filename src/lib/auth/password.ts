import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/* Shared passwords are stored as scrypt hashes: `scrypt:<salt>:<hash>`, both
   base64url. `npm run hash-password -- '<password>'` prints one. A plain value
   still works (it is hashed with a fixed salt on the way in, so the comparison
   is hash-to-hash and constant-time), which keeps local setup to one line. */

const KEYLEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN);
  return `scrypt:${salt.toString("base64url")}:${hash.toString("base64url")}`;
}

export function verifyPassword(input: string, stored: string | undefined): boolean {
  if (!stored || !input) return false;
  let salt: Buffer;
  let expected: Buffer;
  if (stored.startsWith("scrypt:")) {
    const [, s, h] = stored.split(":");
    if (!s || !h) return false;
    salt = Buffer.from(s, "base64url");
    expected = Buffer.from(h, "base64url");
  } else {
    salt = Buffer.from("portfolio-plain-env");
    expected = scryptSync(stored, salt, KEYLEN);
  }
  const actual = scryptSync(input, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

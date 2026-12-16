/* Invite password helpers for CLI scripts (mirrors src/lib/invites.ts, no server-only). */
import { randomInt, scryptSync } from "node:crypto";

const SALT = Buffer.from("portfolio-invite-v1");
const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

export function normalizePassword(input: string) {
  return input
    .trim()
    .toLowerCase()
    .split(/[\s\-_.]+/)
    .filter(Boolean)
    .join("-");
}

export function hashInvitePassword(input: string) {
  return `scrypt1:${scryptSync(normalizePassword(input), SALT, 32).toString("base64url")}`;
}

export function makeInviteSlug() {
  return Array.from({ length: 20 }, () => SLUG_CHARS[randomInt(SLUG_CHARS.length)]).join("");
}
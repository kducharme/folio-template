import "server-only";

import { randomInt } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

/* Trackable passwords. Each code reads like who it's for plus a short random
   tail ("linear-k7qm2x"), so the designer can tell them apart at a glance and nobody
   can guess one from another. Codes are matched case-insensitively. */

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i

export function makeCode(label: string) {
  const stem = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 24) || "guest";
  const tail = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${stem}-${tail}`;
}

export async function createAccessCode(label: string, note?: string) {
  const db = await getDb();
  const [row] = await db
    .insert(schema.accessCodes)
    .values({ code: makeCode(label), label: label.trim(), note: note?.trim() || null })
    .returning();
  return row;
}

export async function findActiveCode(input: string) {
  const code = input.trim().toLowerCase();
  if (!code) return null;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.accessCodes)
    .where(and(eq(schema.accessCodes.code, code), isNull(schema.accessCodes.revokedAt)))
    .limit(1);
  return row ?? null;
}

export async function markCodeUsed(id: string) {
  const db = await getDb();
  await db.update(schema.accessCodes).set({ lastUsedAt: new Date() }).where(eq(schema.accessCodes.id, id));
}

export async function revokeAccessCode(id: string) {
  const db = await getDb();
  await db.update(schema.accessCodes).set({ revokedAt: new Date() }).where(eq(schema.accessCodes.id, id));
}

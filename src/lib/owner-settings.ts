import "server-only";

import { eq } from "drizzle-orm";

import { developmentDefault } from "@/lib/auth/dev-defaults";
import { hashPassword } from "@/lib/auth/password";
import { getDb, schema } from "@/lib/db";

const ROW = "owner";

export async function readOwnerSettings() {
  const db = await getDb();
  const [row] = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.id, ROW)).limit(1);
  return row ?? null;
}

/** True when a live site still needs a password chosen on /setup.
 *  Local development keeps the documented portfolio / admin defaults. */
export async function needsOwnerSetup(): Promise<boolean> {
  if (process.env.NODE_ENV === "development") return false;
  if (process.env.PORTFOLIO_PASSWORD?.trim() && process.env.ADMIN_PASSWORD?.trim()) return false;
  try {
    const row = await readOwnerSettings();
    const portfolio = !!process.env.PORTFOLIO_PASSWORD?.trim() || !!row?.portfolioPasswordHash;
    const admin = !!process.env.ADMIN_PASSWORD?.trim() || !!row?.adminPasswordHash;
    return !portfolio || !admin;
  } catch {
    return true;
  }
}

/** The stored password (plain or scrypt hash) for visitor or admin sign-in. */
export async function resolveSharedPassword(which: "portfolio" | "admin"): Promise<string | undefined> {
  const envName = which === "portfolio" ? "PORTFOLIO_PASSWORD" : "ADMIN_PASSWORD";
  const fallback = which === "portfolio" ? "portfolio" : "admin";
  if (process.env[envName]?.trim()) return developmentDefault(process.env[envName], fallback);
  if (process.env.NODE_ENV === "development") return fallback;
  try {
    const row = await readOwnerSettings();
    return which === "portfolio" ? (row?.portfolioPasswordHash ?? undefined) : (row?.adminPasswordHash ?? undefined);
  } catch {
    return undefined;
  }
}

/** Saves the passwords chosen on /setup. Environment variables, when set,
 *  keep winning, so this only fills what the host didn't. */
export async function saveOwnerPasswords(portfolio: string, admin: string) {
  const db = await getDb();
  const current = await readOwnerSettings();
  const portfolioPasswordHash = process.env.PORTFOLIO_PASSWORD?.trim()
    ? (current?.portfolioPasswordHash ?? null)
    : hashPassword(portfolio);
  const adminPasswordHash = process.env.ADMIN_PASSWORD?.trim() ? (current?.adminPasswordHash ?? null) : hashPassword(admin);
  await db
    .insert(schema.siteSettings)
    .values({ id: ROW, portfolioPasswordHash, adminPasswordHash })
    .onConflictDoUpdate({
      target: schema.siteSettings.id,
      set: { portfolioPasswordHash, adminPasswordHash, updatedAt: new Date() },
    });
}

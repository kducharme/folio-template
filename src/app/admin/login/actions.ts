"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { verifyPassword } from "@/lib/auth/password";
import { resolveSharedPassword } from "@/lib/owner-settings";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, cookieOptions, signAdmin } from "@/lib/auth/token";
import { loginBlocked, recordAttempt } from "@/lib/login-attempts";
import { requestIpHash } from "@/lib/request-ip";

const ADMIN_SLUG = "__admin__";

export async function adminLogin(_prev: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const ipHash = await requestIpHash();
  if (await loginBlocked(ipHash, ADMIN_SLUG)) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }
  const stored = await resolveSharedPassword("admin");
  if (!verifyPassword(String(data.get("password") ?? ""), stored)) {
    await recordAttempt(ipHash, ADMIN_SLUG, false);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That isn't the admin password." };
  }
  await recordAttempt(ipHash, ADMIN_SLUG, true);
  (await cookies()).set(ADMIN_COOKIE, await signAdmin(), cookieOptions(ADMIN_MAX_AGE));
  redirect(safeAdminNext(String(data.get("next") ?? "")));
}

function safeAdminNext(next: string) {
  if (!next.startsWith("/admin") || next.startsWith("//") || next.includes("\\")) return "/admin";
  return next;
}

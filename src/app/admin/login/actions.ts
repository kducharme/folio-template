"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { developmentDefault } from "@/lib/auth/dev-defaults";
import { verifyPassword } from "@/lib/auth/password";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, cookieOptions, signAdmin } from "@/lib/auth/token";
import { loginBlocked, recordAttempt } from "@/lib/login-attempts";
import { requestIpHash } from "@/lib/request-ip";

const ADMIN_SLUG = "__admin__";

export async function adminLogin(_prev: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const ipHash = await requestIpHash();
  if (await loginBlocked(ipHash, ADMIN_SLUG)) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }
  const stored = developmentDefault(process.env.ADMIN_PASSWORD, "admin");
  if (!verifyPassword(String(data.get("password") ?? ""), stored)) {
    await recordAttempt(ipHash, ADMIN_SLUG, false);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That isn't the admin password." };
  }
  await recordAttempt(ipHash, ADMIN_SLUG, true);
  (await cookies()).set(ADMIN_COOKIE, await signAdmin(), cookieOptions(ADMIN_MAX_AGE));
  redirect("/admin");
}

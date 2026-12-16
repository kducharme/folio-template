"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { verifyPassword } from "@/lib/auth/password";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, cookieOptions, signAdmin } from "@/lib/auth/token";

export async function adminLogin(_prev: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const stored = process.env.ADMIN_PASSWORD ?? (process.env.NODE_ENV === "production" ? undefined : "admin");
  if (!verifyPassword(String(data.get("password") ?? ""), stored)) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That isn't the admin password." };
  }
  (await cookies()).set(ADMIN_COOKIE, await signAdmin(), cookieOptions(ADMIN_MAX_AGE));
  redirect("/admin");
}

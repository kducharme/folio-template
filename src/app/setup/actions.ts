"use server";

import { redirect } from "next/navigation";

import { needsOwnerSetup, saveOwnerPasswords } from "@/lib/owner-settings";

export type SetupState = { error?: string };

export async function saveSetup(_prev: SetupState, data: FormData): Promise<SetupState> {
  if (!(await needsOwnerSetup())) redirect(safeNext(String(data.get("next") ?? "")));
  const password = String(data.get("password") ?? "");
  const admin = String(data.get("admin") ?? "").trim();
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password.length > 200) return { error: "That password is too long." };
  if (admin && admin.length < 8) return { error: "The admin password needs at least 8 characters, or leave it blank to use the same one." };
  try {
    await saveOwnerPasswords(password, admin || password);
  } catch {
    return { error: "The database isn't connected yet. On Vercel, accept the Neon database on the deploy screen, then redeploy." };
  }
  redirect(safeNext(String(data.get("next") ?? "")));
}

function safeNext(next: string) {
  if (next.startsWith("/admin") && !next.startsWith("//") && !next.includes("\\")) return next;
  return "/login";
}

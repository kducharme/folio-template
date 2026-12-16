import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { needsOwnerSetup } from "@/lib/owner-settings";

import { AdminLoginForm } from "./admin-login-form";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { next } = await searchParams;
  const back = typeof next === "string" && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  if (await needsOwnerSetup()) redirect(`/setup?next=${encodeURIComponent(back)}`);
  return (
    <main className="bg-sidebar flex min-h-dvh items-center justify-center px-4">
      <div className="bg-background w-full max-w-[360px] rounded-md border p-8 shadow-(--panel-shadow)">
        <h1 className="kit-h1 mb-6">Admin</h1>
        <AdminLoginForm next={back} />
      </div>
    </main>
  );
}

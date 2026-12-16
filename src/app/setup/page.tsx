import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { needsOwnerSetup } from "@/lib/owner-settings";

import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Choose a password" };

export default async function SetupPage({ searchParams }: PageProps<"/setup">) {
  const { next } = await searchParams;
  const back = typeof next === "string" ? next : "";
  if (!(await needsOwnerSetup())) redirect(back.startsWith("/admin") ? back : "/login");
  return (
    <main className="bg-sidebar flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="bg-background w-full max-w-[420px] rounded-md border p-8 shadow-(--panel-shadow)">
        <h1 className="kit-h1 mb-2">Choose a password</h1>
        <p className="kit-p text-muted-foreground mb-6">
          This is the only thing you set by hand. Visitors type it to see the site. You type it to open Admin, where you make invite links.
          Do this before you share the address.
        </p>
        <SetupForm next={back} />
      </div>
    </main>
  );
}

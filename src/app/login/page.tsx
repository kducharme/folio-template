import type { Metadata } from "next";

import { isOpenDemo } from "@/lib/open-demo";
import { needsOwnerSetup } from "@/lib/owner-settings";
import { redirect } from "next/navigation";

import { LoginScreen } from "./login-screen";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await needsOwnerSetup()) redirect("/setup");
  const { next, code, ref, utm_source, error } = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return (
    <LoginScreen
      heading="Welcome!"
      next={str(next)}
      code={str(code)}
      source={str(ref) ?? str(utm_source)}
      openDemo={isOpenDemo()}
      notice={str(error) === "demo-unavailable" ? "The open demo is busy right now. Try again in a little while, or sign in with a password." : undefined}
    />
  );
}

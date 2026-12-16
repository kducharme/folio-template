import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAbout } from "@/lib/content";
import { needsOwnerSetup } from "@/lib/owner-settings";

import { RequestAccessScreen } from "./request-access-screen";

/* The bare domain without a session is rewritten here (proxy.ts). */

export function generateMetadata(): Metadata {
  return { title: { absolute: getAbout().name }, robots: { index: false } };
}

export default async function RequestAccessPage() {
  if (await needsOwnerSetup()) redirect("/setup");
  return <RequestAccessScreen />;
}

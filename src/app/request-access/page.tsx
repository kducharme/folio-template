import type { Metadata } from "next";

import { getAbout } from "@/lib/content";

import { RequestAccessScreen } from "./request-access-screen";

/* The bare domain without a session is rewritten here (proxy.ts). */

export function generateMetadata(): Metadata {
  return { title: { absolute: getAbout().name }, robots: { index: false } };
}

export default function RequestAccessPage() {
  return <RequestAccessScreen />;
}

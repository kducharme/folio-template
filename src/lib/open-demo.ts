import "server-only";

import { hashInvitePassword } from "@/lib/invites";

/** Internal password used only when OPEN_DEMO is enabled and DEMO_INVITE_PASSWORD is unset. */
export const OPEN_DEMO_INVITE_SECRET = "__folio-open-demo__";

export function isOpenDemo() {
  const v = process.env.OPEN_DEMO?.trim().toLowerCase();
  return v === "true" || v === "1";
}

export function openDemoInvitePasswordHash() {
  return hashInvitePassword(OPEN_DEMO_INVITE_SECRET);
}
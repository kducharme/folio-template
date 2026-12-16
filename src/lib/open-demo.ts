import "server-only";

import { hashInvitePassword } from "@/lib/invites";

/** Hash input for the admin demo invite when OPEN_DEMO is on and
 *  DEMO_INVITE_PASSWORD is unset. It does not match an invite password
 *  (`maple-ridge-otter-42`), so it cannot be typed at /login. /demo does
 *  not use it; that route opens a fresh visitor with no invite attached. */
export const OPEN_DEMO_INVITE_SECRET = "__folio-open-demo__";

export function isOpenDemo() {
  const v = process.env.OPEN_DEMO?.trim().toLowerCase();
  return v === "true" || v === "1";
}

export function openDemoInvitePasswordHash() {
  return hashInvitePassword(OPEN_DEMO_INVITE_SECRET);
}
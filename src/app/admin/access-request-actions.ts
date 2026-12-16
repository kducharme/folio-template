"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { approveAccessRequest, denyAccessRequest } from "@/lib/access-requests";
import { isAdmin } from "@/lib/auth/session";
import { finishLead } from "@/lib/lead-intake";
import { magicInviteUrl } from "@/lib/magic-link";

/* Approve and deny from /admin: the same logic as the machine API
   (lib/access-requests). Each action re-checks the admin cookie. */

export type Approval = { name: string; url: string; magicUrl: string; password: string } | { error: string };

export async function approveRequest(id: string): Promise<Approval> {
  if (!(await isAdmin())) return { error: "Not authorized" };
  const r = await approveAccessRequest(id);
  if (!r.ok) return { error: r.error };
  const lead = r.lead!;
  /* Their link's teaser, as an invite from the API gets. The page isn't
     refreshed here: the password shows until the designer closes it. */
  await finishLead(lead.inviteId, null);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = `${origin}/i/${lead.slug}`;
  return { name: r.request.name, url, magicUrl: magicInviteUrl(url, lead.password), password: lead.password };
}

export async function denyRequest(id: string): Promise<{ error?: string }> {
  if (!(await isAdmin())) return { error: "Not authorized" };
  const r = await denyAccessRequest(id);
  revalidatePath("/admin");
  return r.ok ? {} : { error: r.error };
}

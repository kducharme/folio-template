"use server";

import { revalidatePath } from "next/cache";

import { isAdmin } from "@/lib/auth/session";
import { getInvite } from "@/lib/invites";
import { regenerateLeadInbox } from "@/lib/lead-intake";
import { findingInput, personalReason } from "@/lib/research/package";
import { researchFor, setResearch } from "@/lib/research/store";

/* Editing a lead's research package from /admin: one finding at a time, and
   the inbox written again from it. Every action re-checks the admin cookie. */

async function guard() {
  if (!(await isAdmin())) throw new Error("Not authorized");
}

export type LeadActionState = { ok?: boolean; note?: string; error?: string };

async function current(inviteId: string) {
  const invite = await getInvite(inviteId);
  return invite ? { invite, research: await researchFor(invite) } : null;
}

export async function saveFinding(inviteId: string, findingId: string, _prev: LeadActionState, data: FormData): Promise<LeadActionState> {
  await guard();
  const lead = await current(inviteId);
  if (!lead?.research) return { error: "This lead has no research to edit." };
  const parsed = findingInput.safeParse({
    finding: String(data.get("finding") ?? ""),
    sourceUrl: String(data.get("sourceUrl") ?? ""),
    confidence: Number(data.get("confidence") ?? NaN) / 100,
  });
  if (!parsed.success) return { error: "A finding needs text, an http(s) source and a confidence from 0 to 100." };
  const reason = personalReason(parsed.data.finding);
  if (reason) return { error: `That reads as personal (${reason}). Keep it to their work.` };
  await setResearch(inviteId, {
    ...lead.research,
    audience: lead.research.audience.map((f) => (f.id === findingId ? { ...f, ...parsed.data } : f)),
    updatedAt: new Date().toISOString(),
    by: "admin",
  });
  revalidatePath("/admin");
  return { ok: true, note: "Saved." };
}

export async function deleteFinding(inviteId: string, findingId: string): Promise<LeadActionState> {
  await guard();
  const lead = await current(inviteId);
  if (!lead?.research) return { error: "This lead has no research to edit." };
  await setResearch(inviteId, {
    ...lead.research,
    audience: lead.research.audience.filter((f) => f.id !== findingId),
    updatedAt: new Date().toISOString(),
    by: "admin",
  });
  revalidatePath("/admin");
  return { ok: true };
}

export async function regenerateInboxFor(inviteId: string): Promise<LeadActionState> {
  await guard();
  const r = await regenerateLeadInbox(inviteId);
  revalidatePath("/admin");
  if (!r) return { error: "No such invite." };
  if (!r.visitors.length) return { note: "No inbox yet." };
  const sum = (k: "updated" | "added" | "removed" | "kept") => r.visitors.reduce((n, v) => n + v[k].length, 0);
  const parts = [
    sum("updated") ? `${sum("updated")} rewritten` : null,
    sum("added") ? `${sum("added")} added` : null,
    sum("removed") ? `${sum("removed")} removed` : null,
    sum("kept") ? `${sum("kept")} kept (already opened)` : null,
  ].filter(Boolean);
  return {
    ok: true,
    note: `${parts.join(", ") || "Nothing to change"}.${r.preparingOpening ? " The Why the designer opening is being prepared again." : ""}`,
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { createAccessCode, revokeAccessCode } from "@/lib/access-codes";
import { proposeLearnings, reviewProposal, setLearningActive, type LearningRunResult } from "@/lib/agent/learnings";
import { isAdmin } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { ensureDemoInvite, resetDemo, switchDemo } from "@/lib/demo";

/* Every action re-checks the admin cookie: the proxy gates the page, but a
   server action is its own endpoint. */
async function guard() {
  if (!(await isAdmin())) throw new Error("Not authorized");
}

export type CodeFormState = { code?: string; label?: string; error?: string };

export async function createCode(_prev: CodeFormState, data: FormData): Promise<CodeFormState> {
  await guard();
  const label = String(data.get("label") ?? "").trim();
  if (!label) return { error: "Who is this code for?" };
  const row = await createAccessCode(label, String(data.get("note") ?? ""));
  revalidatePath("/admin");
  return { code: row.code, label: row.label };
}

export async function revokeCode(id: string) {
  await guard();
  await revokeAccessCode(id);
  revalidatePath("/admin");
}

export async function setBlocked(visitorId: string, blocked: boolean) {
  await guard();
  const db = await getDb();
  await db
    .update(schema.visitors)
    .set({ blockedAt: blocked ? new Date() : null })
    .where(eq(schema.visitors.id, visitorId));
  revalidatePath("/admin");
}

export async function runLearnings(): Promise<LearningRunResult> {
  await guard();
  const result = await proposeLearnings();
  revalidatePath("/admin");
  return result;
}

export async function review(id: string, approve: boolean) {
  await guard();
  await reviewProposal(id, approve);
  revalidatePath("/admin");
  revalidatePath("/agent/memory");
}

export async function toggleLearning(id: string, active: boolean) {
  await guard();
  await setLearningActive(id, active);
  revalidatePath("/admin");
  revalidatePath("/agent/memory");
}

/* ── The demo account (lib/demo) ─────────────────────────────────────────── */

export type DemoState = { note?: string; error?: string };

const NO_PASSWORD = "Set DEMO_INVITE_PASSWORD first: the demo account signs in with it.";

export async function createDemoAccount(): Promise<DemoState> {
  await guard();
  const invite = await ensureDemoInvite();
  revalidatePath("/admin");
  return invite ? { note: "Demo account ready." } : { error: NO_PASSWORD };
}

export async function resetDemoInbox(): Promise<DemoState> {
  await guard();
  const r = await resetDemo();
  revalidatePath("/admin");
  if (!r) return { error: "There's no demo account yet." };
  return { note: r.visitors ? "Conversation reset: sign in again for a first visit." : "Nothing to reset: the demo hasn't signed in yet." };
}

export async function switchDemoScenario(_prev: DemoState, data: FormData): Promise<DemoState> {
  await guard();
  const company = String(data.get("company") ?? "").trim();
  const role = String(data.get("role") ?? "").trim();
  if (!company) return { error: "Which company should the demo be from?" };
  const r = await switchDemo({ company, role });
  revalidatePath("/admin");
  if (!r) return { error: NO_PASSWORD };
  if (r.seed.seeded === "copied") {
    return { note: `Now ${company}${role ? `, ${role}` : ""}: research copied from another ${r.seed.from} invite, and the conversation is reset.` };
  }
  return {
    note: `Now ${company}${role ? `, ${role}` : ""}, with no research yet: send a package to the demo's invite (PATCH /api/agent/invites/:id/research) to personalize it. The conversation is reset.`,
  };
}

"use server";

import { getProjects } from "@/lib/content";
import { parseInviteDraft, researchFromDraft, teaserFromWelcome, type InviteDraft } from "@/lib/invite-link";
import { setInviteTeaser } from "@/lib/invites";
import { finishLead } from "@/lib/lead-intake";
import { createLead } from "@/lib/leads";
import { accept } from "@/lib/research/package";

export type InviteFormState = { error?: string; url?: string; password?: string };

const fields = ["name", "email", "company", "role", "jobUrl", "companyUrl", "linkedin", "notes", "welcome", "projects"] as const;

export async function createInviteFromForm(_prev: InviteFormState, data: FormData): Promise<InviteFormState> {
  const known = new Set(getProjects().map((project) => project.slug));
  const draft = parseInviteDraft(Object.fromEntries(fields.map((key) => [key, String(data.get(key) ?? "")])), known);
  if (!draft.name) return { error: "Add the person's name." };
  const input = researchFromDraft(draft);
  const taken = input ? accept(input, null, "replace", "admin") : null;
  if (taken && !taken.ok) {
    return { error: "That welcome mentions something personal. Take it out and try again." };
  }
  try {
    const lead = await createLead({
      name: draft.name,
      email: draft.email || null,
      company: draft.company || null,
      role: draft.role || null,
      jobUrl: draft.jobUrl || null,
      companyUrl: draft.companyUrl || null,
      linkedin: draft.linkedin || null,
      notes: draft.notes || null,
      source: "assistant_sourced",
      research: taken?.ok ? taken.research : null,
    });
    const teaser = await finishLead(lead.inviteId, taken?.ok ? taken.research : null);
    if (!teaser) {
      const fallback = teaserFromWelcome(draft.welcome, draft.projects);
      if (fallback) await setInviteTeaser(lead.inviteId, fallback);
    }
    return { url: lead.url, password: lead.password };
  } catch (err) {
    console.error("[invite] create from form", err);
    return { error: "Couldn't create the invite. If this is a new deploy, check that the database is connected." };
  }
}

export type { InviteDraft };

import type { ResearchInput } from "@/lib/research/package";
import type { Teaser } from "@/lib/agent/invite-teaser";

/** Fields a coding agent can put on /admin/invites/new so the owner reviews
 *  them instead of retyping the research. Every value is trimmed, clipped,
 *  and stripped of control characters. URLs must be plain http(s). */

export type InviteDraft = {
  name: string;
  email: string;
  company: string;
  role: string;
  jobUrl: string;
  companyUrl: string;
  linkedin: string;
  notes: string;
  welcome: string;
  projects: string[];
};

const EMPTY: InviteDraft = {
  name: "",
  email: "",
  company: "",
  role: "",
  jobUrl: "",
  companyUrl: "",
  linkedin: "",
  notes: "",
  welcome: "",
  projects: [],
};

const LIMITS = {
  name: 120,
  email: 200,
  company: 160,
  role: 160,
  notes: 500,
  welcome: 500,
  url: 2000,
} as const;

export function parseInviteDraft(
  input: Record<string, string | string[] | undefined>,
  knownSlugs?: ReadonlySet<string>,
): InviteDraft {
  const draft: InviteDraft = { ...EMPTY, projects: [] };
  draft.name = clip(text(input.name), LIMITS.name);
  draft.email = clip(text(input.email), LIMITS.email);
  draft.company = clip(text(input.company), LIMITS.company);
  draft.role = clip(text(input.role), LIMITS.role);
  draft.notes = clip(text(input.notes), LIMITS.notes);
  draft.welcome = clip(text(input.welcome ?? input.message), LIMITS.welcome);
  draft.jobUrl = httpUrl(text(input.jobUrl ?? input.job));
  draft.companyUrl = httpUrl(text(input.companyUrl));
  draft.linkedin = httpUrl(text(input.linkedin));
  const slugs = text(input.projects ?? input.caseStudies)
    .split(/[,\s]+/)
    .map((slug) => slug.toLowerCase())
    .filter((slug) => /^[a-z0-9-]{1,80}$/.test(slug));
  const unique = [...new Set(slugs)].slice(0, 10);
  draft.projects = knownSlugs ? unique.filter((slug) => knownSlugs.has(slug)) : unique;
  return draft;
}

export function inviteDraftQuery(draft: InviteDraft): string {
  const params = new URLSearchParams();
  const fields: [keyof InviteDraft, string][] = [
    ["name", draft.name],
    ["email", draft.email],
    ["company", draft.company],
    ["role", draft.role],
    ["jobUrl", draft.jobUrl],
    ["companyUrl", draft.companyUrl],
    ["linkedin", draft.linkedin],
    ["notes", draft.notes],
    ["welcome", draft.welcome],
  ];
  for (const [key, value] of fields) if (value) params.set(key, value);
  if (draft.projects.length) params.set("projects", draft.projects.join(","));
  return params.toString();
}

/** A small research package from the fields the owner can see and edit.
 *  Null when they haven't said anything worth tailoring. */
export function researchFromDraft(draft: InviteDraft): ResearchInput | null {
  if (!draft.welcome && !draft.company && !draft.role && draft.projects.length === 0) return null;
  const welcome = draft.welcome || `Thanks for looking at my work${draft.company ? `, ${draft.company}` : ""}.`;
  const roleLine = [draft.role, draft.company].filter(Boolean).join(" at ");
  return {
    roleSummary: clip(roleLine ? `${roleLine}. ${welcome}` : welcome, 3000),
    ...(draft.company ? { company: draft.company } : {}),
    ...(draft.projects.length ? { emphasis: [`Lead with these case studies: ${draft.projects.join(", ")}`.slice(0, 300)] } : {}),
    plan: [
      { id: "intro", title: "Hello", goal: clip(welcome, 500) },
      {
        id: "work",
        title: "The work",
        goal: "Walk through the case studies that match this role.",
        ...(draft.projects.length ? { projectSlugs: draft.projects } : {}),
      },
      { id: "close", title: "Close", goal: "Invite them to write." },
    ],
    agentInstructions: clip(
      `${welcome} Speak in the first person. ${draft.projects.length ? `Bring up ${draft.projects.join(", ")} before other work.` : ""} Do not invent metrics.`,
      2000,
    ),
  };
}

/** A sign-in teaser from the owner's own words, used when no model has
 *  written one yet. */
export function teaserFromWelcome(welcome: string, projects: string[]): Teaser | null {
  const text = welcome.trim();
  if (!text) return null;
  const short = clip(text, 280);
  return {
    v: 2,
    welcome: short,
    rounds: [{ ask: "What should I look at first?", reply: short, ...(projects[0] ? { project: projects[0] } : {}) }],
    teaser: { ask: "Why this work?", reply: short },
  };
}

function text(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function clip(value: string, max: number): string {
  return [...value].slice(0, max).join("");
}

function httpUrl(value: string): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return url.toString().slice(0, LIMITS.url);
  } catch {
    return "";
  }
}

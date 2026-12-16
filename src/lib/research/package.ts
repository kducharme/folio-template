import { z } from "zod";

/* ── The research package ─────────────────────────────────────────────────────
   the owner's assistant researches every lead outside Folio and sends one package
   with the invite (POST /api/agent/invites) or later (PATCH …/research). It
   is private context for the agent (shaping emphasis, order and tone, never
   quoted). Visitors see one continuous chat guided by research.plan. An older
   package may still include one inbox item; it is stored and not shown as a
   list. Pure functions only: the store is in ./store, and this file is unit tested.
   ─────────────────────────────────────────────────────────────────────────── */

/** Findings below this confidence are kept for review but never reach the agent. */
export const MIN_CONFIDENCE = 0.5;

export const findingInput = z
  .object({
    finding: z.string().trim().min(1).max(600),
    sourceUrl: z.url({ protocol: /^https?$/ }).max(2000),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export const planItemInput = z
  .object({
    /** Accepted for older callers and ignored: the item is always why-<company>. */
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "Lowercase letters, numbers and hyphens, up to 40 characters")
      .optional(),
    title: z.string().trim().min(1).max(80),
    preview: z.string().trim().min(1).max(240),
    /** What the item should cover: a brief for the agent, never shown as is. */
    body: z.string().trim().max(4000).optional(),
  })
  .strict();

const short = z.string().trim().min(1).max(300);

export const planStepInput = z
  .object({
    id: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(120),
    /** What the visitor may see on the current step. */
    goal: z.string().trim().min(1).max(500),
    /** Why this step is here. The chat agent uses it. The visitor does not see it. */
    rationale: z.string().trim().min(1).max(500).optional(),
    projectSlugs: z.array(z.string().trim()).max(10).optional(),
  })
  .strict();

/** When a research package is sent, it must include the assessed plan.
 *  A plain invite omits research and gets the fallback plan instead. */
export function generatedPlanError(research: { plan?: { title?: string; rationale?: string }[] } | null | undefined): string | null {
  if (!research) return null;
  if (!research.plan?.length) {
    return "research.plan is required. Read the portfolio against the role, then write one step per piece of evidence. The count and order come from that assessment, not a fixed four.";
  }
  for (const step of research.plan) {
    if (!step.rationale?.trim()) {
      return `The step "${step.title || "untitled"}" needs a rationale: why this evidence matters for the role. The visitor does not see it; the chat agent does.`;
    }
  }
  return null;
}

export const researchInput = z
  .object({
    roleSummary: z.string().trim().max(3000).optional(),
    company: z.string().trim().max(3000).optional(),
    audience: z.array(findingInput).max(30).optional(),
    emphasis: z.array(short).max(12).optional(),
    avoid: z.array(short).max(12).optional(),
    tone: z.string().trim().max(300).optional(),
    /** Steps written after comparing the portfolio to the role. Required when
     *  this package is sent to the invite API. Count and order are not fixed. */
    plan: z.array(planStepInput).min(1).max(12).optional(),
    /** Custom instructions for the agent's tone and emphasis for this invite. */
    agentInstructions: z.string().trim().max(2000).optional(),
    /** Company logo URL (SVG preferred) for display on invite sign-in page next to the designer's mark. */
    companyLogoUrl: z.url({ protocol: /^https?$/ }).max(2000).optional(),
    /** At most one item: it becomes "Why the designer, for <company>", the second
     *  of the three. Introduction and Reach out are always Folio's own. */
    inbox: z
      .array(planItemInput)
      .max(1, "research.inbox takes one item at most: it becomes the company-specific item (Introduction and Reach out are always written by Folio)")
      .optional(),
  })
  .strict();

export type ResearchInput = z.infer<typeof researchInput>;
export type Finding = z.infer<typeof findingInput> & { id: string };
export type PlanItem = z.infer<typeof planItemInput>;
export type PlanStep = z.infer<typeof planStepInput>;

/** What's stored on the invite: the package, each finding with an id so it
 *  can be edited or deleted on its own. */
export type Research = Omit<ResearchInput, "audience"> & {
  audience: Finding[];
  updatedAt: string;
  /** Who last wrote it. */
  by: "assistant" | "admin" | "legacy";
  /** Ordered conversation plan (optional, new field). */
  plan?: PlanStep[];
  /** Custom agent instructions (optional, new field). */
  agentInstructions?: string;
  /** Company logo URL for display on invite sign-in page (optional). */
  companyLogoUrl?: string;
};

/* ── The guardrail: nothing personal ──────────────────────────────────────────
   The assistant is told the same rule; this catches what slips through. A
   finding about the audience that touches their family, where they live,
   their health, politics or religion is dropped (and reported back), and so
   is an emphasis or avoid line. Visitor-facing text (the inbox plan) and the
   tone are rejected instead, since dropping them would change the inbox.
   Company and role descriptions aren't screened: a company can be in health
   or civic tech, and that's professional. */

const PERSONAL: { reason: string; pattern: RegExp }[] = [
  {
    reason: "family",
    pattern: /\b(wife|husband|spouse|kids?|children|sons?|daughters?|bab(?:y|ies)|pregnan\w*|married|marriage|wedding|famil(?:y|ies)|parenting|parenthood|moms?|dads?|mother|father)\b/i,
  },
  {
    reason: "home location",
    pattern: /\b(lives? in|living in|home in|hometown|neighbou?rhood|moved to|resides?|residence|home address|their home|his home|her home)\b/i,
  },
  {
    reason: "health",
    pattern: /\b(health (?:issues?|conditions?|problems?|scare)|illness|sick|cancer|diagnos\w*|therap(?:y|ist)|surgery|disabilit\w*|chronic|recover(?:y|ing) from|mental health)\b/i,
  },
  {
    reason: "politics",
    pattern: /\b(politic\w*|democrat\w*|republican\w*|partisan|elections?|vot(?:e|ed|ing|er|ers)|left-wing|right-wing|maga)\b/i,
  },
  {
    reason: "religion",
    pattern: /\b(relig\w*|church|faith|pray\w*|christian\w*|catholic\w*|muslim|islam\w*|jewish|judaism|hindu\w*|buddhis\w*|atheis\w*|mormon|bible|scripture|synagogue|mosque|temple)\b/i,
  },
];

export function personalReason(text: string): string | null {
  return PERSONAL.find((p) => p.pattern.test(text))?.reason ?? null;
}

export type Screened = { field: string; text: string; reason: string };

/** The package with anything personal taken out, what was taken out, and
 *  what can't be taken out without changing the visitor's inbox (rejected). */
export function screen(input: ResearchInput): { research: ResearchInput; screened: Screened[]; rejected: Screened[] } {
  const screened: Screened[] = [];
  const rejected: Screened[] = [];
  const keep = <T>(field: string, items: T[] | undefined, text: (t: T) => string) =>
    items?.filter((item, i) => {
      const reason = personalReason(text(item));
      if (reason) screened.push({ field: `${field}[${i}]`, text: text(item), reason });
      return !reason;
    });
  const check = (field: string, text: string | undefined) => {
    const reason = text ? personalReason(text) : null;
    if (reason && text) rejected.push({ field, text, reason });
  };
  check("tone", input.tone);
  input.inbox?.forEach((item, i) => {
    check(`inbox[${i}].title`, item.title);
    check(`inbox[${i}].preview`, item.preview);
    check(`inbox[${i}].body`, item.body);
  });
  return {
    research: {
      ...input,
      audience: keep("audience", input.audience, (f) => f.finding),
      emphasis: keep("emphasis", input.emphasis, (s) => s),
      avoid: keep("avoid", input.avoid, (s) => s),
    },
    screened,
    rejected,
  };
}

/* ── Writing it ───────────────────────────────────────────────────────────── */

const findingId = () => Math.random().toString(36).slice(2, 10);

const withIds = (audience: ResearchInput["audience"]): Finding[] => (audience ?? []).map((f) => ({ ...f, id: findingId() }));

/** A replace: the package as sent. */
export function fromInput(input: ResearchInput, by: Research["by"], now = new Date()): Research {
  return { ...input, audience: withIds(input.audience), updatedAt: now.toISOString(), by };
}

/** A merge: fields that are sent replace the stored ones; audience, emphasis
 *  and avoid add to what's there (the same line twice is kept once); an
 *  inbox plan, when sent, replaces the stored plan. */
export function merge(current: Research | null, input: ResearchInput, by: Research["by"], now = new Date()): Research {
  if (!current) return fromInput(input, by, now);
  const union = (a: string[] | undefined, b: string[] | undefined) => {
    const out = [...(a ?? [])];
    for (const s of b ?? []) if (!out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    return out;
  };
  const known = new Set(current.audience.map((f) => f.finding.toLowerCase()));
  return {
    ...current,
    ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)),
    audience: [...current.audience, ...withIds(input.audience?.filter((f) => !known.has(f.finding.toLowerCase())))],
    emphasis: union(current.emphasis, input.emphasis),
    avoid: union(current.avoid, input.avoid),
    updatedAt: now.toISOString(),
    by,
  };
}

/* ── The company-specific item ────────────────────────────────────────────── */

/** Slugs a package written before the fixed three could use for items that
 *  are now always Folio's own. */
const FOLIO_OWN = new Set(["intro", "welcome", "reach-out"]);

/** The package's copy for the company-specific item, or null for the
 *  default. A package stored when plans could hold several items gives its
 *  first one that isn't an introduction or Reach out. */
export function customItem(research: Pick<Research, "inbox"> | null): PlanItem | null {
  return research?.inbox?.find((i) => !i.slug || !FOLIO_OWN.has(i.slug)) ?? null;
}

/* ── For the agent ────────────────────────────────────────────────────────── */

/** The findings the agent may use: confident enough, newest package first. */
export const usableFindings = (r: Research) => r.audience.filter((f) => f.confidence >= MIN_CONFIDENCE);

/** Whether there's enough to personalize on (otherwise the default experience). */
export const hasSubstance = (r: Research | null): r is Research =>
  !!r && !!(r.roleSummary || r.company || usableFindings(r).length || r.emphasis?.length);

/* ── Taking a package in ──────────────────────────────────────────────────── */

export type Accepted =
  | { ok: true; research: Research; screened: Screened[] }
  | { ok: false; rejected: Screened[] };

/** A package from the API, screened, then stored as sent (replace) or folded
 *  into what's there (merge). */
export function accept(input: ResearchInput, current: Research | null, mode: "replace" | "merge", by: Research["by"]): Accepted {
  const { research, screened, rejected } = screen(input);
  if (rejected.length) return { ok: false, rejected };
  return { ok: true, research: mode === "merge" ? merge(current, research, by) : fromInput(research, by), screened };
}

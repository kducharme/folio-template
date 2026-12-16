import "server-only";

import { tool } from "ai";
import { count, eq } from "drizzle-orm";
import { z } from "zod";

import { toolResultSchema, type Block, type ToolResult } from "@/components/blocks/schema";
import { companyOf, getAbout, getCompanies, getKnowledge, getProject, getProjects, isTodo, mediaSrc, type Project, type Visual } from "@/lib/content";
import { designerBranding, realDesignerPhrase } from "@/lib/designer";
import { getDb, schema } from "@/lib/db";
import { workHref } from "@/lib/paths";
import { isSource, projectSource, sourceIndex, validSources } from "@/lib/sources";
import { getSkill, getSkills } from "@/lib/skills";
import { describeTheme, parseTheme, themePatchSchema, type Theme } from "@/lib/theme";

import { createView } from "@/lib/case-views";
import { addItem, completeItem, topics, type MoveResult } from "@/lib/inbox";

import { fetchPosting, JdError } from "@/lib/job-description";

import { fitBriefResult, writeFitBrief } from "./fit-brief";
import { ungroundedNumbers } from "./grounding";
import { emptyShown, type Shown } from "./shown";

/** The emoji the agent can react with (never ✨). */
export const REACTIONS = ["❤️", "👍", "😂", "🙌", "👀", "🔥", "🎉", "🙏"] as const;

export type AgentToolContext = {
  visitorId: string;
  /** The hidden opening turn: nothing worth remembering has been said yet. */
  welcome?: boolean;
  /** The visitor turned memory off (Agent → Memory): nothing is saved. */
  offRecord?: boolean;
  /** What earlier turns already put on screen (lib/agent/shown). */
  shown?: Shown;
  /** the designer invited them about a role and the research on it is approved, so
   *  the agent can map the role to his work (show_role_fit, card notes). */
  fit?: boolean;
  /** The inbox item this conversation belongs to (lib/inbox). */
  item?: { id: string; slug: string };
  /** Evals: the inbox tools answer as if they'd worked, and write nothing. */
  inboxDry?: boolean;
  /** Who's asking, for the email subject on the contact card. */
  visitor?: { name: string; company: string | null };
  /** Hashed caller IP, so composed views share the per-network daily cap. */
  ipHash?: string | null;
};

/** What the inbox tools return to the thread: the inbox after the move, so
 *  the list updates, celebrates and moves on (components/inbox). */
export type InboxToolResult = { inbox: MoveResult & { move: "added" | "completed" | "none" } };

/** What remember returns (not a block result): the thread draws a chip, and
 *  the first time, an explainer of the memory system. */
export type MemoryResult = { memory: { kind: string; note: string; first: boolean } };
/** What load_skill returns to the thread (the steps go to the model only). */
export type SkillResult = { skill: { name: string; description: string } };
/** What restyle_view returns: the theme now in effect. */
export type RestyleResult = { theme: Theme; description: string };

/* ── Block-rendering tools ────────────────────────────────────────────────────
   The model picks WHAT to show; the tool builds the block FROM /content. Most
   blocks carry the designer's words verbatim (a card's summary, a case study section,
   a quote, which must appear in its source word for word). The few the model
   writes (points, before and after) must cite a real source for every line
   and may not state a number the content doesn't. Every result is validated
   against the kit's schema before it leaves the server.

   Blocks live in the thread. The detail panel (the canvas) is only for the
   heavy things: a whole case study to read while chatting, a fit brief, a
   composed view.
   ─────────────────────────────────────────────────────────────────────────── */

const SECTIONS = ["overview", "problem", "approach", "decisions", "outcomes"] as const;

/** Validates a result against the kit, and drops any source id that doesn't
 *  exist, so a block can only ever point at real content. */
function done(result: ToolResult): ToolResult {
  const clean = (blocks: Block[]) => blocks.map((b) => ({ ...b, sources: validSources(b.sources) }));
  return toolResultSchema.parse({
    ...result,
    thread: clean(result.thread ?? []),
    panel: result.panel ? { ...result.panel, blocks: clean(result.panel.blocks) } : undefined,
  });
}

/** A result that draws nothing and tells the model why (already on screen,
 *  a line that isn't in the source, a section the designer hasn't written). */
type Noted = ToolResult & { note?: string };
const noted = (note: string) => ({ thread: [], note }) as unknown as ToolResult;

/** What the model hears back from a block tool on later turns: which blocks
 *  it showed and from where, not the whole payload again (it already has the
 *  content in its instructions). */
function summarize(result: Noted) {
  if (result.note) return { type: "text" as const, value: result.note };
  const all = [...(result.thread ?? []), ...(result.panel?.blocks ?? [])];
  const describe = (b: Block) => {
    const title = "title" in b && b.title ? `"${b.title}"` : "";
    const src = b.sources?.length ? ` from ${b.sources.join(", ")}` : "";
    return `${b.kind}${title ? ` ${title}` : ""}${src}`;
  };
  return {
    type: "text" as const,
    value: all.length
      ? `Shown to the visitor: ${all.map(describe).join("; ")}. They can see it; don't describe it or point to it. If you've already said what you wanted, end your turn with no more text.`
      : "Nothing shown.",
  };
}
const toModelOutput = ({ output }: { output: unknown }) => summarize(output as ToolResult);

function hrefOf(p: Project) {
  const company = companyOf(p);
  return company ? workHref(company.slug, p.slug) : "/";
}

/** Shared impact numbers (not placeholders), so "See the impact" leads somewhere real. */
const hasImpact = (p: Project) => p.impact.some((m) => !isTodo(m.value));

function projectCard(p: Project, note?: string): Block {
  return {
    note,
    kind: "card",
    sources: [projectSource(p.slug)],
    logo: p.logo,
    badges: p.badges,
    eyebrow: `${p.company} · ${p.role}`,
    title: p.title,
    body: isTodo(p.summary) ? "I haven't written this one up yet." : p.summary,
    meta: isTodo(p.dates) ? undefined : [p.dates],
    tags: p.tags.slice(0, 6),
    href: hrefOf(p),
    actions: [
      { type: "link" as const, label: "View project", href: hrefOf(p) },
      ...(hasImpact(p) ? [{ type: "link" as const, label: "See the impact", href: `${hrefOf(p)}?view=impact` }] : []),
    ],
  };
}

/** Pictures of a project's work as a gallery block, two across at most per row. */
function galleryOf(p: Project, visuals: Visual[], title?: string): Block {
  return {
    kind: "gallery",
    sources: [...new Set(visuals.map((v) => projectSource(p.slug, v.section)))],
    title,
    images: visuals.map((v) => ({
      src: mediaSrc(p.slug, v.file),
      alt: v.alt ?? v.caption,
      caption: v.caption,
      width: v.width,
      height: v.height,
    })),
  };
}

/** A whole case study for the canvas: the impact tiles, every written
 *  section with its pictures, and a way to the full page. The agent's
 *  open_case_study and a project link clicked on Home (api/case-study) both
 *  draw this. */
export function caseStudyPanel(p: Project): NonNullable<ToolResult["panel"]> {
  const sections = SECTIONS.flatMap((id) => {
    const s = sectionOf(p, id);
    return s && s.body.split("\n").some((line) => line.trim() && !isTodo(line.trim())) ? [s] : [];
  });
  const blocks: Block[] = [
    ...(p.impact.some((m) => !isTodo(m.value))
      ? [{ kind: "metric" as const, sources: [projectSource(p.slug, "outcomes")], items: p.impact.filter((m) => !isTodo(m.value)).slice(0, 4) }]
      : []),
    ...sections.flatMap((s): Block[] => {
      const pictures = p.visuals.filter((v) => v.section === s.id);
      return [
        { kind: "section", sources: [projectSource(p.slug, s.id)], title: s.title, body: s.body, pending: isTodo(s.body) },
        ...(pictures.length ? [galleryOf(p, pictures.slice(0, 4))] : []),
      ];
    }),
    { kind: "actions", items: [{ type: "link", label: "Open the project page", href: hrefOf(p) }] },
  ];
  return { logo: p.logo, title: p.title, subtitle: "Case study", blocks: blocks.slice(0, 12), caseStudy: p.slug };
}

function sectionOf(p: Project, id: (typeof SECTIONS)[number]) {
  return p.sections.find((s) => s.id === id) ?? null;
}

/** How to reach the designer: LinkedIn, and email with the subject written for the
 *  visitor ("Hi the designer, from Riley at Linear"). */
function contactBlock(visitor?: AgentToolContext["visitor"]): Block {
  const about = getAbout();
  const linkedin = about.contact.linkedin;
  const email = about.contact.email;
  const from = visitor?.name.trim() ? `, from ${visitor.name.trim()}${visitor.company ? ` at ${visitor.company}` : ""}` : "";
  const subject = encodeURIComponent(`Hi ${about.name.split(" ")[0]}${from}`);
  const actions = [
    linkedin && !isTodo(linkedin) ? { type: "link" as const, label: "LinkedIn", href: linkedin } : null,
    email && !isTodo(email) ? { type: "link" as const, label: "Email", href: `mailto:${email}?subject=${subject}` } : null,
  ].filter((a) => a !== null);
  return {
    kind: "card",
    sources: ["knowledge/about#contact"],
    eyebrow: about.location && !isTodo(about.location) ? about.location : undefined,
    title: `Reach ${about.name.split(" ")[0]} directly`,
    body: `For anything I couldn't answer, or to talk about a role, ${realDesignerPhrase()} is one message away.`,
    actions: actions.length ? actions : undefined,
  };
}

export function buildTools(ctx: AgentToolContext) {
  const { firstName } = designerBranding();
  const realDesigner = realDesignerPhrase();
  const slugs = getProjects().map((p) => p.slug) as [string, ...string[]];
  const slug = z.enum(slugs).describe("The project's slug");
  const before = ctx.shown ?? emptyShown();
  const again = z
    .boolean()
    .optional()
    .describe("True only when the visitor explicitly asks to see this again");
  const onScreen = (what: string) =>
    noted(
      `${what} is already on screen from earlier in this conversation, so nothing new was drawn. Don't show it again: build on it ("yes, and") with something they haven't seen, like a different project that proves the point, a decision, a before and after, points, a quote, or a section of a case study.`,
    );
  /** A sourced line the model wrote: the source must exist and every number
   *  must be one the designer wrote somewhere. */
  const checkLine = (text: string, source: string) => {
    if (!isSource(source)) return `"${source}" isn't a source id in the content.`;
    const loose = ungroundedNumbers(text);
    return loose.length ? `"${text}" has numbers the content doesn't state (${loose.join(", ")}).` : null;
  };

  /* One turn never shows the same thing twice: a repeat call with the same
     inputs draws nothing and tells the model it's already on screen. */
  const shown = new Set<string>();
  const once = <I,>(name: string, run: (input: I) => Promise<ToolResult>) => async (input: I) => {
    const key = `${name}:${JSON.stringify(input)}`;
    if (shown.has(key)) return { thread: [], note: "Already shown in this turn; don't call it again." } as unknown as ToolResult;
    shown.add(key);
    return run(input);
  };

  /* Skills loaded this turn. A gated tool runs only once its procedure is in
     the model's context, so it's always used the way the skill describes. */
  const loaded = new Set<string>();
  const gated = <I,>(skill: string, run: (input: I) => Promise<ToolResult>) => async (input: I) => {
    if (!loaded.has(skill)) {
      return { thread: [], note: `Call load_skill with "${skill}" first, then call this again.` } as unknown as ToolResult;
    }
    return run(input);
  };
  const skillNames = getSkills().map((s) => s.name) as [string, ...string[]];

  const all = {
    load_skill: tool({
      description:
        "Load the steps for one of your skills (listed under Skills in your instructions) before handling that situation. Call it first, then follow the steps it returns.",
      inputSchema: z.object({ name: z.enum(skillNames) }),
      toModelOutput: ({ output }) => {
        const s = getSkill((output as SkillResult).skill.name);
        return { type: "text", value: s ? `Steps for ${s.name}:\n${s.steps}` : "No such skill." };
      },
      execute: async ({ name }): Promise<SkillResult> => {
        loaded.add(name);
        const s = getSkill(name)!;
        return { skill: { name: s.name, description: s.description } };
      },
    }),

    fit_brief: tool({
      toModelOutput: ({ output }) => {
        const r = output as ToolResult & { note?: string };
        if (r.note) return { type: "text", value: r.note };
        const table = r.panel?.blocks.find((b) => b.kind === "table");
        const rows = table && table.kind === "table" ? table.rows.map((x) => `${x.requirement}: ${x.fit}`).join("; ") : "";
        return { type: "text", value: `Opened the fit brief "${r.panel?.subtitle}" in the panel (their role is already saved to memory; don't call remember for it). ${rows}` };
      },
      description:
        "Map my experience to a role from its job description: each requirement rated strong, partial or gap with evidence from the content, opened in the panel. Requires the fit-brief skill.",
      inputSchema: z.object({
        jobDescription: z.string().min(40).max(8000).describe("The job description or the role's requirements, as the visitor gave them"),
        company: z.string().max(80).optional(),
        role: z.string().max(120).optional(),
      }),
      execute: gated("fit-brief", once("fit_brief", async (input) => {
        const brief = await writeFitBrief(input);
        const db = await getDb();
        const what = brief.company ? `${brief.role} at ${brief.company}` : brief.role;
        if (!ctx.offRecord) {
          await db.insert(schema.memories).values({
            visitorId: ctx.visitorId,
            kind: "visitor",
            note: `Hiring for ${what}; I wrote them a fit brief.`.slice(0, 240),
          });
        }
        await db.insert(schema.events).values({
          visitorId: ctx.visitorId,
          type: "fit_brief",
          data: {
            role: brief.role,
            company: brief.company,
            strengths: brief.requirements.map((r) => r.strength),
          },
        });
        return done(fitBriefResult(brief));
      })),
    }),

    compose_view: tool({
      toModelOutput: ({ output }) => {
        const r = output as ToolResult & { note?: string };
        return { type: "text", value: r.note ?? `Opened the view "${r.panel?.subtitle}" in the panel; it's also saved as a tab on the project page.` };
      },
      description:
        "Compose a custom view of one project for this visitor (just the numbers, the key decisions, a one-minute version, for an engineering audience…), opened in the panel and saved as their own tab on the project page. Requires the compose-view skill.",
      inputSchema: z.object({
        slug,
        request: z.string().min(3).max(400).describe("What the visitor wants the view to focus on, in their words"),
      }),
      execute: gated("compose-view", once("compose_view", async ({ slug, request }) => {
        const p = getProject(slug)!;
        const result = await createView(ctx.visitorId, slug, request, ctx.ipHash ?? null);
        if ("error" in result) return { thread: [], note: result.error } as unknown as ToolResult;
        const href = `${hrefOf(p)}?view=${result.view.id}`;
        return done({
          thread: [],
          panel: {
            logo: p.logo,
            title: p.title,
            subtitle: result.view.title,
            blocks: [...result.view.blocks, { kind: "actions", items: [{ type: "link", label: "Open it on the project page", href }] }],
          },
        });
      })),
    }),

    show_project_card: tool({
      toModelOutput,
      description:
        "Show projects. One slug draws a full card; two or more draw a carousel showing one project card at a time that the visitor can step through, which is the default for 'here are a few'. Use it when the visitor asks what I've worked on, which project is strongest, or a project comes up for the first time. Keep it to three unless they ask for more. A project whose card is already on screen is skipped: go deeper on it with another block instead.",
      inputSchema: z.object({
        slugs: z.array(slug).min(1).max(6).describe("Projects to show, in the order to show them"),
        again,
        notes: z
          .array(z.object({ slug, note: z.string().min(10).max(240) }))
          .max(6)
          .optional()
          .describe("Only when <visitor-context> is present: one sentence per project on why it matters for the role they're hiring for, from what it says to emphasize and my content. No numbers the content doesn't state."),
      }),
      execute: once("show_project_card", async ({ slugs, again: repeat, notes }) => {
        /* A note only for a visitor with research behind them, and only when it
           states nothing the content doesn't. */
        const noteFor = (s: string) => {
          const n = ctx.fit ? notes?.find((x) => x.slug === s)?.note : undefined;
          return n && !ungroundedNumbers(n).length ? n : undefined;
        };
        const fresh = repeat ? slugs : slugs.filter((s) => !before.cards.has(s));
        if (!fresh.length) return onScreen(`The card for ${slugs.join(", ")}`);
        const ps = fresh.flatMap((s) => (getProject(s) ? [getProject(s)!] : []));
        if (ps.length === 1) return done({ thread: [projectCard(ps[0], noteFor(ps[0].slug))] });
        return done({
          thread: [
            {
              kind: "carousel",
              sources: ps.map((p) => projectSource(p.slug)),
              items: ps.map((p) => ({
                logo: p.logo,
                badges: p.badges,
                eyebrow: p.company,
                title: p.title,
                subtitle: `${p.company} · ${p.role}`.slice(0, 160),
                body: isTodo(p.summary) ? undefined : p.summary.length > 260 ? `${p.summary.slice(0, 257).trimEnd()}…` : p.summary,
                metric: p.impact[0] ? { value: p.impact[0].value, label: p.impact[0].label } : undefined,
                href: hrefOf(p),
                secondary: hasImpact(p) ? { label: "See the impact", href: `${hrefOf(p)}?view=impact` } : undefined,
                note: noteFor(p.slug),
              })),
            },
          ],
        });
      }),
    }),

    show_case_study_section: tool({
      toModelOutput,
      description:
        "Show one section of a project's case study (overview, problem, approach, decisions or outcomes) inline in the conversation, in my own words from the content. Use it when the visitor wants depth on one part of a project. A section I haven't written isn't shown; say so plainly and offer what is written.",
      inputSchema: z.object({
        slug,
        section: z.enum(SECTIONS).describe("Which part of the case study"),
      }),
      execute: once("show_case_study_section", async ({ slug, section }) => {
        const p = getProject(slug)!;
        const s = sectionOf(p, section);
        const written = (id: (typeof SECTIONS)[number]) => {
          const x = sectionOf(p, id);
          return x && x.body.split("\n").some((line) => line.trim() && !isTodo(line.trim()));
        };
        if (!s || !written(section)) {
          const others = SECTIONS.filter((id) => id !== section && written(id));
          return noted(
            `I haven't written the ${section} for ${p.title} yet, so nothing was shown. Say so in a sentence${others.length ? ` and offer what is written: ${others.join(", ")}` : ""}.`,
          );
        }
        if (before.sections.has(`${slug}#${section}`)) return onScreen(`The ${section} of ${p.title}`);
        const pictures = p.visuals.filter((v) => v.section === section && !before.visuals.has(`${slug}/${v.id}`)).slice(0, 2);
        return done({
          thread: [
            { kind: "section", sources: [projectSource(p.slug, s.id)], eyebrow: p.title, title: s.title, body: s.body, pending: isTodo(s.body) },
            ...(pictures.length ? [galleryOf(p, pictures)] : []),
          ],
        });
      }),
    }),

    open_case_study: tool({
      toModelOutput,
      description:
        "Open a project's whole case study in the canvas beside the conversation, every written section in my words from the content, so the visitor can read it while you keep talking. Only when they ask to see or read the full case study (\"show me the whole thing\", \"can I read it\"); for one part, use show_case_study_section, and for a summary, answer inline.",
      inputSchema: z.object({ slug }),
      execute: once("open_case_study", async ({ slug }) => done({ panel: caseStudyPanel(getProject(slug)!), thread: [] })),
    }),

    show_visuals: tool({
      toModelOutput,
      description:
        "Show pictures of the work inline: screens, prototypes, workshop boards and research artifacts from a project's `visuals` list (its frontmatter has each one's id, section and caption). Pick one to four that make the point, by id, or name a section for its pictures. Use it when the visitor wants to see the work, how something looked, the process, or when a picture shows it better than words. Projects without visuals can't use it. Each picture carries its caption, so your lead-in is one sentence on what to notice or why it mattered, never a list of what the pictures are.",
      inputSchema: z.object({
        slug,
        ids: z.array(z.string()).max(4).optional().describe("Visual ids from the project's visuals list"),
        section: z.enum(SECTIONS).optional().describe("Or: the pictures under this section"),
      }),
      execute: once("show_visuals", async ({ slug, ids, section }) => {
        const p = getProject(slug)!;
        if (!p.visuals.length) return noted(`${p.title} has no visuals yet, so nothing was shown. Describe it in words instead.`);
        const picked = ids?.length
          ? ids.flatMap((id) => p.visuals.filter((v) => v.id === id))
          : p.visuals.filter((v) => !section || v.section === section);
        const fresh = picked.filter((v) => !before.visuals.has(`${slug}/${v.id}`)).slice(0, 4);
        if (!picked.length) {
          return noted(`None of those are in ${p.title}'s visuals (${p.visuals.map((v) => v.id).join(", ")}). Nothing was shown.`);
        }
        if (!fresh.length) return onScreen(`Those pictures of ${p.title}`);
        return done({ thread: [galleryOf(p, fresh)] });
      }),
    }),

    show_highlights: tool({
      toModelOutput,
      description:
        "Show the TL;DR headline results as metric tiles. Use it to welcome a new visitor or when someone asks for the quick version or the highlights. Once per conversation: if it's already on screen, nothing is drawn.",
      inputSchema: z.object({}),
      execute: once("show_highlights", async () => {
        if (before.highlights) return onScreen("The highlights");
        const tldr = getKnowledge().find((k) => k.slug === "tldr");
        const blocks: Block[] = [];
        /* Just the numbers: no title (the agent's own sentence leads in),
           placeholders left out until the designer fills them, three across. */
        const items = (tldr?.metrics ?? []).filter((m) => !isTodo(m.value)).slice(0, 3);
        if (items.length) {
          blocks.push({ kind: "metric", sources: ["knowledge/tldr#highlights"], items });
        }
        return done({ thread: blocks });
      }),
    }),

    show_timeline: tool({
      toModelOutput,
      description:
        "Show my career as a timeline: each company, my role, dates and a one-line summary, linked to its work. Use it for background, 'walk me through your career', or 'where have you worked'.",
      inputSchema: z.object({}),
      execute: once("show_timeline", async () =>
        before.timeline ? onScreen("The career timeline") : done({
          thread: [
            {
              kind: "timeline",
              sources: getCompanies().map((c) => `companies/${c.slug}`),
              title: "Where I've worked",
              items: getCompanies().map((c) => ({
                when: isTodo(c.dates) ? "" : c.dates,
                title: `${c.name} · ${c.role}`,
                detail: c.summary,
                href: c.projects.length ? workHref(c.slug) : undefined,
              })),
            },
          ],
        })),
    }),

    show_impact: tool({
      toModelOutput,
      description:
        "Show a project's headline results as metric tiles, exactly as written in the content. Use it when someone asks about results, impact or outcomes for a specific project.",
      inputSchema: z.object({ slug }),
      execute: once("show_impact", async ({ slug }) => {
        const p = getProject(slug)!;
        if (!p.impact.length) {
          return done({ thread: [{ kind: "callout", tone: "info", body: `I haven't written up results for ${p.title} yet.` }] });
        }
        return done({ thread: [{ kind: "metric", sources: [projectSource(p.slug, "outcomes")], title: p.title, items: p.impact.slice(0, 4) }] });
      }),
    }),

    compare_projects: tool({
      toModelOutput,
      description:
        "Compare two to four projects side by side in a table inline (project, role, focus, headline result). Use it when someone asks how projects compare or which is most relevant to them.",
      inputSchema: z.object({ slugs: z.array(slug).min(2).max(4) }),
      execute: once("compare_projects", async ({ slugs }) => {
        const ps = slugs.map((s) => getProject(s)!).filter(Boolean);
        return done({
          thread: [
            {
              kind: "table",
              sources: ps.map((p) => projectSource(p.slug)),
              columns: [
                { key: "project", label: "Project" },
                { key: "role", label: "Role" },
                { key: "focus", label: "Focus" },
                { key: "result", label: "Headline result" },
              ],
              rows: ps.map((p) => {
                const result = p.impact.find((m) => !isTodo(m.value));
                return {
                  project: `${p.company}: ${p.title}`,
                  role: p.role,
                  focus: p.tags.slice(0, 3).join(", "),
                  result: result ? `${result.value} ${result.label.toLowerCase()}` : "Not shared yet",
                };
              }),
            },
          ],
        });
      }),
    }),

    show_points: tool({
      toModelOutput,
      description:
        "Make a point in two to four numbered points, each a short bold line and one sentence, backed by a source in the content and, when a project proves it, linked to that project. For reasons (why hire you, why agents), principles (how you work, how you design for agents), or steps. Write them in my first person, from the content only: every point cites the source it comes from and states no number the content doesn't.",
      inputSchema: z.object({
        title: z.string().max(80).optional().describe("A short label for the set, only if it helps (\"Three reasons\")"),
        points: z
          .array(
            z.object({
              title: z.string().min(2).max(100).describe("The point in a few words (under about 60 characters)"),
              body: z.string().min(2).max(400).describe("One sentence that backs it up (under about 200 characters)"),
              source: z.string().describe("The source id it comes from, e.g. projects/example#approach"),
              project: slug.optional().describe("The project that proves it, to link to"),
            }),
          )
          .min(2)
          .max(4),
      }),
      execute: once("show_points", async ({ title, points }) => {
        const problems = points.flatMap((p) => {
          const issue = checkLine(`${p.title} ${p.body}`, p.source);
          return issue ? [issue] : [];
        });
        if (problems.length) return noted(`Nothing was shown: ${problems.join(" ")} Fix those points and call show_points again.`);
        return done({
          thread: [
            {
              kind: "points",
              sources: [...new Set(points.map((p) => p.source))],
              title,
              items: points.map((pt) => {
                const p = pt.project ? getProject(pt.project) : undefined;
                return { title: pt.title, body: pt.body, href: p ? hrefOf(p) : undefined, label: p?.title };
              }),
            },
          ],
        });
      }),
    }),

    show_quote: tool({
      toModelOutput,
      description:
        "Pull one line out of the content as a quote, set large, with where it's from. For a belief or principle worth reading on its own (how I think about agents, design, working with engineering). The text must appear in that source word for word: copy it exactly, one or two sentences.",
      inputSchema: z.object({
        source: z.string().describe("The source id the line is in, e.g. knowledge/design-philosophy#principles"),
        text: z.string().min(10).max(400).describe("The exact line, copied from the source"),
      }),
      execute: once("show_quote", async ({ source, text }) => {
        const src = sourceIndex().get(source);
        if (!src) return noted(`"${source}" isn't a source id in the content. Nothing was shown.`);
        if (before.quotes.has(source)) return onScreen(`A quote from ${src.label}`);
        const flat = (t: string) =>
          t.replace(/[*_`#>]/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();
        const line = text.trim().replace(/^["“]|["”]$/g, "");
        if (!flat(src.body).includes(flat(line))) {
          return noted(`That line isn't in ${source} word for word, so nothing was shown. Quote it exactly or answer in your own words.`);
        }
        return done({ thread: [{ kind: "quote", sources: [source], text: line, attribution: src.label }] });
      }),
    }),

    show_before_after: tool({
      toModelOutput,
      description:
        "Show where a project started and where it landed, side by side: the problem before, the result after, a sentence or two each in my words, from that project's problem and outcomes (or approach) only. For 'what changed', 'what was the impact', or to make a project's story concrete. No numbers the content doesn't state.",
      inputSchema: z.object({
        slug,
        before: z.string().min(10).max(400).describe("Where it started: the problem, in a sentence or two (under about 220 characters)"),
        after: z.string().min(10).max(400).describe("Where it landed: the result or what's true now (under about 220 characters)"),
      }),
      execute: once("show_before_after", async ({ slug, before: was, after: now }) => {
        const p = getProject(slug)!;
        if (before.beforeAfter.has(slug)) return onScreen(`The before and after for ${p.title}`);
        const loose = ungroundedNumbers(`${was} ${now}`);
        if (loose.length) return noted(`Nothing was shown: ${loose.join(", ")} isn't in the content. Rewrite without it.`);
        const ids = (["problem", "outcomes", "approach"] as const).flatMap((id) => (sectionOf(p, id) ? [projectSource(p.slug, id)] : []));
        return done({
          thread: [
            {
              kind: "contrast",
              sources: ids,
              title: p.title,
              before: { label: "Before", body: was },
              after: { label: "After", body: now },
              href: hrefOf(p),
            },
          ],
        });
      }),
    }),

    ...(ctx.fit
      ? {
          show_role_fit: tool({
            toModelOutput,
            description:
              "Map the role they're hiring for to my work: three or four rows, each one thing the role asks for (from what <visitor-context> says the role needs, in plain words) beside the work that shows it (one sentence from my content, citing its source, linked to the project). The role only: never their company's news or their people. Lead a personal welcome with it, or use it when they ask how I'd fit.",
            inputSchema: z.object({
              title: z.string().max(80).optional(),
              rows: z
                .array(
                  z.object({
                    need: z.string().min(3).max(160).describe("What the role asks for"),
                    evidence: z.string().min(10).max(400).describe("The work that shows it, one sentence in my first person"),
                    source: z.string().describe("Source id for the evidence from the content, e.g. projects/example#approach"),
                    project: slug.optional().describe("The project to link to"),
                  }),
                )
                .min(2)
                .max(4),
            }),
            execute: once("show_role_fit", async ({ title, rows }: { title?: string; rows: { need: string; evidence: string; source: string; project?: string }[] }) => {
              const problems = rows.flatMap((r) => {
                const issue = checkLine(r.evidence, r.source);
                return issue ? [issue] : [];
              });
              if (problems.length) return noted(`Nothing was shown: ${problems.join(" ")} Fix those rows and call show_role_fit again.`);
              return done({
                thread: [
                  {
                    kind: "fit",
                    sources: [...new Set(rows.map((r) => r.source))],
                    title,
                    rows: rows.map((r) => {
                      const p = r.project ? getProject(r.project) : undefined;
                      return { need: r.need, evidence: r.evidence, href: p ? hrefOf(p) : undefined, label: p?.title };
                    }),
                  },
                ],
              });
            }),
          }),
        }
      : {}),

    suggest_questions: tool({
      /* Always the last thing in a turn. */
      toModelOutput: () => ({ type: "text", value: "The questions are showing. Your turn is finished: write nothing else." }),
      description:
        "Offer two or three follow-up questions as tappable chips. Write them in the visitor's voice and keep each short: three to six words, about 32 characters at most, since they show in full, only about things the content can actually answer. Use it at the end of a welcome or when the visitor seems unsure what to ask.",
      inputSchema: z.object({
        questions: z.array(z.string().min(3).max(60)).min(2).max(3),
      }),
      execute: once("suggest_questions", async ({ questions }) =>
        done({
          thread: [
            { kind: "actions", items: questions.map((q) => ({ type: "prompt" as const, label: q, prompt: q })) },
          ],
        })),
    }),

    show_contact: tool({
      toModelOutput,
      description:
        `Show how to reach ${realDesigner} (LinkedIn, and email with the subject filled in for them). Use it when the visitor asks how to get in touch or about next steps, or asks something the content doesn't cover. Once per conversation unless they ask again.`,
      inputSchema: z.object({ again }),
      execute: once("show_contact", async ({ again: repeat }) =>
        before.contact && !repeat ? onScreen("The contact card") : done({ thread: [contactBlock(ctx.visitor)] }),
      ),
    }),

    read_job_posting: tool({
      description:
        "Read a job posting from a link the visitor shared (Greenhouse, Lever, Ashby, a company careers page). Returns the posting's title and text so you can run the fit-brief skill on it. LinkedIn can't be read: ask them to paste or attach the description instead.",
      inputSchema: z.object({ url: z.string().url().max(2000) }),
      toModelOutput: ({ output }) => {
        const o = output as { posting?: { title: string; text: string }; error?: string };
        return {
          type: "text",
          value: o.posting
            ? `Job posting: ${o.posting.title}\n\n${o.posting.text}`
            : `Couldn't read it: ${o.error}. Tell the visitor that in a sentence and ask them to paste or attach the description.`,
        };
      },
      execute: async ({ url }) => {
        try {
          return { thread: [], posting: await fetchPosting(url) };
        } catch (err) {
          return { thread: [], error: err instanceof JdError ? err.message : "The page didn't load" };
        }
      },
    }),

    add_inbox_item: tool({
      description:
        "Add a topic to the visitor's inbox as its own item, when they show real interest in something that deserves its own conversation and isn't already in their inbox (it's listed in <inbox>). Write a one-line preview in my voice that makes them want to open it, and the reason you added it (for the portfolio owner). At most one per turn, never in an item's opening turn, and say so in a short clause (\"I've added it to your inbox so we can go deep there\"). Topics: " +
        Object.entries(topics())
          .map(([slug, t]) => `${slug} (${t.title})`)
          .join(", ") +
        ".",
      inputSchema: z.object({
        topic: z.enum(Object.keys(topics()) as [string, ...string[]]),
        preview: z.string().min(10).max(140).describe("One line in my voice, shown under the title"),
        reason: z.string().min(5).max(200).describe("Why you added it: what they asked or showed interest in"),
      }),
      toModelOutput: ({ output }) => {
        const r = (output as InboxToolResult).inbox;
        return { type: "text", value: r.move === "added" ? `Added "${r.item?.title}" to their inbox. Mention it in a short clause; don't call it again this turn.` : `Nothing was added: ${r.note}` };
      },
      execute: async ({ topic, preview, reason }): Promise<InboxToolResult> => {
        if (ctx.welcome || !ctx.item) {
          return { inbox: { items: [], inboxZeroAt: null, item: null, reachedZero: false, next: null, move: "none", note: "Not in an item's opening turn." } };
        }
        const loose = ungroundedNumbers(preview);
        if (loose.length) {
          return { inbox: { items: [], inboxZeroAt: null, item: null, reachedZero: false, next: null, move: "none", note: `the preview has numbers the content doesn't state (${loose.join(", ")}).` } };
        }
        if (ctx.inboxDry) {
          const t = topics()[topic];
          const item = { id: `dry-${topic}`, slug: topic, title: t.title, preview, kind: "added" as const, status: "unread" as const, position: 20, reason, body: null, source: "agent" as const, createdAt: new Date().toISOString(), openedAt: null, completedAt: null };
          return { inbox: { items: [], inboxZeroAt: null, item, reachedZero: false, next: null, move: "added" } };
        }
        const r = await addItem(ctx.visitorId, { topic, preview, reason, source: "agent" });
        return { inbox: { ...r, move: r.note ? "none" : "added" } };
      },
    }),

    complete_inbox_item: tool({
      description:
        "Mark the item this conversation belongs to as done, once its goal is met (the goal is in <inbox>). Never in its opening turn. The visitor sees a small celebration and moves on to their next item, so make your last sentence a natural wrap-up, and don't ask a question you expect answered here.",
      inputSchema: z.object({}),
      toModelOutput: ({ output }) => {
        const r = (output as InboxToolResult).inbox;
        if (r.move !== "completed") return { type: "text", value: `Nothing changed: ${r.note}` };
        return {
          type: "text",
          value: r.reachedZero
            ? "Done, and that was the last one: they've hit inbox zero. Your turn is finished."
            : `Done. Next up for them: "${r.next?.title ?? "nothing"}". Your turn is finished.`,
        };
      },
      execute: async (): Promise<InboxToolResult> => {
        if (ctx.welcome || !ctx.item) {
          return { inbox: { items: [], inboxZeroAt: null, item: null, reachedZero: false, next: null, move: "none", note: "An item can't be finished in its opening turn." } };
        }
        if (ctx.inboxDry) {
          return { inbox: { items: [], inboxZeroAt: null, item: null, reachedZero: false, next: null, move: "completed" } };
        }
        const r = await completeItem(ctx.visitorId, ctx.item.id, "agent");
        if (!r) return { inbox: { items: [], inboxZeroAt: null, item: null, reachedZero: false, next: null, move: "none", note: "That item isn't theirs." } };
        return { inbox: { ...r, move: r.note ? "none" : "completed" } };
      },
    }),

    react: tool({
      description:
        "React to the visitor's last message with one emoji, the way a person would in a chat: ❤️ for thanks or something kind, 😂 for a joke, 👍 for a clear ask or a good point, 🙌 for good news, 👀 for something intriguing, 🔥 for something impressive, 🎉 for a milestone, 🙏 for patience or a favor. Sparingly: only where a person would react, at most once a turn, and still answer in words unless the message needs nothing more.",
      inputSchema: z.object({ emoji: z.enum(REACTIONS) }),
      toModelOutput: ({ output }) => ({ type: "text", value: `Reacted ${(output as { reaction: string }).reaction}. Don't mention it.` }),
      execute: async ({ emoji }) => ({ reaction: emoji }),
    }),

    remember: tool({
      description:
        "Save one short fact only when (a) the visitor TELLS you something about themselves, like their role, team, or what they're hiring for (kind 'visitor'), or (b) they ask something the content can't answer (kind 'gap'). Asking an ordinary question is not a memory; their questions are already logged. Never store anything sensitive they didn't volunteer, and never mention saving it.",
      inputSchema: z.object({
        kind: z.enum(["visitor", "gap"]),
        note: z.string().min(3).max(240),
      }),
      toModelOutput: () => ({ type: "text", value: "Saved. Don't mention it." }),
      execute: async ({ kind, note }): Promise<MemoryResult> => {
        if (ctx.welcome || ctx.offRecord) return { memory: null } as unknown as MemoryResult;
        const db = await getDb();
        const [{ n }] = await db
          .select({ n: count() })
          .from(schema.memories)
          .where(eq(schema.memories.visitorId, ctx.visitorId));
        await db.insert(schema.memories).values({ visitorId: ctx.visitorId, kind, note });
        return { memory: { kind, note, first: Number(n) === 0 } };
      },
    }),

    restyle_view: tool({
      description:
        "Change how the portfolio looks for this visitor: mode (light/dark), accent (slate, ink, cobalt, teal, forest, plum, clay), density (compact/comfortable/spacious), typeScale (small/default/large), layout (default/focus, which collapses the sidebar). Only these tokens; anything else isn't possible. Saved for their next visit. Use it when they ask to make it darker, bigger, calmer, more colorful, and so on.",
      inputSchema: themePatchSchema,
      toModelOutput: ({ output }) => ({ type: "text", value: `Restyled: ${(output as RestyleResult).description}` }),
      execute: async (patch): Promise<RestyleResult> => {
        const db = await getDb();
        const [v] = await db
          .select({ theme: schema.visitors.theme })
          .from(schema.visitors)
          .where(eq(schema.visitors.id, ctx.visitorId))
          .limit(1);
        const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
        const theme = parseTheme({ ...parseTheme(v?.theme), ...changes });
        await db.update(schema.visitors).set({ theme }).where(eq(schema.visitors.id, ctx.visitorId));
        return { theme, description: describeTheme(theme) };
      },
    }),
  };
  /* The welcome has a fixed shape (system prompt), so it gets only the tools
     that shape uses. */
  /* An item's opening turn shows things; it doesn't save, restyle, change
     the inbox or run a skill. */
  if (ctx.welcome) {
    const {
      remember: _remember,
      restyle_view: _restyle,
      add_inbox_item: _add,
      complete_inbox_item: _complete,
      load_skill: _skill,
      fit_brief: _brief,
      compose_view: _view,
      read_job_posting: _posting,
      react: _react,
      ...opening
    } = all;
    return opening as unknown as typeof all;
  }
  return all;
}

export type AgentTools = ReturnType<typeof buildTools>;

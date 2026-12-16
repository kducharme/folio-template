import "server-only";

import { BLOCK_DOCS, blockSchema, type Block, type BlockKind, type ToolResult } from "@/components/blocks/schema";
import { buildTools } from "@/lib/agent/tools";
import { companyOf, getProject, getProjects } from "@/lib/content";
import { workHref } from "@/lib/paths";

const sampleSlugs = (n: number) => {
  const all = getProjects().map((p) => p.slug);
  if (!all.length) return [] as string[];
  return Array.from({ length: n }, (_, i) => all[i % all.length]);
};
const slugAt = (i: number) => sampleSlugs(i + 1)[i] ?? "";
const projectHref = (slug: string) => {
  const p = getProjects().find((x) => x.slug === slug);
  const c = p ? companyOf(p) : undefined;
  return p && c ? workHref(c.slug, p.slug) : "/";
};

/* ── The block kit, as a catalog ──────────────────────────────────────────────
   What /agent/blocks shows: every block the agent can draw, what it's for,
   the tools that draw it (with the descriptions the model reads), and live
   examples. Examples come from running the real tools on sample inputs, so
   they're built from the designer's content by the same code and pass the same
   checks (real source ids, no number the content doesn't state). The few
   blocks no tool builds from content are written here and validated against
   the kit's schema. A broken example fails loudly in development; in
   production it's left out.
   ─────────────────────────────────────────────────────────────────────────── */

export type KitExample = { id: string; label: string; block: Block };
export type KitTool = { name: string; description: string };
export type KitEntry = { kind: BlockKind; label: string; purpose: string; tools: KitTool[]; examples: KitExample[] };

export const BLOCK_LABELS: Record<BlockKind, string> = {
  card: "Project card",
  carousel: "Project deck",
  fit: "Fit map",
  points: "Points",
  contrast: "Before and after",
  metric: "Metrics",
  gallery: "Pictures",
  section: "Case study section",
  quote: "Quote",
  timeline: "Timeline",
  table: "Comparison table",
  callout: "Callout",
  actions: "Next steps",
  diagram: "Diagram",
};

/** The order on the page: what a visitor meets first, first. */
const ORDER: BlockKind[] = [
  "card",
  "carousel",
  "fit",
  "points",
  "contrast",
  "metric",
  "gallery",
  "section",
  "quote",
  "timeline",
  "table",
  "callout",
  "actions",
  "diagram",
];

/** Which tools draw each block, inline or in the canvas. */
const DRAWN_BY: Record<BlockKind, string[]> = {
  card: ["show_project_card", "show_contact"],
  carousel: ["show_project_card"],
  fit: ["show_role_fit"],
  points: ["show_points"],
  contrast: ["show_before_after"],
  metric: ["show_highlights", "show_impact", "open_case_study", "fit_brief", "compose_view"],
  gallery: ["show_visuals", "show_case_study_section", "open_case_study"],
  section: ["show_case_study_section", "open_case_study", "compose_view"],
  quote: ["show_quote", "compose_view"],
  timeline: ["show_timeline", "compose_view"],
  table: ["compare_projects", "fit_brief"],
  callout: ["show_impact", "fit_brief", "compose_view"],
  actions: ["suggest_questions", "open_case_study", "fit_brief"],
  diagram: [],
};

/** The blocks a tool draws, for the tools page. */
export function blocksDrawnBy(tool: string): BlockKind[] {
  return ORDER.filter((kind) => DRAWN_BY[kind].includes(tool));
}

type Runnable = { execute?: (input: unknown, options: unknown) => Promise<unknown> };

/** Runs a tool the way the agent would and returns what it drew. A refusal
 *  (a note instead of blocks) means the sample input broke a rule. */
async function run(name: string, input: unknown, fit = false): Promise<ToolResult> {
  const tools = buildTools({ visitorId: "block-kit", offRecord: true, fit }) as unknown as Record<string, Runnable>;
  const tool = tools[name];
  if (!tool?.execute) throw new Error(`Block kit: no tool named ${name}`);
  const out = (await tool.execute(input, { toolCallId: `kit-${name}`, messages: [] })) as ToolResult & { note?: string };
  if (out.note) throw new Error(`Block kit: ${name} refused its sample input: ${out.note}`);
  return out;
}

/** The first block of a kind in a tool's result. */
function pick(result: ToolResult, kind: BlockKind): Block {
  const block = [...(result.thread ?? []), ...(result.panel?.blocks ?? [])].find((b) => b.kind === kind);
  if (!block) throw new Error(`Block kit: the tool drew no ${kind} block`);
  return block;
}

type Spec = { id: string; label: string; build: () => Promise<Block> | Block };

const fromTool = (id: string, label: string, kind: BlockKind, tool: string, input: unknown, fit = false): Spec => ({
  id,
  label,
  build: async () => pick(await run(tool, input, fit), kind),
});

const [S0, S1, S2] = sampleSlugs(3);
const EXAMPLES: Record<BlockKind, Spec[]> = {
  card: [
    fromTool("project", "Project", "card", "show_project_card", { slugs: [S0].filter(Boolean) }),
    fromTool(
      "role",
      "For a role",
      "card",
      "show_project_card",
      {
        slugs: [S0].filter(Boolean),
        notes: S0 ? [{ slug: S0, note: "The closest match to the role from this case study." }] : [],
      },
      true,
    ),
    fromTool("contact", "Contact", "card", "show_contact", {}),
  ],
  carousel: [
    fromTool("deck", "Three projects", "carousel", "show_project_card", {
      slugs: sampleSlugs(3),
    }),
    fromTool(
      "role",
      "For a role",
      "carousel",
      "show_project_card",
      {
        slugs: sampleSlugs(3),
        notes: sampleSlugs(3).map((slug) => ({ slug, note: "Relevant to the role from this project." })),
      },
      true,
    ),
  ],
  fit: [
    fromTool(
      "role",
      "A design role on agent products",
      "fit",
      "show_role_fit",
      {
        title: "Staff Product Designer, AI",
        rows: sampleSlugs(3).map((slug, i) => ({
          need: `Role requirement ${i + 1}`,
          evidence: "Evidence drawn from the case study in the content.",
          source: `projects/${slug}#overview`,
          project: slug,
        })),
      },
      true,
    ),
  ],
  points: [
    fromTool("reasons", "Reasons", "points", "show_points", {
      title: "Three reasons",
      points: sampleSlugs(3).map((slug, i) => ({
        title: `Reason ${i + 1}`,
        body: "A point grounded in the project case study.",
        source: `projects/${slug}#overview`,
        project: slug,
      })),
    }),
  ],
  contrast: S0
    ? [
        fromTool("arc", "Before and after", "contrast", "show_before_after", {
          slug: S0,
          before: "Where the work started, in my words from the case study.",
          after: "Where it landed, from outcomes in the content.",
        }),
      ]
    : [],
  metric: [
    fromTool("highlights", "Highlights", "metric", "show_highlights", {}),
    ...(S0 ? [fromTool("impact", "A project's impact", "metric", "show_impact", { slug: S0 })] : []),
    ...(S1 ? [fromTool("placeholder", "Not shared yet", "metric", "show_impact", { slug: S1 })] : []),
  ],
  gallery: (() => {
    const visuals = (slug: string, n: number) => getProject(slug)?.visuals.slice(0, n).map((v) => v.id) ?? [];
    const one = S0 && visuals(S0, 1).length ? [{ slug: S0, ids: visuals(S0, 1) }] : [];
    const three = S1 && visuals(S1, 3).length ? [{ slug: S1, ids: visuals(S1, 3) }] : [];
    const four = S2 && visuals(S2, 4).length ? [{ slug: S2, ids: visuals(S2, 4) }] : [];
    return [
      ...one.map(({ slug, ids }) => fromTool("one", "One picture", "gallery", "show_visuals", { slug, ids })),
      ...three.map(({ slug, ids }) => fromTool("three", "Bento of three", "gallery", "show_visuals", { slug, ids })),
      ...four.map(({ slug, ids }) => fromTool("four", "Grid of four", "gallery", "show_visuals", { slug, ids })),
    ];
  })(),
  section: [
    ...(S0 ? [fromTool("written", "Written", "section", "show_case_study_section", { slug: S0, section: "decisions" })] : []),
    ...(S1 ? [fromTool("pending", "In progress", "section", "show_case_study_section", { slug: S1, section: "overview" })] : []),
  ],
  quote: [
    fromTool("belief", "A belief", "quote", "show_quote", {
      source: "knowledge/design-philosophy#what-i-d-defend",
      text: "If you're building the wrong thing, it doesn't matter how beautiful it is.",
    }),
  ],
  timeline: [fromTool("career", "Career", "timeline", "show_timeline", {})],
  table: [
    fromTool("compare", "Three projects", "table", "compare_projects", {
      slugs: sampleSlugs(3),
    }),
  ],
  callout: [
    {
      id: "info",
      label: "Info",
      build: () => ({ kind: "callout", tone: "info", body: "I haven't written up results for this project yet." }),
    },
    {
      id: "caution",
      label: "Caution",
      build: () => ({
        kind: "callout",
        tone: "caution",
        title: "Kept general",
        body: "This project is confidential, so I keep the details at the level I can share.",
      }),
    },
    {
      id: "success",
      label: "Success",
      build: () => ({
        kind: "callout",
        tone: "success",
        title: "In short",
        body: "A short outcome line drawn from the content, with real numbers only when stated there.",
        sources: S0 ? [`projects/${S0}#outcomes`] : [],
      }),
    },
  ],
  actions: [
    fromTool("chips", "Suggested questions", "actions", "suggest_questions", {
      questions: ["What's the quick version?", "Walk me through a project", "Why should we hire you?"],
    }),
    {
      id: "links",
      label: "Links",
      build: () => ({
        kind: "actions",
        items: [
          { type: "link", label: "View project", href: projectHref(S0) },
          { type: "link", label: "See the impact", href: `${projectHref(S0)}?view=impact` },
        ],
      }),
    },
  ],
  diagram: [
    {
      id: "flow",
      label: "A flow",
      build: () => ({
        kind: "diagram",
        title: "Example flow",
        code: "flowchart LR\n  A[Input] --> B[Process]\n  B --> C[Outcome]",
        caption: "A simple flow diagram example for the block kit.",
      }),
    },
  ],
};

/** Every block with its purpose, tools and live examples. */
export async function blockKit(): Promise<KitEntry[]> {
  const descriptions = Object.fromEntries(
    Object.entries(buildTools({ visitorId: "block-kit", fit: true }) as unknown as Record<string, { description?: string }>).map(
      ([name, t]) => [name, t.description ?? ""],
    ),
  );
  return Promise.all(
    ORDER.map(async (kind) => {
      const examples = await Promise.all(
        EXAMPLES[kind].map(async (spec) => {
          try {
            return { id: spec.id, label: spec.label, block: blockSchema.parse(await spec.build()) };
          } catch (err) {
            if (process.env.NODE_ENV !== "production") throw err;
            console.error(`[block-kit] ${kind}/${spec.id}`, err);
            return null;
          }
        }),
      );
      return {
        kind,
        label: BLOCK_LABELS[kind],
        purpose: BLOCK_DOCS[kind],
        tools: DRAWN_BY[kind].filter((name) => name in descriptions).map((name) => ({ name, description: descriptions[name] })),
        examples: examples.filter((e): e is KitExample => e !== null),
      };
    }),
  );
}

import { z } from "zod";

/* ── The block kit's contract ─────────────────────────────────────────────────
   Every block the agent can show is one of these shapes. Tools build blocks on
   the server from /content and validate them before returning; the client
   validates again before rendering and draws a fallback block when a payload
   doesn't match. Text fields are capped so a runaway payload can't flood the
   thread. Nothing here carries CSS, HTML or code (a diagram's mermaid source
   is rendered with mermaid's strict security level).
   ─────────────────────────────────────────────────────────────────────────── */

const short = z.string().trim().min(1).max(160);
const prose = z.string().trim().max(6000);
/** Same-site paths, or http(s) links. */
const href = z
  .string()
  .max(500)
  .refine((v) => v.startsWith("/") ? !v.startsWith("//") : /^https?:\/\//.test(v), "Must be a site path or an http(s) link");

/** Where a block's words came from (see lib/sources): ids like
 *  "projects/northstar-assistant#approach". Checked on the server. */
const sources = z.array(z.string().max(120)).max(8).optional();

/** An action's link can also start an email (the contact card). */
const actionHref = z
  .string()
  .max(500)
  .refine((v) => /^mailto:[^\s@]+@[^\s@]+/.test(v) || href.safeParse(v).success, "Must be a site path, an http(s) link or a mailto: address");

export const actionSchema = z.object({
  label: short,
  /** link: navigate. prompt: send `prompt` as the visitor's next message. */
  type: z.enum(["link", "prompt"]),
  href: actionHref.optional(),
  prompt: z.string().max(400).optional(),
});
export type BlockAction = z.infer<typeof actionSchema>;

/** A logo is a file in /public/logos, nothing else. */
const logo = z.string().regex(/^\/logos\/[a-z0-9-]+\.(svg|png)$/, "Must be a file in /logos");

export const cardBlock = z.object({
  kind: z.literal("card"),
  sources,
  logo: logo.optional(),
  /** One or two badges beside the logo ("Agents", "0→1"). `badge` is the
   *  single one older threads saved. */
  badges: z.array(z.string().max(24)).max(2).optional(),
  badge: z.string().max(40).optional(),
  eyebrow: short.optional(),
  title: short,
  body: prose.optional(),
  meta: z.array(short).max(6).optional(),
  tags: z.array(z.string().max(40)).max(8).optional(),
  href: href.optional(),
  actions: z.array(actionSchema).max(3).optional(),
  /** Why it matters for their role (see the carousel item's note). */
  note: z.string().max(240).optional(),
});

/** Several projects as a deck: one card shown at a time, the rest stacked
 *  behind it, stepped through with arrows. For "here are a few" moments; a
 *  single project gets a full card. */
export const carouselBlock = z.object({
  kind: z.literal("carousel"),
  sources,
  title: short.optional(),
  items: z
    .array(
      z.object({
        logo: logo.optional(),
        badges: z.array(z.string().max(24)).max(2).optional(),
        badge: z.string().max(40).optional(),
        eyebrow: short,
        title: short,
        subtitle: short.optional(),
        body: z.string().max(400).optional(),
        metric: z.object({ value: z.string().max(40), label: z.string().max(80) }).optional(),
        href: href,
        /** Why this project matters for the role they're hiring for, when the
         *  agent knows it (a personal link with approved research). */
        note: z.string().max(240).optional(),
        /** A secondary link beside "View project" ("See the impact"). */
        secondary: z.object({ label: z.string().max(40), href: href }).optional(),
        /** Older decks' "Walk me through it" prompt; no longer shown. */
        prompt: z.string().max(200).optional(),
      }),
    )
    .min(1)
    .max(6),
});

export const sectionBlock = z.object({
  kind: z.literal("section"),
  sources,
  eyebrow: short.optional(),
  title: short,
  /** Markdown. */
  body: prose,
  /** The source passage is still a placeholder the designer hasn't written. */
  pending: z.boolean().optional(),
});

export const timelineBlock = z.object({
  kind: z.literal("timeline"),
  sources,
  title: short.optional(),
  items: z
    .array(
      z.object({
        when: z.string().max(60),
        title: short,
        detail: z.string().max(600).optional(),
        href: href.optional(),
      }),
    )
    .min(1)
    .max(20),
});

export const tableBlock = z.object({
  kind: z.literal("table"),
  sources,
  title: short.optional(),
  columns: z
    .array(z.object({ key: z.string().max(40), label: short, align: z.enum(["left", "right"]).optional() }))
    .min(1)
    .max(6),
  rows: z.array(z.record(z.string(), z.string().max(400))).min(1).max(30),
});

export const galleryBlock = z.object({
  kind: z.literal("gallery"),
  sources,
  title: short.optional(),
  images: z
    .array(
      z.object({
        src: href,
        alt: z.string().max(200),
        caption: z.string().max(300).optional(),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
      }),
    )
    .min(1)
    .max(12),
});

export const calloutBlock = z.object({
  kind: z.literal("callout"),
  sources,
  tone: z.enum(["info", "caution", "success"]).default("info"),
  title: short.optional(),
  body: z.string().max(1200),
});

export const diagramBlock = z.object({
  kind: z.literal("diagram"),
  sources,
  title: short.optional(),
  /** Mermaid source. */
  code: z.string().min(1).max(4000),
  caption: z.string().max(300).optional(),
});

export const quoteBlock = z.object({
  kind: z.literal("quote"),
  sources,
  text: z.string().min(1).max(1200),
  attribution: z.string().max(160).optional(),
});

/** Two to four numbered points (reasons, principles, steps), each a bold
 *  line and a sentence, optionally linked to the project that proves it. */
export const pointsBlock = z.object({
  kind: z.literal("points"),
  sources,
  title: short.optional(),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(100),
        body: z.string().trim().max(400),
        href: href.optional(),
        /** The linked project's name. */
        label: z.string().max(80).optional(),
      }),
    )
    .min(2)
    .max(4),
});

/** A role mapped to the designer's work: each row is something the role asks for and
 *  the work that shows it, linked to the project. */
export const fitBlock = z.object({
  kind: z.literal("fit"),
  sources,
  title: short.optional(),
  rows: z
    .array(
      z.object({
        need: z.string().trim().min(1).max(160),
        evidence: z.string().trim().min(1).max(400),
        href: href.optional(),
        label: z.string().max(80).optional(),
      }),
    )
    .min(2)
    .max(5),
});

/** Where a project started and where it landed, side by side. */
export const contrastBlock = z.object({
  kind: z.literal("contrast"),
  sources,
  title: short.optional(),
  before: z.object({ label: z.string().max(40), body: z.string().trim().min(1).max(400) }),
  after: z.object({ label: z.string().max(40), body: z.string().trim().min(1).max(400) }),
  href: href.optional(),
});

export const metricBlock = z.object({
  kind: z.literal("metric"),
  sources,
  title: short.optional(),
  items: z
    .array(z.object({ label: short, value: z.string().max(40), note: z.string().max(200).optional() }))
    .min(1)
    .max(4),
});

export const actionsBlock = z.object({
  kind: z.literal("actions"),
  sources,
  items: z.array(actionSchema).min(1).max(4),
});

export const blockSchema = z.discriminatedUnion("kind", [
  cardBlock,
  carouselBlock,
  sectionBlock,
  timelineBlock,
  tableBlock,
  galleryBlock,
  calloutBlock,
  diagramBlock,
  quoteBlock,
  metricBlock,
  actionsBlock,
  pointsBlock,
  contrastBlock,
  fitBlock,
]);

export type Block = z.infer<typeof blockSchema>;
export type BlockKind = Block["kind"];
export type BlockOf<K extends BlockKind> = Extract<Block, { kind: K }>;

/** What every block-rendering tool returns. `thread` renders inline at the
 *  turn; `panel` opens the detail panel beside the thread (with a small card
 *  in the thread to reopen it). */
export const toolResultSchema = z.object({
  thread: z.array(blockSchema).max(8).default([]),
  panel: z
    .object({
      logo: logo.optional(),
      title: short,
      subtitle: short.optional(),
      blocks: z.array(blockSchema).min(1).max(12),
      /** A project's slug: the canvas shows that case study's own view (its
       *  tabs and composed views), with `blocks` as the fallback. */
      caseStudy: z.string().max(80).optional(),
    })
    .optional(),
});

export type ToolResult = z.infer<typeof toolResultSchema>;

/** What each block is for, in a sentence: the Agent page lists these. */
export const BLOCK_DOCS: Record<BlockKind, string> = {
  card: "One project in full: the company's logo and the project's badges, its name, who I was there, the summary in my words, and a way into the case study. The agent shows one when a single project comes up for the first time; for someone invited about a role, it carries a line on why the project matters for that role. The same card, without a logo, is how a visitor reaches the real me.",
  carousel: "A few projects as a deck: one card open, the others stacked behind it, stepped through with the chevrons or by clicking the edges. It's the default for \"here are a few\": the welcome opens with one, ordered for the visitor when the designer invited them about a role.",
  fit: "A role mapped to my work, row by row: something the role asks for on the left, the work that shows it on the right, with a way into the project. It leads the welcome for someone the designer invited about a role once the research on it is approved, and answers \"how would you fit?\". It speaks to the role only, never to the visitor's company or people.",
  points: "Two to four numbered points, each a few bold words and a sentence, linked to the project that proves it. The agent writes them from the content (every point cites its source and states no number the content doesn't) for reasons (\"why should we hire you?\"), principles (\"how do you work?\") and steps.",
  contrast: "Where a project started and where it landed, side by side. The agent writes both sides from the project's problem and outcomes, for \"what changed?\" or to make a story concrete in one glance.",
  metric: "Headline results as tiles in the display serif, exactly as the designer reported them. A number he hasn't shared yet shows as a dash, never an estimate. The highlights, a project's impact, and the top of a fit brief.",
  gallery: "Pictures of the work: screens, prototypes, workshop boards and research artifacts, served only to signed-in visitors. One picture shows whole; several become a bento of tiles cropped from the top, one column on a phone. Each opens full size. Case study sections carry their own; the agent can also pick them by id.",
  section: "One section of a case study (overview, problem, approach, decisions or outcomes) in my words, inline in the conversation. A section with parts still to write says so instead of showing the placeholder. The full case study, every section with its pictures, opens in the canvas.",
  quote: "A line from the content worth reading on its own, set large in the display serif with where it's from. The agent may only quote what's written, word for word.",
  timeline: "A sequence over time, like my career: each company, my role, the dates and a line on what I did, linked to its work.",
  table: "Projects side by side in rows and columns (role, focus, headline result), inline in the conversation. Also the requirements table in a fit brief.",
  callout: "A short note that needs to stand apart, in one of three tones: info for something the visitor should know, caution for a limit (confidential, not written yet), success for a result worth calling out.",
  actions: "Next steps. As suggested questions, the chips that close a turn: three at most, each showing in full, sent as the visitor's message when tapped. As links, buttons into a project or its impact.",
  diagram: "A Mermaid diagram, rendered with strict security (no scripts, no HTML labels); if the source doesn't parse, the block shows it as text. In the kit for flows and systems; no tool draws one yet.",
};

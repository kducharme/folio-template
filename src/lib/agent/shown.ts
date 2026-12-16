import { isToolUIPart, type UIMessage } from "ai";

/* ── What's already on screen ─────────────────────────────────────────────────
   Read from the stored thread before each turn, so the agent builds on what
   the visitor has already seen ("yes, and") instead of showing it again. The
   prompt gets a short list (lib/agent/system-prompt), and the block tools
   refuse a repeat of the highlights, the timeline, the contact card or a
   project card that's already up. On the Claude Code backend history reaches
   the model as prose only, so this list is the only way it knows.
   ─────────────────────────────────────────────────────────────────────────── */

export type Shown = {
  highlights: boolean;
  timeline: boolean;
  contact: boolean;
  /** Project slugs shown as a card or in a deck. */
  cards: Set<string>;
  /** "slug#section" opened from a case study. */
  sections: Set<string>;
  impact: Set<string>;
  beforeAfter: Set<string>;
  /** Source ids already quoted. */
  quotes: Set<string>;
  /** "slug/id" of every picture shown. */
  visuals: Set<string>;
  /** Block tools in the order they ran, oldest first. */
  order: string[];
  /** The opening line of each of the agent's earlier answers, oldest first. */
  answers: string[];
};

export const emptyShown = (): Shown => ({
  highlights: false,
  timeline: false,
  contact: false,
  cards: new Set(),
  sections: new Set(),
  impact: new Set(),
  beforeAfter: new Set(),
  quotes: new Set(),
  visuals: new Set(),
  order: [],
  answers: [],
});

const nameOf = (part: UIMessage["parts"][number]) =>
  (part.type === "dynamic-tool" ? (part as { toolName: string }).toolName : part.type.replace(/^tool-/, "")).replace(
    /^mcp__[^_]+__/,
    "",
  );

const firstSentence = (text: string) => {
  const line = text.replace(/\]\([^)]*\)/g, "]").replace(/[[\]*_`#>]/g, "").replace(/\s+/g, " ").trim();
  const m = /^.{20,200}?[.!?](?=\s|$)/.exec(line);
  return (m ? m[0] : line.slice(0, 160)).trim();
};

export function shownIn(messages: UIMessage[]): Shown {
  const s = emptyShown();
  for (const m of messages) {
    if (m.role !== "assistant") continue;
    const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim();
    if (text) s.answers.push(firstSentence(text));
    for (const part of m.parts) {
      if (!isToolUIPart(part) || part.state !== "output-available") continue;
      const name = nameOf(part);
      const input = (part.input ?? {}) as Record<string, unknown>;
      const slug = typeof input.slug === "string" ? input.slug : null;
      switch (name) {
        case "show_highlights":
          s.highlights = true;
          break;
        case "show_timeline":
          s.timeline = true;
          break;
        case "show_contact":
          s.contact = true;
          break;
        case "show_project_card":
          for (const x of (input.slugs as string[] | undefined) ?? []) s.cards.add(x);
          break;
        case "show_impact":
          if (slug) s.impact.add(slug);
          break;
        case "show_before_after":
          if (slug) s.beforeAfter.add(slug);
          break;
        case "show_quote":
          if (typeof input.source === "string") s.quotes.add(input.source);
          break;
        case "show_visuals":
        case "show_case_study_section": {
          /* The pictures that went out, read from the result's gallery. */
          const out = JSON.stringify(part.output ?? "");
          for (const m of out.matchAll(/\/api\/media\/([a-z0-9-]+)\/([a-z0-9-]+)\.(?:webp|png|jpg)/g)) s.visuals.add(`${m[1]}/${m[2]}`);
          if (name === "show_case_study_section" && slug) s.sections.add(`${slug}#${String(input.section)}`);
          break;
        }
        default:
          if (!name.startsWith("show_") && name !== "compare_projects" && name !== "fit_brief") continue;
      }
      s.order.push(name);
    }
  }
  return s;
}

/** The list the prompt carries: what the visitor can already see, and the
 *  last few things the agent said, so it adds rather than repeats. */
export function describeShown(s: Shown): string[] {
  const lines = [
    s.highlights ? "the highlights (years in design, 0→1 products shipped, ARR)" : null,
    s.cards.size ? `project cards: ${[...s.cards].join(", ")}` : null,
    s.sections.size ? `case study sections: ${[...s.sections].join(", ")}` : null,
    s.impact.size ? `impact tiles for: ${[...s.impact].join(", ")}` : null,
    s.beforeAfter.size ? `before and after for: ${[...s.beforeAfter].join(", ")}` : null,
    s.quotes.size ? `quotes from: ${[...s.quotes].join(", ")}` : null,
    s.visuals.size ? `pictures: ${[...s.visuals].join(", ")}` : null,
    s.timeline ? "the career timeline" : null,
    s.contact ? "the contact card" : null,
  ].filter((l): l is string => !!l);
  const recent = s.order.slice(-3);
  if (recent.length) lines.push(`the last blocks, oldest first: ${recent.join(", ")}`);
  return lines;
}

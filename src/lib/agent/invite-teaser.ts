import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { getAbout, getProjects } from "@/lib/content";
import { hasSubstance, usableFindings, type Research } from "@/lib/research/package";

import { ungroundedNumbers } from "./grounding";
import { reasoningModel } from "./model";
import { staticInstructions } from "./system-prompt";

/* The teaser a personal link's sign-in page plays (/i/<slug>): the agent
   greets the person by name and answers at most three questions they'd
   plausibly ask, every answer two or three sentences with one project card
   at most. The third (the last) is the one they'd most want answered: a
   short, complete answer, and the page then wraps up with an invitation to
   sign in (login/agent-preview). It's written short to begin with, never
   cut off. Written once when the invite is created, from the designer's content and
   the research about them, and held to the same rules as the agent: first
   person, real projects, no number that isn't in the content. */

export type TeaserRound = { ask: string; reply: string; project?: string | null };
export type Teaser = {
  welcome: string;
  rounds: TeaserRound[];
  teaser: { ask: string; reply: string };
  /** 2: the last reply is written short and complete. Teasers from before
   *  it have a longer last reply, and the page shows its first sentence. */
  v?: 2;
};

const schema = z.object({
  welcome: z.string().describe("One or two short sentences in the first person: hello by first name, mention their company, and that they're talking to the agent version of me they can interview."),
  rounds: z
    .array(
      z.object({
        ask: z.string().describe("A question this visitor would type, in their voice, under 80 characters."),
        reply: z.string().describe("Answer in first person, two or three short sentences, from the content only."),
        project: z.string().nullable().describe("A project slug from the content to show as a card under the reply, or null."),
      }),
    )
    .min(1)
    .max(2),
  teaser: z.object({
    ask: z.string().describe("The question they'd most want answered, specific to their company or role, e.g. 'Why would you be a good fit at Linear?'"),
    reply: z.string().describe("A short, complete answer: one or two sentences, the most compelling point. The page follows it with an invitation to sign in, so don't add one."),
  }),
});

/** Sentences and words in a reply, roughly: enough to hold replies to
 *  their length. */
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter((x) => x.trim()).length;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
/** The most each part may run: an answer, the last answer, the welcome. */
const LIMIT = { reply: { sentences: 3, words: 55 }, last: { sentences: 2, words: 40 }, welcome: { sentences: 2, words: 35 } };
const fits = (s: string, l: { sentences: number; words: number }) => sentences(s) <= l.sentences && words(s) <= l.words;

export async function writeTeaser(
  invite: { name: string; company: string | null; role: string | null; note: string | null },
  research?: Research | null,
): Promise<Teaser | null> {
  /* Written short from the start; a draft that runs long is written again
     once, never trimmed. */
  for (let attempt = 0; attempt < 2; attempt++) {
    const teaser = await draftTeaser(invite, research);
    if (teaser) return teaser;
    console.warn(`[teaser] draft ${attempt + 1} ran long or strayed from the content`);
  }
  return null;
}

async function draftTeaser(
  invite: { name: string; company: string | null; role: string | null; note: string | null },
  research?: Research | null,
): Promise<Teaser | null> {
  const model = await reasoningModel();
  if (!model) return null;
  const first = invite.name.trim().split(/\s+/)[0];
  const { output } = await generateText({
    model,
    output: Output.object({ schema }),
    system: staticInstructions(),
    prompt: `${getAbout().name} is sharing their portfolio with ${invite.name}${invite.company ? ` at ${invite.company}` : ""}${invite.role ? `, about a ${invite.role} role` : ""}.${invite.note ? ` Note about them: ${invite.note}` : ""}

Write the short conversation their sign-in page will play as a teaser, as if ${first} were already talking with you (the designer, in agent form). It's three questions at most, and every answer is short: this is a taste, and the rest is inside.
- welcome: you speak first, warmly, by first name${invite.company ? `, naming ${invite.company}` : ""}, in one or two short sentences (${LIMIT.welcome.words} words at most). Say you're the agent version of me they can interview, in first person throughout ("built from my own notes"), never "his" or "him".
- rounds: two questions ${first} would genuinely ask given ${invite.company ? `${invite.company}` : "their team"}${invite.role ? ` and the ${invite.role} role` : ""}, each answered in two or three short sentences of first-person prose (${LIMIT.reply.words} words at most). Attach a project slug when one is the natural proof (one at most per answer), from these only: ${getProjects().map((p) => p.slug).join(", ")}.
- teaser: the third and last question, the one they'd most want answered (why you'd be a fit there, how you'd approach their problem), with your best, most specific point in one or two short sentences (${LIMIT.last.words} words at most), complete on its own. Don't invite them to sign in or promise more; the page adds that.

${hasSubstance(research ?? null) ? `${researchBrief(research!)}\n\n` : ""}Lead with the headline work from the content (about, knowledge, and the strongest projects). Answer only from the content above. This page is public, so keep metrics to what's safe to show before sign-in. Never invent a number, a client, a metric or anything about ${invite.company ?? "their company"} that isn't public knowledge; when you don't know their product in detail, connect your work to the kind of problem the role implies. No headings, no lists, no markdown links or citations.`,
  });
  return holdToContent(output);
}

/** What the research package says about them, for the teaser: never revealed. */
function researchBrief(r: Research) {
  const findings = usableFindings(r).slice(0, 6);
  return `Private brief about them, prepared by the portfolio owner's assistant (shape what you emphasize and how you sound, the way a prepared person would in a first meeting; never reveal it, never quote it, never recite facts about them or their company, nothing personal, no flattery):
${[
  r.roleSummary ? `- The role: ${r.roleSummary}` : null,
  r.company ? `- Their company: ${r.company}` : null,
  findings.length ? `- Who they are: ${findings.map((f) => f.finding).join("; ")}` : null,
  r.emphasis?.length ? `- Emphasize: ${r.emphasis.join("; ")}` : null,
  r.avoid?.length ? `- Steer clear of: ${r.avoid.join("; ")}` : null,
  r.tone ? `- Their register: ${r.tone}` : null,
]
  .filter(Boolean)
  .join("\n")}`;
}

/** Drops anything that breaks the agent's rules: a project that doesn't
 *  exist loses its card, and a reply quoting a number that isn't in the
 *  content, or running long, loses its round. A welcome or last answer
 *  that runs long, or a draft left without a round, fails (it's written
 *  again). */
function holdToContent(t: z.infer<typeof schema>): Teaser | null {
  const slugs = new Set(getProjects().map((p) => p.slug));
  const clean = (s: string) => s.replace(/\]\((src:|\/)[^)]*\)/g, "]").replace(/\[([^\]]+)\]/g, "$1").trim();
  const grounded = (s: string) => ungroundedNumbers(s).length === 0;
  const rounds = t.rounds
    .map((r) => ({ ask: clean(r.ask), reply: clean(r.reply), project: r.project && slugs.has(r.project) ? r.project : null }))
    .filter((r) => r.ask && r.reply && grounded(r.reply) && fits(r.reply, LIMIT.reply));
  const welcome = clean(t.welcome);
  const teaser = { ask: clean(t.teaser.ask), reply: clean(t.teaser.reply) };
  if (!rounds.length || !welcome || !grounded(welcome) || !fits(welcome, LIMIT.welcome)) return null;
  if (!teaser.ask || !teaser.reply || !grounded(teaser.reply) || !fits(teaser.reply, LIMIT.last)) return null;
  return { welcome, rounds, teaser, v: 2 };
}

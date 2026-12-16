import "server-only";

import { realDesignerPhrase } from "@/lib/designer";
import { INTRO, isWhy, REACH_OUT, topics, type InboxItem } from "@/lib/inbox";

/* What the agent is told about the visitor's inbox each turn: every item
   with its status, and for the item this conversation belongs to, how to
   open it and when it's done (lib/agent/system-prompt, "The inbox"). Every
   opening is short: two or three sentences, nothing on screen that can't be
   clicked into (project cards open their project, the contact card opens a
   message), and one clear next step. */

type Brief = { brief: string; goal: string };

function briefFor(item: InboxItem, items: InboxItem[], opts: { hasContext: boolean; teaserAsk: string | null }): Brief {
  const introUnread = items.some((i) => i.slug === INTRO && i.status === "unread");
  const hello = introUnread ? "This is the first item they've opened, so start with a one-line hello by first name and what you are. " : "";
  if (item.slug === INTRO) {
    return {
      brief:
        "Three short sentences and a next step, about 60 words in all, so keep each sentence under 15 words: hello by first name (an emoji is welcome) and what you are, the agent version of me they can interview; where I come from and what I'm building now, from the about and knowledge content; and how I work, in a line. Personal to them, by name and with their role in mind when <visitor> has it, but nothing about their company: that's the next item. No blocks. Then the next step in one sentence: the next item in their inbox, by name.",
      goal: "They've read the intro and replied once, whatever they said. Answer them, then complete.",
    };
  }
  if (isWhy(item.slug)) {
    return opts.hasContext
      ? {
          brief: `${hello}Why me for this role, built from <visitor-context> (the role, what to emphasize, who they are), in two or three short sentences, about 50 words in all${opts.teaserAsk ? `; they also answer the question their sign-in preview ended on ("${opts.teaserAsk}"), without quoting it or mentioning that it was asked` : ""}. Then show_project_card with the two or three projects that answer it best, in the order the context says to emphasize, giving every project a note on why it matters for this role: the notes carry the detail, so the sentences don't spell it out; they lead straight into the cards. No role-fit rows, points or highlights in this opening; they can come later if asked. After the cards, write the next step in one sentence (which project to open first, and why), and only then suggest_questions.`,
          goal: "They've engaged once after the opening (a question or a reaction) and you've answered it. Then complete.",
        }
      : {
          brief: `${hello}The case for hiring me, with confidence, in two or three short sentences of prose (about 50 words in all): what I'd bring to their team, led by the strongest projects in the content. Then show_project_card with two or three projects from <projects> that back that up (lead company's work first when present), the sentences leading straight into them. No points or highlights in this opening. After the cards, write the next step in one sentence (which project to open first), and only then suggest_questions.`,
          goal: "They've engaged once after the opening (a question or a reaction) and you've answered it. Then complete.",
        };
  }
  if (item.slug === REACH_OUT) {
    return {
      brief: `${hello}The human moment, cheeky and warm, in a sentence or two: they made it to the part where they talk to ${realDesignerPhrase()}, and that's the point of all this. Then show_contact (LinkedIn, and email with the subject already filled in). The next step: send me a note saying what they're hiring for, so ${realDesignerPhrase()} shows up prepared. A chip can help them start ("What should I include in my message?").`,
      goal: "They say they'll reach out or ask how, or open a contact link (that finishes it on its own). Then complete.",
    };
  }
  const topic = topics()[item.slug];
  return {
    brief: `${hello}They wanted this one${item.reason ? ` (${item.reason})` : ""}. Two or three short sentences on ${topic?.brief ?? item.title}: tie it to what they asked and give the heart of it. When a project is behind it, a short lead-in and show_project_card for that project (the card opens it). Sections, pictures and points wait for their follow-up. The next step: the one thing worth asking next.`,
    goal: "You've walked them through it and answered at least one follow-up. Then complete.",
  };
}

/** The research package's copy for the company item comes with what it
 *  should cover. */
function withBody(item: InboxItem, b: Brief): Brief {
  if (!item.body) return b;
  return {
    ...b,
    brief: `The portfolio owner planned this item for them, to cover: «${item.body}» Say it your way, in your words (never paste it), grounded in my content, in the same short shape. ${b.brief}`,
  };
}

export function inboxBlock(
  inbox: { current: InboxItem; items: InboxItem[] },
  opts: { hasContext: boolean; teaserAsk: string | null },
) {
  const { current, items } = inbox;
  const list = items
    .filter((i) => i.status !== "dismissed")
    .map((i) => `- ${i.title} (${i.slug}): ${i.status}${i.id === current.id ? ", this conversation" : ""}`)
    .join("\n");
  const left = items.filter((i) => i.status === "unread" || i.status === "open").length;
  const { brief, goal } = withBody(current, briefFor(current, items, opts));
  return `<inbox>
Their items, in order (${left} still to go):
${list}

This conversation: ${current.title} (${current.slug}), ${current.status}.
How to open it: ${brief}
Its goal: ${goal}
</inbox>`;
}

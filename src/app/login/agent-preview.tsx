"use client";

import { withArrows } from "@/components/ds/arrow-text";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";

import { CardHead } from "@/components/blocks/card-head";
import { MetricBlock } from "@/components/blocks/metric-block";
import { AgentRow } from "@/components/chat/agent-row";
import { useFollowScroll } from "@/components/chat/use-follow-scroll";
import { IconButton, iconButtonVariants } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { ThinkingIndicator } from "@/components/ds/thinking-indicator";
import type { Teaser } from "@/lib/agent/invite-teaser";
import { cn } from "@/lib/utils";

/* The right side of sign-in: a conversation with the agent playing, so
   visitors see what's behind the form. A question types itself into the
   composer and sends, the agent thinks, and the answer streams in with its
   blocks, text then block, like the real chat. It plays once and ends on a
   short line inviting them in.
   - Generic (/login): the quick version, a project, then "Can I hire
     you?", answered with a wink and nothing more (anyone can open this page)
   - Personal (/i/<slug>): the teaser written for this person, three
     questions at most, each answered in two or three sentences, ending on
     the one they'd most want answered: a short, complete answer, then a
     warm wrap-up inviting them to sign in.
   Then the composer opens for real. A visitor's own question gets a short
   "sign in and I'll answer it" from the agent, and the question travels
   through sign-in (PREVIEW_ASK_EVENT, picked up by the form), so the chat
   inside opens by answering it. Under reduced motion the conversation is a
   still, finished frame with the composer already open. Everything shown
   comes from the content files or the invite's teaser (page code passes it
   in). */

/** Fired with the visitor's question; the sign-in form carries it through. */
export const PREVIEW_ASK_EVENT = "preview-ask";

export type ProjectInfo = {
  title: string;
  company: string;
  role: string;
  summary: string;
  previewSummary?: string;
  logo?: string;
  badges?: string[];
  /** Has shared impact numbers, so "See the impact" leads somewhere real. */
  hasImpact?: boolean;
};

export type PreviewData = {
  metrics: { label: string; value: string }[];
  project: ProjectInfo | null;
  /** The personal link's teaser, with the projects it shows. */
  teaser?: Teaser | null;
  projects?: Record<string, ProjectInfo>;
};

type Step = { text: string } | { metrics: true } | { project: ProjectInfo };
type Round = { ask?: string; reply: Step[] };

/** The generic ending. Anyone can open this page, so it answers with a
 *  wink and says nothing real; the actual answer is inside. */
const ROLE_ANSWER = "Ha, straight to the point. I like it. Sign in and let's chat more.";

/** How a personal teaser ends, after its last answer. */
const WRAP_UP = "That's the short version. Sign in with the password I sent and let's dig in.";

/** A personal teaser's last answer, then the wrap-up. It's written short
 *  (v2); a teaser from before that keeps only its first sentence. */
function lastAnswer(t: Teaser) {
  const reply = t.v === 2 ? t.teaser.reply : (t.teaser.reply.match(/[^.!?]+[.!?]+(\s|$)/) ?? [t.teaser.reply])[0];
  return `${reply.trim()} ${WRAP_UP}`;
}

function genericRounds(data: PreviewData): Round[] {
  return [
    {
      ask: "What's the quick version?",
      reply: [
        { text: "I'm a product designer with about eight years in B2B SaaS — complex workflows, data products, and AI-assisted experiences. The short version, in numbers:" },
        ...(data.metrics.length ? [{ metrics: true as const }] : []),
      ],
    },
    ...(data.project
      ? [
          {
            ask: "Walk me through a project",
            reply: [{ text: "These days it's AI assistants and activation. At Northstar I've been turning our assistant from a chat box into a guided coworker." }, { project: data.project }],
          },
        ]
      : []),
    { ask: "Can I hire you?", reply: [{ text: ROLE_ANSWER }] },
  ];
}

function personalRounds(t: Teaser, projects: Record<string, ProjectInfo>): Round[] {
  return [
    { reply: [{ text: t.welcome }] },
    ...t.rounds.map((r) => ({
      ask: r.ask,
      reply: [{ text: r.reply }, ...(r.project && projects[r.project] ? [{ project: projects[r.project] }] : [])],
    })),
    { ask: t.teaser.ask, reply: [{ text: lastAnswer(t) }] },
  ];
}

/** The agent's answer to a visitor's own question, before sign-in. */
const ANSWERS = [
  "Good question. Sign in and I'll answer it first thing.",
  "I'll take that one too, once you're signed in.",
];

type Item =
  | { id: number; kind: "ask"; text: string }
  | { id: number; kind: "text"; text: string }
  | { id: number; kind: "metrics" }
  | { id: number; kind: "project"; project: ProjectInfo };
/** An item before it has an id (Omit, applied to each member of the union). */
type NewItem = Item extends infer T ? (T extends Item ? Omit<T, "id"> : never) : never;

function itemOf(step: Step): NewItem {
  if ("text" in step) return { kind: "text", text: step.text };
  if ("metrics" in step) return { kind: "metrics" };
  return { kind: "project", project: step.project };
}

/** Every round, fully answered: the reduced-motion frame. */
function finished(all: Round[]): Item[] {
  let id = 0;
  return all.flatMap((r) => [
    ...(r.ask ? [{ id: id++, kind: "ask" as const, text: r.ask }] : []),
    ...r.reply.map((s) => ({ ...itemOf(s), id: id++ }) as Item),
  ]);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AgentPreview({ data, photo = null }: { data: PreviewData; photo?: string | null }) {
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  /* The script has finished; the composer is the visitor's now. */
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const nextId = useRef(0);
  /* Scrolls like the chat: follows the newest turn, lets go when the visitor
     scrolls up, and offers a way back down. */
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { away, follow } = useFollowScroll(scrollRef, contentRef);
  const asked = useRef(0);

  /* The id is taken here, not inside the updater: React may run an updater
     twice in development, which would skip ids. */
  const push = (item: NewItem) => {
    const next = { ...item, id: nextId.current++ } as Item;
    setItems((prev) => [...prev, next]);
    return next.id;
  };
  const update = (at: number, patch: Partial<Item>) =>
    setItems((prev) => prev.map((it) => (it.id === at ? ({ ...it, ...patch } as Item) : it)));

  useEffect(() => {
    const all = data.teaser ? personalRounds(data.teaser, data.projects ?? {}) : genericRounds(data);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => {
        const frame = finished(all);
        nextId.current = frame.length;
        setItems(frame);
        setOpen(true);
      }, 0);
      return () => clearTimeout(t);
    }
    let live = true;
    /* Resolves after ms, or never once unmounted, which stops the script. */
    const wait = (ms: number) => sleep(ms).then(() => (live ? undefined : new Promise<never>(() => {})));
    const stream = async (text: string, onWord: (t: string) => void) => {
      const words = text.split(" ");
      for (let w = 1; w <= words.length; w++) {
        onWord(words.slice(0, w).join(" "));
        await wait(42);
      }
    };
    const pushNow = (item: NewItem) => {
      const next = { ...item, id: nextId.current++ } as Item;
      setItems((prev) => [...prev, next]);
      return next.id;
    };
    const updateNow = (at: number, patch: Partial<Item>) =>
      setItems((prev) => prev.map((it) => (it.id === at ? ({ ...it, ...patch } as Item) : it)));

    (async () => {
      await wait(700);
      for (const round of all) {
        if (round.ask) {
          for (let i = 1; i <= round.ask.length; i++) {
            setDraft(round.ask.slice(0, i));
            await wait(34 + Math.random() * 40);
          }
          await wait(420);
          setDraft("");
          pushNow({ kind: "ask", text: round.ask });
          await wait(360);
        }
        setThinking(true);
        await wait(round.ask ? 1300 : 900);
        setThinking(false);
        for (const step of round.reply) {
          if ("text" in step) {
            const at = pushNow({ kind: "text", text: "" });
            await stream(step.text, (text) => updateNow(at, { text }));
            await wait(260);
          } else {
            pushNow(itemOf(step));
            await wait(500);
          }
        }
        await wait(1800);
      }
      setOpen(true);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [data]);

  const ask = async (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || thinking) return;
    setQuestion("");
    follow();
    window.dispatchEvent(new CustomEvent(PREVIEW_ASK_EVENT, { detail: q }));
    push({ kind: "ask", text: q });
    setThinking(true);
    await sleep(900);
    setThinking(false);
    const answer = ANSWERS[Math.min(asked.current++, ANSWERS.length - 1)];
    const at = push({ kind: "text", text: "" });
    const words = answer.split(" ");
    for (let w = 1; w <= words.length; w++) {
      update(at, { text: words.slice(0, w).join(" ") });
      await sleep(42);
    }
  };

  /* Turns, as in the chat: each visitor question on its own, and everything
     the agent said after it grouped beside the designer's photo. The agent can speak
     first (a personal welcome). */
  const turns: { key: number; ask?: string; agent: Item[] }[] = [];
  for (const it of items) {
    if (it.kind === "ask") turns.push({ key: it.id, ask: it.text, agent: [] });
    else if (turns.length) turns[turns.length - 1].agent.push(it);
    else turns.push({ key: it.id, agent: [it] });
  }
  if (thinking && !turns.length) turns.push({ key: -1, agent: [] });

  let content: ReactNode = null;
  if (turns.length) {
    content = turns.map((turn, i) => {
      const live = thinking && i === turns.length - 1;
      return (
        <div key={turn.key} className="flex flex-col gap-4">
          {turn.ask ? (
            /* The chat's bubble is --muted, the same gray as this side of the
               page, so here it goes a shade darker: distinct from the panel
               and from the white blocks. */
            <div className="anim-settle-in bg-sidebar-accent text-foreground body-sm ml-auto w-fit max-w-[85%] rounded-md px-3 py-2">
              {turn.ask}
            </div>
          ) : null}
          {turn.agent.length || live ? (
            <AgentRow className="anim-settle-in" photo={photo}>
              <div className="flex flex-col gap-4">
                {turn.agent.map((it) => (
                  <div key={it.id} className="anim-settle-in">
                    <ItemView item={it} metrics={data.metrics} />
                  </div>
                ))}
                {live ? <ThinkingIndicator stages={["Thinking"]} /> : null}
              </div>
            </AgentRow>
          ) : null}
        </div>
      );
    });
  }

  return (
    /* No frame: the conversation sits straight on the page's gray, the way
       the chat sits on the app's ground, with the same composer below it. */
    /* The thread scrolls across the whole panel, so its scrollbar sits at
       the panel's edge; the conversation and composer stay a 560px column. */
    <div className="flex h-full max-h-[760px] w-full flex-col gap-6">
      {/* Newest at the bottom, under a fade at the top; scroll up to read back. */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          className="quiet-scroll h-full overflow-y-auto px-12 [mask-image:linear-gradient(to_bottom,transparent_0,black_48px)]"
        >
          <div ref={contentRef} className="mx-auto flex min-h-full w-full max-w-[560px] flex-col justify-end gap-6 pt-12">
            {content}
          </div>
        </div>
        <IconButton
          tone="floating"
          aria-label="Scroll to latest"
          aria-hidden={!away}
          tabIndex={away ? 0 : -1}
          onClick={follow}
          className={cn(
            "absolute bottom-2 left-1/2 z-10 -translate-x-1/2 transition-[opacity,transform,background-color] duration-(--dur-med) ease-(--ease)",
            away ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
          )}
        >
          <ArrowDown className="size-4" aria-hidden />
        </IconButton>
      </div>

      {open ? (
        <form
          onSubmit={ask}
          className="border-border focus-within:border-foreground/40 bg-background anim-settle-in mx-auto flex min-h-[92px] w-[calc(100%-96px)] max-w-[560px] shrink-0 flex-col rounded-md border transition-colors"
        >
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={2}
            maxLength={500}
            placeholder="Ask me anything…"
            aria-label="Ask the designer's agent a question"
            className="text-foreground placeholder:text-placeholder-foreground w-full flex-1 resize-none bg-transparent px-4 pt-4 text-sm leading-5 focus-visible:outline-none"
          />
          <div className="flex justify-end px-3 pb-3">
            <IconButton type="submit" tone="primary" disabled={!question.trim() || thinking} aria-label="Send">
              <ArrowUp />
            </IconButton>
          </div>
        </form>
      ) : (
        <div
          aria-hidden
          className="border-border bg-background mx-auto flex min-h-[92px] w-[calc(100%-96px)] max-w-[560px] shrink-0 flex-col rounded-md border select-none"
        >
          <span className={cn("flex-1 px-4 pt-4 text-sm leading-5", draft ? "text-foreground" : "text-placeholder-foreground")}>
            {draft || "Ask me anything…"}
            {draft ? <span className="bg-foreground ml-px inline-block h-4 w-0.5 translate-y-0.5 animate-pulse" /> : null}
          </span>
          <div className="flex justify-end px-3 pb-3">
            {/* Looks like the send button; it's only a picture of one. */}
            <span
              className={cn(
                iconButtonVariants({ tone: "primary" }),
                "pointer-events-none transition-opacity",
                !draft && "opacity-40",
              )}
            >
              <ArrowUp />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemView({ item, metrics }: { item: Item; metrics: PreviewData["metrics"] }) {
  switch (item.kind) {
    case "text":
      return <p className="kit-p text-foreground">{item.text}</p>;
    case "metrics":
      return <MetricBlock block={{ kind: "metric", sources: [], items: metrics }} />;
    case "project":
      return <ProjectStub project={item.project} />;
    default:
      return null;
  }
}

function ProjectStub({ project }: { project: ProjectInfo }) {
  return (
    <article className="bg-card flex flex-col gap-3 rounded-md border p-5">
      <CardHead logo={project.logo} company={project.company} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={cn(KIT_TITLE, "truncate font-medium")}>{project.title}</span>
        <span className="kit-small text-muted-foreground truncate">
          {project.company} · {project.role}
        </span>
      </div>
      <p className={cn(KIT_BODY, "line-clamp-3 font-normal text-pretty")}>{withArrows(project.previewSummary || project.summary)}</p>
    </article>
  );
}

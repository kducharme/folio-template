"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowBendDownRight, ArrowDown, ArrowLineLeft, ArrowLineRight, X } from "@phosphor-icons/react";

import { BlockHostProvider, LatestTurnProvider } from "@/components/blocks/block-host";
import { IconButton } from "@/components/ds/buttons";
import { ChatChip } from "@/components/ds/chat-chip";
import { ChatComposer } from "@/components/ds/chat-composer";
import { ThinkingIndicator } from "@/components/ds/thinking-indicator";
import { hasVisitorContent, replyFallback } from "@/lib/agent/visible-reply";
import { withAttachment, withCitation, type JdAttachment } from "@/lib/attachments";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

import { AgentRow } from "./agent-row";
import { useConversation } from "./chat-provider";
import { DetailPanel } from "./detail-panel";
import { MessageView } from "./message-view";
import { reactionIn } from "./tool-part";
import { useFollowScroll } from "./use-follow-scroll";

/** Shown only if the agent's own welcome fails, so the page is never empty. */
function askBefore(messages: { role: string; parts: { type: string; text?: string }[] }[], index: number) {
  for (let i = index - 1; i >= 0; i--) {
    if (messages[i]?.role !== "user") continue;
    return messages[i].parts.map((part) => (part.type === "text" ? (part.text ?? "") : "")).join("");
  }
  return "";
}

const FALLBACK_PROMPTS = [
  "What's your strongest project?",
  "Give me the quick version",
  "How do you think about design?",
  "Make this darker",
];

const STAGES = ["Thinking", "Checking my notes", "Putting it together"];
const WELCOME_STAGES = ["Getting ready", "Pulling up my highlights", "Picking projects for you"];

/** Messages sent while the agent is answering wait here, above the composer,
 *  and go out in order as each answer finishes. */
function Queue() {
  const { queue, unqueue } = useConversation();
  if (!queue.length) return null;
  return (
    <ul aria-label="Queued messages" className="mb-2 flex flex-col gap-1.5">
      {queue.map((m) => (
        <li
          key={m.id}
          className="bg-muted/70 text-muted-foreground anim-settle-in flex items-center gap-2 rounded-md px-3 py-2 text-[13px] leading-5"
        >
          <ArrowBendDownRight className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{m.text}</span>
          <span className="kit-small text-label-foreground shrink-0">Queued</span>
          <IconButton tone="quiet-on-gray" size="24" onClick={() => unqueue(m.id)} aria-label="Remove from queue">
            <X aria-hidden />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

/** The panel beside a full-page thread. It opens by growing in from the
 *  right and closes the same way, still showing what it held until it's
 *  gone; the content keeps its width, so it slides instead of squeezing. */
function PanelSlot() {
  const { panel } = useConversation();
  const [held, setHeld] = useState(panel);
  const [ready, setReady] = useState(Boolean(panel));
  useEffect(() => {
    if (!panel) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- start the close animation
      setReady(false);
      return;
    }
    setHeld(panel);
    /* Mount closed, then open on the next frame, so the growth animates. */
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(raf);
  }, [panel]);
  const open = Boolean(panel) && ready;
  return (
    <div
      aria-hidden={!open}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !open) setHeld(null);
      }}
      className={cn(
        /* Clipped for the open/close animation, with 12px of room (pulled back
           out with negative margins) so the panel's drop shadow isn't cut off. */
        "pointer-events-none -m-3 flex min-h-0 min-w-0 basis-0 overflow-hidden p-3 transition-[flex-grow,opacity,transform] duration-(--dur-slow) ease-(--ease) [&>*]:pointer-events-auto",
        open ? "grow translate-x-0 opacity-100" : "grow-0 translate-x-6 opacity-0 [&>*]:pointer-events-none",
        !held && !panel && "hidden",
      )}
    >
      {held ? <DetailPanel content={panel ?? held} className="min-w-[min(100%,360px)] flex-1 md:min-w-[360px]" /> : null}
    </div>
  );
}

export function Conversation({
  variant = "page",
  onClose,
  header,
}: {
  variant?: "page" | "side";
  onClose?: () => void;
  /** On Home, the title above the thread. */
  header?: ReactNode;
}) {
  const {
    messages,
    status,
    busy,
    error,
    send,
    stop,
    viewing,
    panel,
    welcome,
    welcoming,
    nudge,
    citation,
    cite,
    openCaseStudy,
    designer,
    agentLabel,
    agentSide,
    setAgentSide,
  } = useConversation();
  const router = useRouter();

  /* Chat first: on Home, on a screen with room for the canvas, a project
     link anywhere in the thread (a card, the deck, the fit map, a link in an
     answer) opens the case study beside the conversation instead of leaving
     it. Phones, and the side chat beside a page, navigate as usual. */
  const onThreadClick = (e: React.MouseEvent) => {
    if (side || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
    const project = href ? /^\/work\/[^/?#]+\/([^/?#]+)/.exec(href)?.[1] : null;
    if (!href || !project || !window.matchMedia("(min-width: 768px)").matches) return;
    e.preventDefault();
    e.stopPropagation();
    void openCaseStudy(project).then((ok) => {
      if (!ok) router.push(href);
    });
  };
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const side = variant === "side";

  /* The agent opens the conversation itself; nothing here is scripted. A
     question asked in the sign-in preview arrives as ?q= and is sent first
     instead, so the visitor gets the answer they signed in for. Deferred a
     tick so a mount that's immediately torn down (React's dev double-mount,
     a fast navigation) never fires it. */
  useEffect(() => {
    const t = setTimeout(() => {
      const url = new URL(window.location.href);
      const q = side ? null : url.searchParams.get("q")?.trim();
      if (!q) return welcome();
      url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
      send(q.slice(0, 500));
    }, 0);
    return () => clearTimeout(t);
  }, [welcome, send, side]);

  /* Scrolling: history opens at the bottom and the thread follows the answer
     down as it grows. Scrolling up lets go and brings up a way back. */
  const contentRef = useRef<HTMLDivElement>(null);
  const { away, follow } = useFollowScroll(scrollRef, contentRef, !(side && panel));
  const userCount = messages.filter((m) => m.role === "user").length;
  const lastUserCount = useRef(userCount);

  /* Sending a message always brings the view back to the newest turn. */
  useEffect(() => {
    if (userCount <= lastUserCount.current) {
      lastUserCount.current = userCount;
      return;
    }
    lastUserCount.current = userCount;
    const raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, [userCount, follow]);

  /* "Ask anything" pressed while already here: point at the composer. */
  const [nudged, setNudged] = useState(false);
  const composerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!nudge) return;
    composerRef.current?.querySelector("textarea")?.focus();
    if (side) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a short-lived highlight
    setNudged(true);
    const t = setTimeout(() => setNudged(false), 2400);
    return () => clearTimeout(t);
  }, [nudge, side]);

  /* A job description attached in the composer goes with the next message,
     wrapped so the thread shows it as a chip (lib/attachments). */
  const [attachment, setAttachment] = useState<JdAttachment | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const attach = async (file: File) => {
    setAttaching(true);
    setAttachError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/job-description", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as Partial<JdAttachment> & { error?: string };
      if (!res.ok || !json.text) throw new Error(json.error ?? "I couldn't read that file.");
      setAttachment({ title: json.title ?? file.name, text: json.text });
      track("chip_clicked", { attached: "job_description" });
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : "I couldn't read that file.");
    } finally {
      setAttaching(false);
    }
  };

  /* A clicked citation waits in the composer; the cursor goes there so the
     visitor can ask about it. */
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    if (citation) textareaRef.current?.focus();
  }, [citation]);

  const submit = (text = draft) => {
    let message = text;
    if (citation) {
      message = withCitation(citation, text.trim() || "Tell me more about this.");
      cite(null);
    }
    if (attachment) {
      send(withAttachment(attachment, message.trim() || "How well would you fit this role?"));
      setAttachment(null);
    } else {
      send(message);
    }
    setDraft("");
  };

  const last = messages.at(-1);
  /* Thinking until there's something to see: the stream opens a beat
     before its first words or blocks, and that beat shouldn't look empty. */
  const shows = (m: typeof last) => {
    if (!m) return false;
    if (m.role === "assistant") return hasVisitorContent(m.parts);
    return m.parts.some((p) => p.type === "text" && p.text.trim());
  };
  const thinking = status === "submitted" || (busy && (last?.role === "user" || !shows(last)));
  const visible = messages.filter((m) => !(m.role === "user" && m.parts.some((p) => p.type === "text" && p.text === "[[welcome]]")));
  /* The agent's reply to the hidden opening turn. */
  const welcomeReplyId = messages[0]?.parts.some((p) => p.type === "text" && p.text === "[[welcome]]") ? messages[1]?.id : undefined;
  const failedWelcome = !busy && visible.length === 0 && (error || messages.length > 0);
  const measure = side || panel ? "" : "max-w-[720px]";

  /* In the side chat a panel takes the column, with a way back. */
  if (side && panel) return <DetailPanel className="anim-settle-in m-3 flex-1" />;

  return (
    <BlockHostProvider value={{ sendPrompt: (t) => submit(t) }}>
      <div className={cn("flex min-h-0 min-w-0 flex-1 gap-3", !side && "md:p-3 md:pl-0")}>
        <section
          aria-label="Conversation"
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col transition-[max-width] duration-(--dur-slow) ease-(--ease)",
            panel && !side ? "hidden md:flex md:max-w-[min(560px,45%)]" : "md:max-w-full",
          )}
        >
          {side ? (
            <header className="flex h-11 shrink-0 items-center gap-2 border-b px-3 md:h-12 md:px-0 md:pr-4 md:pl-6">
              <span className="body-sm-semibold min-w-0 flex-1 truncate">{agentLabel}</span>
              <button
                type="button"
                aria-label={agentSide === "left" ? "Pin chat to the right" : "Pin chat to the left"}
                onClick={() => setAgentSide(agentSide === "left" ? "right" : "left")}
                className="text-muted-foreground hover:bg-muted hover:text-foreground hidden size-8 items-center justify-center rounded-md md:flex"
              >
                {agentSide === "left" ? <ArrowLineRight className="size-4" aria-hidden /> : <ArrowLineLeft className="size-4" aria-hidden />}
              </button>
              <button
                type="button"
                aria-label="Close chat"
                onClick={onClose}
                className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-11 shrink-0 items-center justify-center rounded-md md:size-8"
              >
                <X className="size-4" aria-hidden />
              </button>
            </header>
          ) : (
            header
          )}
          <div
            ref={scrollRef}
            onClickCapture={onThreadClick}
            className="quiet-scroll min-h-0 flex-1 overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent_0,black_24px,black_calc(100%-24px),transparent_100%)]"
          >
            <div ref={contentRef} className={cn("relative mx-auto flex w-full flex-col gap-d-5 pt-3 pb-8 md:pt-8 md:pb-12", "px-4 md:px-6", measure)}>
              {visible.map((m, i) => (
                <LatestTurnProvider key={m.id} latest={i === visible.length - 1}>
                  <MessageView
                    message={m}
                    streaming={busy && i === visible.length - 1}
                    welcome={m.id === welcomeReplyId}
                    reaction={m.role === "user" && visible[i + 1]?.role === "assistant" ? reactionIn(visible[i + 1]) : null}
                    photo={designer.photo}
                    replyFallbackText={replyFallback(askBefore(visible, i))}
                  />
                </LatestTurnProvider>
              ))}
              {thinking ? (
                <AgentRow photo={designer.photo}>
                  <ThinkingIndicator stages={welcoming ? WELCOME_STAGES : STAGES} />
                </AgentRow>
              ) : null}
              {failedWelcome ? (
                <div className="flex flex-col gap-3">
                  <p className="kit-p text-muted-foreground">Ask me anything about my work to get started.</p>
                  <div className="flex flex-wrap gap-2">
                    {FALLBACK_PROMPTS.map((p) => (
                      <ChatChip
                        key={p}
                        onSelect={() => {
                          track("prompt_suggested_clicked", { prompt: p });
                          submit(p);
                        }}
                      >
                        {p}
                      </ChatChip>
                    ))}
                  </div>
                </div>
              ) : null}
              {error && !busy && visible.length > 0 ? (
                <p className="kit-p text-muted-foreground">
                  {error.message && !error.message.startsWith("{") && error.message.length < 300
                    ? error.message
                    : "That didn't go through. Try sending it again."}
                </p>
              ) : null}
            </div>
          </div>
          <div ref={composerRef} className={cn("relative mx-auto w-full shrink-0 pb-d-5", "px-4 md:px-6", measure)}>
            <IconButton
              tone="floating"
              aria-label="Scroll to latest"
              aria-hidden={!away}
              tabIndex={away ? 0 : -1}
              onClick={follow}
              className={cn(
                "absolute -top-12 left-1/2 z-10 -translate-x-1/2 transition-[opacity,transform,background-color] duration-(--dur-med) ease-(--ease)",
                away ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
              )}
            >
              <ArrowDown className="size-4" aria-hidden />
            </IconButton>
            <Queue />
            {nudged ? (
              <p role="status" className="kit-small text-primary anim-settle-in mb-2 pl-1">
                We&apos;re already chatting. Ask me anything right here.
              </p>
            ) : null}
            <ChatComposer
              value={draft}
              onChange={setDraft}
              onSubmit={() => submit()}
              onStop={stop}
              busy={busy}
              designer={designer}
              viewing={side ? (viewing?.label ?? null) : null}
              autoFocus={!side}
              attachment={attachment}
              attaching={attaching}
              attachError={attachError}
              onAttach={attach}
              onRemoveAttachment={() => setAttachment(null)}
              citation={citation}
              onRemoveCitation={() => cite(null)}
              textareaRef={textareaRef}
              className={cn(nudged && "[&_form]:ring-primary/40 [&_form]:ring-4 transition-shadow")}
            />
          </div>
        </section>
        {!side ? <PanelSlot /> : null}
      </div>
    </BlockHostProvider>
  );
}

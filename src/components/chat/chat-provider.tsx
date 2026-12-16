"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Chat, useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, type UIMessage } from "ai";

import { parseToolResult } from "@/components/blocks/block-view";
import { SourcesProvider } from "@/components/blocks/sources";
import type { ToolResult } from "@/components/blocks/schema";
import type { Citation } from "@/lib/attachments";
import type { CaseStudyData } from "@/lib/case-study-data";
import type { InboxItem, InboxState, MoveResult } from "@/lib/inbox-types";
import { steerMessage } from "@/lib/agent/forward";
import { agentLabel, type DesignerBranding } from "@/lib/designer-public";
import type { PlanProgress } from "@/lib/plan";
import { labelForPath, type SiteCompany } from "@/lib/paths";
import { themeAttributes, themeSchema, type Theme } from "@/lib/theme";
import { track } from "@/lib/track-client";
import { AGENT_SIDE_COOKIE, AGENT_SIDE_STORAGE, SIDE_CHAT_COOKIE, type AgentSide } from "@/lib/ui-cookies";

/* ── The conversations ────────────────────────────────────────────────────────
   Mounted once in the app layout, so conversations survive navigation. Each
   inbox item is its own conversation (lib/inbox): one chat per item, kept
   alive while the visitor moves between items so an answer can finish in
   the background, and the active one is what Home and the side chat show.
   It also owns everything a tool result can change outside the thread: the
   inbox itself (an item added or finished), the detail panel, the look
   (restyle_view), and the memory explainer. Pages never mount another chat.
   ─────────────────────────────────────────────────────────────────────────── */

/** The hidden opening turn; the server and the system prompt know it too. */
export const WELCOME = "[[welcome]]";

export type PanelContent = NonNullable<ToolResult["panel"]> & {
  key: string;
  /** The case study's view, already loaded (a project link clicked on Home). */
  caseStudyData?: CaseStudyData;
};
export type QueuedMessage = { id: string; text: string };

/** An item just finished: what to celebrate and where to go next. */
export type Celebration = { itemId: string; next: InboxItem | null; zero: boolean; key: number };

type ChatContextValue = {
  messages: UIMessage[];
  status: "submitted" | "streaming" | "ready" | "error";
  busy: boolean;
  error: Error | undefined;
  /** Sends now, or queues behind the answer in progress. */
  send: (text: string) => void;
  stop: () => void;
  queue: QueuedMessage[];
  unqueue: (id: string) => void;
  /** Starts the agent's welcome when the thread is empty (once). */
  welcome: () => void;
  welcoming: boolean;
  viewing: { path: string; label: string } | null;
  panel: PanelContent | null;
  openPanel: (content: PanelContent) => void;
  openCaseStudy: (slug: string) => Promise<boolean>;
  closePanel: () => void;
  /** The side chat beside pages other than Home: open by default, and the
   *  visitor's choice is kept in a cookie. */
  sideOpen: boolean;
  setSideOpen: (open: boolean) => void;
  /** Left by default. The visitor can pin the agent to the right. */
  agentSide: AgentSide;
  setAgentSide: (side: AgentSide) => void;
  /** The visitor opened it themselves this visit. Phones, where it covers
   *  the page, only show it then. */
  sideTapped: boolean;
  /** ⌘K: focuses the side chat (opening it), or on Home nudges the composer. */
  askAnything: () => void;
  /** Bumped on Home when "Ask anything" is pressed, so the composer can react. */
  nudge: number;
  /** A citation the visitor clicked, waiting in the composer for their question. */
  citation: Citation | null;
  cite: (citation: Citation | null) => void;
  /** The first memory this visitor's agent saved, until they dismiss the note. */
  memoryIntro: { note: string } | null;
  dismissMemoryIntro: () => void;
  /** Their inbox, and the item whose conversation is showing. */
  inbox: InboxState;
  activeItem: InboxItem | null;
  /** The item whose conversation is loading, while it loads. */
  loadingItemId: string | null;
  openItem: (itemId: string) => Promise<void>;
  markDone: (itemId: string) => Promise<void>;
  dismissItem: (itemId: string) => Promise<void>;
  /** An item the agent just added, for a moment of attention in the list. */
  addedItemId: string | null;
  celebration: Celebration | null;
  clearCelebration: () => void;
  designer: DesignerBranding;
  agentLabel: string;
  /** The conversation plan. Chips and closers follow its current step. */
  plan: PlanProgress;
};

const Ctx = createContext<ChatContextValue | null>(null);

export function useConversation() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useConversation must be used inside <ChatProvider>");
  return value;
}

/** Every finished tool part in a message, with its parsed name. */
function finishedTools(message: UIMessage) {
  return message.parts.flatMap((part) => {
    if (!isToolUIPart(part) || part.state !== "output-available") return [];
    const name = (part.type === "dynamic-tool" ? part.toolName : part.type.replace(/^tool-/, "")).replace(
      /^mcp__[^_]+__/,
      "",
    );
    return [{ id: part.toolCallId, name, output: part.output as unknown }];
  });
}

/** MCP-bridged tool output arrives as JSON in text content; unwrap it. */
function unwrapOutput(output: unknown): unknown {
  if (typeof output === "string") {
    try {
      return JSON.parse(output);
    } catch {
      return output;
    }
  }
  if (output && typeof output === "object" && "content" in output) {
    const content = (output as { content: unknown }).content;
    if (Array.isArray(content)) {
      const text = content.find((c) => c && typeof c === "object" && (c as { type?: string }).type === "text");
      if (text) return unwrapOutput((text as { text: string }).text);
    }
  }
  return output;
}

function panelsIn(message: UIMessage): PanelContent[] {
  return finishedTools(message).flatMap((t) => {
    const res = parseToolResult(t.output);
    return res.ok && res.value.panel ? [{ ...res.value.panel, key: t.id }] : [];
  });
}

function applyTheme(theme: Theme) {
  const { style, ...attrs } = themeAttributes(theme);
  const el = document.documentElement;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const [k, v] of Object.entries(style)) el.style.setProperty(k, v);
}

const INTRO_SEEN = "pf-memory-intro-seen";

export function ChatProvider({
  initialInbox,
  initialItemId,
  initialMessages,
  companies,
  sourceLabels,
  initialSideOpen = true,
  initialAgentSide = "left",
  designer,
  plan,
  children,
}: {
  initialInbox: InboxState;
  /** The item they land in, and its conversation so far. */
  initialItemId: string | null;
  initialMessages: UIMessage[];
  initialSideOpen?: boolean;
  initialAgentSide?: AgentSide;
  companies: SiteCompany[];
  /** Every source id's label (lib/sources), for citation chips. */
  sourceLabels: Record<string, string>;
  designer: DesignerBranding;
  /** Steps for this visitor. Closers and chips follow the current one. */
  plan: PlanProgress;
  children: ReactNode;
}) {
  const designerAgentLabel = agentLabel(designer);
  const pathname = usePathname();
  const viewing = useMemo(() => {
    const label = labelForPath(pathname, companies);
    return label && pathname !== "/" ? { path: pathname, label } : null;
  }, [pathname, companies]);

  /* Read at send time, so the transport (created once) always reports where
     the visitor is now. */
  const viewingRef = useRef(viewing);
  useEffect(() => {
    viewingRef.current = viewing;
  }, [viewing]);

  /* ── One chat per inbox item ─────────────────────────────────────────────── */
  /* Tool calls already in a loaded conversation: their effects happened. */
  const seen = useRef<Set<string>>(new Set());
  const chats = useRef(new Map<string, Chat<UIMessage>>());
  const makeChat = useCallback((itemId: string | null, history: UIMessage[]) => {
    for (const t of history.flatMap(finishedTools)) seen.current.add(t.id);
    const chat = new Chat<UIMessage>({
      id: `item:${itemId ?? "none"}`,
      messages: history,
      transport: new DefaultChatTransport({
        api: "/api/chat",
        /* Read at send time: where the visitor is now, and whose item this is. */
        prepareSendMessagesRequest: ({ messages }) => ({
          body: { message: messages.at(-1), viewing: viewingRef.current, itemId },
        }),
      }),
    });
    if (itemId) chats.current.set(itemId, chat);
    return chat;
  }, []);
  const [active, setActive] = useState(
    // eslint-disable-next-line react-hooks/refs -- registers the first chat once; its refs are read when a message is sent, never during render
    () => ({ id: initialItemId, chat: makeChat(initialItemId, initialMessages) }),
  );
  const activeId = active.id;

  const { messages, sendMessage, setMessages, status, stop, error } = useChat({
    chat: active.chat,
    /* Re-render at most every 50ms while streaming, not on every token. */
    experimental_throttle: 50,
  });
  const busy = status === "submitted" || status === "streaming";

  /* The model sometimes ends on an open question and skips the chips. Once
     the turn has settled, close it on the current plan step so the visitor
     can tap a next move. Only the latest turn keeps those chips. */
  useEffect(() => {
    if (busy || plan.steps.length === 0) return;
    const found = plan.steps.findIndex((step) => step.id === plan.currentStep?.id);
    const index = found < 0 ? 0 : found;
    let changed = false;
    const next = messages.map((message, at) => {
      if (message.role !== "assistant") return message;
      let visitorText = "";
      for (let i = at - 1; i >= 0; i--) {
        const earlier = messages[i];
        if (earlier?.role !== "user") continue;
        visitorText = earlier.parts
          .filter((part): part is { type: "text"; text: string } => part.type === "text")
          .map((part) => part.text)
          .join(" ");
        break;
      }
      if (visitorText === "[[welcome]]") visitorText = "";
      const steered = steerMessage(message, plan.steps, index, visitorText);
      if (steered !== message) changed = true;
      return steered;
    });
    if (!changed) return;
    setMessages(next);
  }, [busy, messages, plan, setMessages]);

  const [panel, setPanel] = useState<PanelContent | null>(null);
  const [memoryIntro, setMemoryIntro] = useState<{ note: string } | null>(null);

  /* ── The inbox ───────────────────────────────────────────────────────────── */
  const [inbox, setInbox] = useState<InboxState>(initialInbox);
  const [loadingItemId, setLoadingItemId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [addedItemId, setAddedItemId] = useState<string | null>(null);
  const activeItem = useMemo(() => inbox.items.find((i) => i.id === activeId) ?? null, [inbox, activeId]);

  const applyMove = useCallback((r: Pick<MoveResult, "items" | "inboxZeroAt">) => {
    if (r.items.length) setInbox({ items: r.items, inboxZeroAt: r.inboxZeroAt });
  }, []);
  const celebrate = useCallback((r: MoveResult) => {
    if (!r.item) return;
    setCelebration({ itemId: r.item.id, next: r.next, zero: r.reachedZero, key: Date.now() });
  }, []);
  const clearCelebration = useCallback(() => setCelebration(null), []);

  const move = useCallback(async (itemId: string, action: "open" | "done" | "dismiss") => {
    const res = await fetch(`/api/inbox/items/${itemId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    return res?.ok ? ((await res.json()) as MoveResult) : null;
  }, []);

  const openItem = useCallback(
    async (itemId: string) => {
      if (itemId === activeId) return;
      let chat = chats.current.get(itemId);
      if (!chat) {
        setLoadingItemId(itemId);
        const res = await fetch(`/api/inbox/items/${itemId}`).catch(() => null);
        if (!res?.ok) {
          setLoadingItemId(null);
          return;
        }
        const data = (await res.json()) as { messages: UIMessage[] };
        chat = chats.current.get(itemId) ?? makeChat(itemId, data.messages);
      }
      setActive({ id: itemId, chat });
      setLoadingItemId(null);
      setPanel(null);
      setInbox((s) => ({
        ...s,
        items: s.items.map((i) => (i.id === itemId && i.status === "unread" ? { ...i, status: "open" } : i)),
      }));
      const r = await move(itemId, "open");
      if (r) applyMove(r);
    },
    [activeId, makeChat, move, applyMove],
  );

  const markDone = useCallback(
    async (itemId: string) => {
      const r = await move(itemId, "done");
      if (!r) return;
      applyMove(r);
      if (!r.note) celebrate(r);
    },
    [move, applyMove, celebrate],
  );

  const dismissItem = useCallback(
    async (itemId: string) => {
      const r = await move(itemId, "dismiss");
      if (!r) return;
      applyMove(r);
      if (r.reachedZero) celebrate(r);
      else if (itemId === activeId && r.next) void openItem(r.next.id);
    },
    [move, applyMove, celebrate, activeId, openItem],
  );

  /* ── Things a live tool result does outside the thread ─────────────────── */
  useEffect(() => {
    const last = messages.at(-1);
    if (!last || last.role !== "assistant") return;
    const panels = new Map(panelsIn(last).map((p) => [p.key, p]));
    for (const t of finishedTools(last)) {
      if (seen.current!.has(t.id)) continue;
      seen.current!.add(t.id);
      const out = unwrapOutput(t.output) as Record<string, unknown> | null;
      const inboxMove = (out?.inbox ?? null) as (MoveResult & { move?: string }) | null;
      if (inboxMove && (t.name === "complete_inbox_item" || t.name === "add_inbox_item")) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the agent changed the inbox
        applyMove(inboxMove);
        if (inboxMove.move === "completed") celebrate(inboxMove);
        if (inboxMove.move === "added" && inboxMove.item) setAddedItemId(inboxMove.item.id);
      } else if (panels.has(t.id)) {
        const p = panels.get(t.id)!;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- a live tool result opens the panel
        setPanel(p);
        track("block_opened", { title: p.title, subtitle: p.subtitle, via: "agent" });
      } else if (t.name === "restyle_view" && out?.theme) {
        const theme = themeSchema.safeParse(out.theme);
        if (theme.success) applyTheme(theme.data);
        track("restyle_requested", { theme: out.theme });
      } else if (t.name === "remember" && out?.memory) {
        const m = out.memory as { note: string; first?: boolean };
        let seenIntro = false;
        try {
          seenIntro = localStorage.getItem(INTRO_SEEN) === "1";
        } catch {}
        if (m.first && !seenIntro) setMemoryIntro({ note: m.note });
      }
    }
  }, [messages, applyMove, celebrate]);

  /* ── Sending, queuing, welcoming ─────────────────────────────────────────── */
  const [queue, setQueue] = useState<QueuedMessage[]>([]);

  const sendNow = useCallback(
    (text: string) => {
      track("chat_sent", { length: text.length, viewing: viewingRef.current?.label ?? null });
      void sendMessage({ text });
    },
    [sendMessage],
  );

  const send = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      if (busy) setQueue((q) => [...q, { id: crypto.randomUUID(), text: t }]);
      else sendNow(t);
    },
    [busy, sendNow],
  );

  /* When an answer finishes, the next queued message goes out. */
  useEffect(() => {
    if (busy || !queue.length) return;
    const [next, ...rest] = queue;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- draining the queue on idle
    setQueue(rest);
    sendNow(next.text);
  }, [busy, queue, sendNow]);

  const unqueue = useCallback((id: string) => setQueue((q) => q.filter((m) => m.id !== id)), []);

  /* Each item opens itself once: the agent's first turn in it. */
  const said = (m: UIMessage) => m.role === "assistant" && m.parts.some((p) => p.type === "text" && p.text.trim());
  const welcomed = useRef(new Set<string>());
  const welcome = useCallback(() => {
    const key = activeId ?? "none";
    if (welcomed.current.has(key) || messages.some(said) || busy) return;
    welcomed.current.add(key);
    void sendMessage({ text: WELCOME });
  }, [activeId, messages, busy, sendMessage]);

  /* Switching items: what was queued for the last one stays with it. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new conversation starts with an empty queue
    setQueue([]);
  }, [activeId]);
  const welcoming = busy && messages.length <= 2 && messages[0]?.parts.some((p) => p.type === "text" && p.text === WELCOME);

  /* ── Panel, side chat, ask anything ─────────────────────────────────────── */
  const openPanel = useCallback((content: PanelContent) => {
    setPanel(content);
    track("block_opened", { title: content.title, subtitle: content.subtitle, via: "visitor" });
  }, []);

  /** A project's whole case study in the canvas (a project link clicked on
   *  Home, on a screen wide enough for it). False when it couldn't load. */
  const openCaseStudy = useCallback(
    async (slug: string) => {
      const res = await fetch(`/api/case-study/${encodeURIComponent(slug)}`).catch(() => null);
      if (!res?.ok) return false;
      const data = (await res.json()) as CaseStudyData;
      openPanel({ key: `case:${slug}`, title: data.title, subtitle: "Case study", logo: data.logo, blocks: [], caseStudy: slug, caseStudyData: data });
      track("block_opened", { project: slug, via: "link" });
      return true;
    },
    [openPanel],
  );

  const closePanel = useCallback(() => {
    setPanel((p) => {
      if (p) track("block_closed", { title: p.title, subtitle: p.subtitle });
      return null;
    });
  }, []);

  const [sideOpen, setSideOpenState] = useState(initialSideOpen);
  const [sideTapped, setSideTapped] = useState(false);
  const [agentSide, setAgentSideState] = useState<AgentSide>(initialAgentSide);
  const setAgentSide = useCallback((side: AgentSide) => {
    setAgentSideState(side);
    try {
      localStorage.setItem(AGENT_SIDE_STORAGE, side);
    } catch {
      /* The cookie below is enough for the next visit. */
    }
    document.cookie = `${AGENT_SIDE_COOKIE}=${side}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  const setSideOpen = useCallback((open: boolean) => {
    setSideOpenState(open);
    if (open) setSideTapped(true);
    document.cookie = `${SIDE_CHAT_COOKIE}=${open ? "open" : "closed"}; path=/; max-age=31536000; samesite=lax`;
    track("panel_toggled", { panel: "side_chat", open });
  }, []);

  const [nudge, setNudge] = useState(0);
  const askAnything = useCallback(() => {
    if (pathname !== "/") setSideOpen(true);
    setNudge((n) => n + 1);
  }, [pathname, setSideOpen]);

  const dismissMemoryIntro = useCallback(() => {
    setMemoryIntro(null);
    try {
      localStorage.setItem(INTRO_SEEN, "1");
    } catch {}
  }, []);

  /* A citation opens its passage, in the designer's words, in the panel. */
  const openSource = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/sources?id=${encodeURIComponent(id)}`).catch(() => null);
      if (!res?.ok) return;
      const src = (await res.json()) as { id: string; label: string; title: string; body: string };
      openPanel({
        key: `source:${id}`,
        title: src.label.split(" · ")[0],
        subtitle: src.title,
        blocks: [{ kind: "section", eyebrow: "Source", title: src.title, body: src.body }],
      });
      if (pathname !== "/") setSideOpen(true);
    },
    [openPanel, pathname, setSideOpen],
  );
  /* Clicking a citation puts it in the composer, so the visitor can ask
     about that passage; off Home, the side chat opens to take it. */
  const [citation, setCitation] = useState<Citation | null>(null);
  const cite = useCallback(
    (c: Citation | null) => {
      setCitation(c);
      if (c && pathname !== "/") setSideOpen(true);
    },
    [pathname, setSideOpen],
  );
  const sources = useMemo(() => ({ labels: sourceLabels, open: openSource, cite }), [sourceLabels, openSource, cite]);

  const value = useMemo<ChatContextValue>(
    () => ({
      messages,
      status,
      busy,
      error,
      send,
      stop,
      queue,
      unqueue,
      welcome,
      welcoming: Boolean(welcoming),
      viewing,
      panel,
      openPanel,
      openCaseStudy,
      closePanel,
      sideOpen,
      setSideOpen,
      agentSide,
      setAgentSide,
      sideTapped,
      askAnything,
      nudge,
      citation,
      cite,
      memoryIntro,
      dismissMemoryIntro,
      inbox,
      activeItem,
      loadingItemId,
      openItem,
      markDone,
      dismissItem,
      addedItemId,
      celebration,
      clearCelebration,
      designer,
      agentLabel: designerAgentLabel,
      plan,
    }),
    [
      messages, status, busy, error, send, stop, queue, unqueue, welcome, welcoming, viewing,
      panel, openPanel, openCaseStudy, closePanel, sideOpen, setSideOpen, agentSide, setAgentSide, sideTapped, askAnything, nudge, citation, cite, memoryIntro,
      dismissMemoryIntro, inbox, activeItem, loadingItemId, openItem, markDone, dismissItem, addedItemId, celebration, clearCelebration,
      designer, designerAgentLabel, plan,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <SourcesProvider value={sources}>{children}</SourcesProvider>
    </Ctx.Provider>
  );
}

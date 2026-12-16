"use client";

/* ── Find or ask anything (⌘K) ────────────────────────────────────────────────
   One sheet that's both a quick way around and a way into the conversation,
   after the palette in Roadrunner: a bare input, quiet group headings, an
   icon per row. Rows come from the same lists the rail and the page bar read
   (lib/paths), so a page that exists is here. Enter takes the best match;
   ⌘↵, the footer, or the "Ask" row (the only one left when nothing matches)
   sends what you typed to the agent: in the thread on Home, in the side chat
   anywhere else. With nothing typed, a few questions to start with.
   ─────────────────────────────────────────────────────────────────────────── */

import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import { ArrowElbowDownLeft, ChatCircle, House, Robot, SidebarSimple, UserCircle } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { buttonVariants, menuItemClass } from "@/components/ds/interactive";
import { SECTION_LABEL } from "@/components/ds/section-label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SECTIONS, workHref, type SiteCompany } from "@/lib/paths";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

import { ProjectIcon } from "./project-icon";

type Row = { id: string; label: string; icon: ReactNode; keywords?: string[]; keys?: string[]; run: () => void };
type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const STARTERS = ["What's the quick version?", "Walk me through your strongest project", "How do you think about design?"];

const ROW = cn(menuItemClass, "h-9 justify-start gap-3 px-3 text-[14px] data-[selected=true]:bg-ui-hover [&_svg]:size-4 [&_svg]:shrink-0");

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1">
      {keys.map((k) => (
        <kbd key={k} className="border-border text-muted-foreground flex h-4 items-center rounded border px-1 text-[10px] leading-4 font-medium">
          {k === "↵" ? <ArrowElbowDownLeft className="size-2.5" aria-label="Return" /> : k}
        </kbd>
      ))}
    </span>
  );
}

/** A name's start, then a word's start, then anywhere, then keywords, then
 *  the letters in order: the top row is the best match and Enter takes it. */
function rank(value: string, search: string, keywords?: string[]) {
  const s = search.trim().toLowerCase();
  if (!s) return 1;
  if (value.startsWith("ask:")) return 0.01;
  const name = value.toLowerCase().split(" /")[0];
  if (name.startsWith(s)) return 1;
  if (name.split(/[\s/·:&-]+/).some((w) => w.startsWith(s))) return 0.9;
  if (name.includes(s)) return 0.7;
  if ((keywords ?? []).some((k) => k.toLowerCase().includes(s))) return 0.5;
  let i = 0;
  for (const c of name) if (c === s[i]) i++;
  return i === s.length ? 0.2 : 0;
}

function Group({ heading, forceMount, children }: { heading: string; forceMount?: boolean; children: ReactNode }) {
  return (
    <Command.Group
      value={heading}
      forceMount={forceMount}
      heading={<span className={cn(SECTION_LABEL, "flex h-7 items-center px-3")}>{heading}</span>}
      className="mt-2 flex flex-col [&_[cmdk-group-items]]:flex [&_[cmdk-group-items]]:flex-col [&_[cmdk-group-items]]:gap-0.5"
    >
      {children}
    </Command.Group>
  );
}

export function CommandPalette({
  open,
  onOpenChange,
  companies,
  onToggleRail,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companies: SiteCompany[];
  onToggleRail: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { send, sideOpen, setSideOpen } = useConversation();
  const [query, setQuery] = useState("");
  const text = query.trim();

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setQuery("");
  };
  /* Into the conversation that's already here: the thread on Home, the side
     chat (opened) anywhere else. */
  const ask = (q: string) => {
    close(false);
    track("chip_clicked", { via: "palette", prompt: q });
    if (pathname !== "/") setSideOpen(true);
    send(q);
  };

  const groups = useMemo((): { heading: string; rows: Row[] }[] => {
    const go = (href: string) => () => router.push(href);
    const icon = (I: IconType) => <I aria-hidden />;
    const work: Row[] = companies.flatMap((c) => [
      { id: workHref(c.slug), label: c.name, icon: <ProjectIcon name={c.icon} />, run: go(workHref(c.slug)) },
      ...c.projects.map((p) => ({
        id: workHref(c.slug, p.slug),
        label: `${c.name}: ${p.title}`,
        icon: <ProjectIcon name={c.icon} />,
        keywords: [p.nav, p.title],
        run: go(workHref(c.slug, p.slug)),
      })),
    ]);
    const section = (s: (typeof SECTIONS)[keyof typeof SECTIONS], I: IconType): Row[] =>
      s.pages.map((p) => ({ id: p.href, label: `${s.title}: ${p.label}`, icon: icon(I), keywords: [p.label], run: go(p.href) }));
    return [
      { heading: "Go to", rows: [{ id: "/", label: "Home", icon: icon(House), run: go("/") }] },
      { heading: "Work", rows: work },
      { heading: "About", rows: [...section(SECTIONS.background, UserCircle), ...section(SECTIONS.agent, Robot)] },
      {
        heading: "Actions",
        rows: [
          ...(pathname !== "/"
            ? [{ id: "act:chat", label: sideOpen ? "Close the chat" : "Open the chat", icon: icon(ChatCircle), run: () => setSideOpen(!sideOpen) }]
            : []),
          { id: "act:rail", label: "Expand or collapse the sidebar", icon: icon(SidebarSimple), keys: ["⌘", "B"], run: onToggleRail },
        ],
      },
    ];
  }, [companies, pathname, router, sideOpen, setSideOpen, onToggleRail]);

  const run = (row: Row) => {
    close(false);
    row.run();
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={false}
        className="top-[16%] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-xl p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Find or ask anything</DialogTitle>
        <DialogDescription className="sr-only">Go to any page or project, or ask me something.</DialogDescription>
        <Command
          loop
          filter={rank}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text) {
              e.preventDefault();
              ask(text);
            }
          }}
        >
          <div className="border-border flex items-center border-b px-4">
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Find a page or ask me anything…"
              className="placeholder:text-placeholder-foreground h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
            />
          </div>
          <Command.List className="quiet-scroll max-h-[min(60vh,28rem)] overflow-y-auto px-2 pb-2">
            {!text ? (
              <Group heading="Ask me">
                {STARTERS.map((q) => (
                  <Command.Item key={q} value={`ask:${q}`} onSelect={() => ask(q)} className={ROW}>
                    <ChatCircle aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{q}</span>
                  </Command.Item>
                ))}
              </Group>
            ) : null}
            {groups.map((g) => (
              <Group key={g.heading} heading={g.heading}>
                {g.rows.map((row) => (
                  <Command.Item key={row.id} value={`${row.label} /${row.id}`} keywords={row.keywords} onSelect={() => run(row)} className={ROW}>
                    {row.icon}
                    <span className="min-w-0 flex-1 truncate">{row.label}</span>
                    {row.keys ? <Keys keys={row.keys} /> : null}
                  </Command.Item>
                ))}
              </Group>
            ))}
            {/* Always there once something's typed, and the only row when
                nothing matches, so Enter asks. */}
            {text ? (
              <Group heading="Ask me" forceMount>
                <Command.Item value={`ask:${text}`} forceMount onSelect={() => ask(text)} className={ROW}>
                  <ChatCircle aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    Ask &ldquo;<span className="text-foreground">{text}</span>&rdquo;
                  </span>
                </Command.Item>
              </Group>
            ) : null}
          </Command.List>
          <div className="border-border flex items-center justify-between gap-2 border-t px-2 py-2">
            <span className="kit-small text-label-foreground flex items-center gap-1.5 px-2">
              <Keys keys={["↵"]} /> to open
            </span>
            <button
              type="button"
              disabled={!text}
              onClick={() => ask(text)}
              className={cn(buttonVariants({ variant: "quiet", size: "sm" }), "gap-2")}
            >
              <ChatCircle className="size-4" aria-hidden />
              Ask me
              <Keys keys={["⌘", "↵"]} />
            </button>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChatCircle, List, SidebarSimple } from "@phosphor-icons/react";

import { Tooltip } from "@/components/ds/tooltip";
import { locate, type SiteCompany } from "@/lib/paths";
import { cn } from "@/lib/utils";

/* The page's tabs: 28px soft pills beside the title, the active one a muted
   fill, the rest muted ink (the scaffold's "linear" tab strip). */
const TAB =
  "inline-flex h-7 shrink-0 items-center rounded-md px-2.5 text-[13px] leading-5 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset";
const TAB_ACTIVE = "bg-muted text-foreground font-semibold";
const TAB_IDLE = "text-muted-foreground hover:bg-muted/50 hover:text-foreground font-medium";

/* The content's top bar, 44px on a phone and 48px from `md`: the rail toggle, what you're
   viewing, that page's tabs (a company's projects, About's pages), and off
   Home the side chat's toggle on the right. Below `md` the rail toggle is the
   menu button that opens the nav, and the chat has its own floating button. */
export function PageBar({
  companies,
  onMenu,
  railCollapsed,
  onToggleRail,
  chatOpen,
  onToggleChat,
}: {
  companies: SiteCompany[];
  onMenu: () => void;
  railCollapsed: boolean;
  onToggleRail: () => void;
  /** The side chat's state; leave out on Home, which is the chat. */
  chatOpen?: boolean;
  onToggleChat?: () => void;
}) {
  const pathname = usePathname();
  const here = locate(pathname, companies);

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b px-2 md:h-12 md:gap-3 md:px-6">
      <button
        type="button"
        aria-label="Open navigation"
        onClick={onMenu}
        className="text-muted-foreground hover:bg-muted flex size-11 shrink-0 items-center justify-center rounded-md md:hidden"
      >
        <List className="size-4" />
      </button>
      <Tooltip
        side="bottom"
        align="start"
        content={
          <span className="flex items-center gap-1.5">
            {railCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            <kbd className="bg-background/15 rounded px-1 text-[10px] leading-4">⌘</kbd>
            <kbd className="bg-background/15 rounded px-1 text-[10px] leading-4">B</kbd>
          </span>
        }
      >
        <button
          type="button"
          aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!railCollapsed}
          onClick={onToggleRail}
          className="text-muted-foreground hover:bg-muted hover:text-foreground -ml-2 hidden size-8 shrink-0 items-center justify-center rounded-md md:flex"
        >
          <SidebarSimple className="size-4" />
        </button>
      </Tooltip>

      <h1 className="body-sm-semibold text-foreground min-w-0 truncate">{here.title}</h1>

      {here.tabs.length > 0 ? (
        <nav aria-label={`${here.title} pages`} className="quiet-scroll -my-2 flex min-w-0 items-center gap-1 overflow-x-auto py-2">
          {here.tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={cn(TAB, t.active ? TAB_ACTIVE : TAB_IDLE)}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      ) : null}

      {onToggleChat ? (
        <Tooltip
          side="bottom"
          align="end"
          content={
            <span>{chatOpen ? "Close chat" : "Open chat"}</span>
          }
        >
          <button
            type="button"
            aria-label={chatOpen ? "Close chat" : "Open chat"}
            aria-pressed={chatOpen}
            onClick={onToggleChat}
            className={cn(
              "hover:bg-muted hover:text-foreground -mr-2 ml-auto hidden size-8 shrink-0 items-center justify-center rounded-md transition-colors md:flex",
              chatOpen ? "bg-muted text-foreground" : "text-muted-foreground",
            )}
          >
            <ChatCircle className="size-4" />
          </button>
        </Tooltip>
      ) : null}
    </header>
  );
}

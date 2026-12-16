"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowCounterClockwise, House, Key, MagnifyingGlass, Robot, SignOut, UserCircle, X } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { MemoryIntroAnchor } from "@/components/chat/memory-intro";

import { SECTION_LABEL } from "@/components/ds/section-label";
import { Tooltip } from "@/components/ds/tooltip";
import { AVATAR_PATH, type DesignerBranding } from "@/lib/designer-public";
import { workHref, type SiteCompany } from "@/lib/paths";
import { cn } from "@/lib/utils";

import { ProjectIcon } from "./project-icon";
import { RAIL_ITEM, RAIL_ITEM_ACTIVE, RAIL_ITEM_IDLE } from "./nav-styles";

export type NavVisitor = { name: string; company?: string | null };

/* ── Collapsing without jumping ───────────────────────────────────────────────
   Every element is the same element in both states and only classes change,
   so nothing remounts mid-transition. Icons sit 20px in from the rail's edge
   either way, which is the center of the 56px collapsed rail, so they never
   move; labels fade out before the width closes over them. */
const fade = (collapsed: boolean) =>
  cn("transition-opacity duration-150", collapsed && "pointer-events-none opacity-0");

function SectionHeading({ collapsed, children }: { collapsed: boolean; children: React.ReactNode }) {
  return (
    <h2 className={cn(SECTION_LABEL, "relative flex h-7 shrink-0 items-center px-2 whitespace-nowrap")}>
      <span className={fade(collapsed)}>{children}</span>
      {/* At icon width the heading becomes a short rule between groups. */}
      <span
        aria-hidden
        className={cn(
          "bg-sidebar-border absolute top-1/2 left-2 h-px w-4 transition-opacity duration-150",
          collapsed ? "opacity-100" : "opacity-0",
        )}
      />
    </h2>
  );
}

export function SideNav({
  companies,
  visitor,
  designer,
  collapsed = false,
  admin = false,
  onNavigate,
  onClose,
  onFind,
}: {
  companies: SiteCompany[];
  visitor: NavVisitor | null;
  designer: DesignerBranding;
  collapsed?: boolean;
  admin?: boolean;
  /** Called after any link is followed (closes the mobile sheet). */
  onNavigate?: () => void;
  /** Present only in the mobile sheet. */
  onClose?: () => void;
  /** Opens "Find or ask anything" (the command palette). */
  onFind?: () => void;
}) {
  const pathname = usePathname();
  /* Home is an exact match; every other row stays lit on its tabs. */
  const isActive = (href: string) =>
    href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const item = (href: string, label: string, icon: React.ReactNode) => (
    <Tooltip key={href} content={label} side="right" disabled={!collapsed}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-label={label}
        aria-current={isActive(href) ? "page" : undefined}
        className={cn(RAIL_ITEM, isActive(href) ? RAIL_ITEM_ACTIVE : RAIL_ITEM_IDLE)}
      >
        {icon}
        <span className={cn("min-w-0 flex-1 truncate", fade(collapsed))}>{label}</span>
      </Link>
    </Tooltip>
  );

  return (
    <aside
      aria-label="Main navigation"
      className="bg-sidebar text-sidebar-foreground relative flex h-full w-full flex-col overflow-hidden"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pt-3">
        <div className="flex h-10 items-center gap-2 px-1">
          <Image
            src={AVATAR_PATH}
            alt=""
            width={24}
            height={24}
            className="size-6 shrink-0 rounded-full object-cover"
          />
          <div className={cn("flex min-w-0 flex-1 flex-col", fade(collapsed))}>
            <span className="body-sm-semibold truncate leading-4 whitespace-nowrap">{designer.name}</span>
            <span className="text-sidebar-foreground/60 truncate text-[12px] leading-4">Portfolio</span>
          </div>
          {onClose ? (
            <button
              type="button"
              aria-label="Close navigation"
              onClick={onClose}
              className="text-sidebar-foreground/70 hover:bg-sidebar-accent flex size-8 items-center justify-center rounded-md"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>


        {onFind ? (
          <Tooltip content="Find or ask anything" side="right" disabled={!collapsed}>
            <button
              type="button"
              onClick={onFind}
              aria-label="Find or ask anything"
              aria-keyshortcuts="Meta+K"
              className={cn(
                RAIL_ITEM,
                "bg-background text-sidebar-foreground/70 on-hover:bg-ui-raised-hover on-hover:text-sidebar-foreground on-press:bg-ui-raised-pressed shadow-(--lift-shadow)",
              )}
            >
              <MagnifyingGlass />
              <span className={cn("min-w-0 flex-1 truncate text-left", fade(collapsed))}>Find or ask anything</span>
              <span className={cn("flex shrink-0 items-center gap-1", fade(collapsed))} aria-hidden>
                <kbd className="text-muted-foreground rounded border px-1 text-[10px] leading-4 font-medium">⌘</kbd>
                <kbd className="text-muted-foreground rounded border px-1 text-[10px] leading-4 font-medium">K</kbd>
              </span>
            </button>
          </Tooltip>
        ) : null}

        <nav aria-label="Primary" className="mt-1 flex w-full flex-col gap-1">
          {item("/", "Home", <House />)}

          <div className="mt-3 flex flex-col gap-1">
            <SectionHeading collapsed={collapsed}>Work</SectionHeading>
            {/* One row per company; its projects are tabs in the page header. */}
            {companies.map((c) => item(workHref(c.slug), c.name, <ProjectIcon name={c.icon} />))}
          </div>

          <div className="mt-3 flex flex-col gap-1">
            <SectionHeading collapsed={collapsed}>About</SectionHeading>
            {item("/about", "Background", <UserCircle />)}
            {/* Lights up, with the memory note beside it, the first time the
                agent saves a memory (chat/memory-intro). */}
            {onClose ? (
              item("/agent", "Agent", <Robot />)
            ) : (
              <MemoryIntroAnchor>{item("/agent", "Agent", <Robot />)}</MemoryIntroAnchor>
            )}
          </div>

          {admin ? (
            <div className="mt-3 flex flex-col gap-1">
              <SectionHeading collapsed={collapsed}>{designer.firstName}</SectionHeading>
              {item("/admin", "Admin", <Key />)}
            </div>
          ) : null}
        </nav>
      </div>

      {visitor ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0">
          <div className="from-sidebar via-sidebar/90 pointer-events-auto flex items-center gap-2 bg-gradient-to-t to-transparent px-3 pt-6 pb-3">
            <Tooltip content={visitor.name} side="right" disabled={!collapsed}>
              <span className="bg-sidebar-accent text-sidebar-foreground ml-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold">
                {visitor.name.slice(0, 1).toUpperCase()}
              </span>
            </Tooltip>
            <div className={cn("flex min-w-0 flex-1 flex-col", fade(collapsed))}>
              <span className="body-sm truncate leading-4 whitespace-nowrap">{visitor.name}</span>
              {visitor.company ? (
                <span className="text-sidebar-foreground/60 truncate text-[12px] leading-4">
                  {visitor.company}
                </span>
              ) : null}
            </div>
            <Tooltip content="Start the chat over" side="top">
              <button
                type="button"
                aria-label="Start the chat over"
                tabIndex={collapsed ? -1 : undefined}
                onClick={async () => {
                  await fetch("/api/chat/reset", { method: "POST" });
                  try {
                    localStorage.removeItem("pf-memory-intro-seen");
                  } catch {}
                  window.location.assign("/");
                }}
                className={cn(
                  "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground flex size-7 items-center justify-center rounded-md",
                  fade(collapsed),
                )}
              >
                <ArrowCounterClockwise className="size-4" />
              </button>
            </Tooltip>
            <form action="/api/auth/logout" method="post" className={fade(collapsed)}>
              <Tooltip content="Sign out" side="top">
                <button
                  type="submit"
                  aria-label="Sign out"
                  tabIndex={collapsed ? -1 : undefined}
                  className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground flex size-7 items-center justify-center rounded-md"
                >
                  <SignOut className="size-4" />
                </button>
              </Tooltip>
            </form>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChatCircle } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { Conversation } from "@/components/chat/conversation";
import { MemoryIntro } from "@/components/chat/memory-intro";

import { cn } from "@/lib/utils";

import { CommandPalette } from "./command-palette";
import { PageBar } from "./page-bar";
import { PageTracker } from "./page-tracker";
import type { DesignerBranding } from "@/lib/designer-public";
import type { SiteCompany } from "@/lib/paths";

import { SideNav, type NavVisitor } from "./side-nav";

import { RAIL_COOKIE } from "@/lib/ui-cookies";

/* Left rail + content, edge to edge. The rail is the darker gray ground; the content
   is the white surface beside it, and the change of surface is the edge. Below
   `md` the rail becomes a sheet behind a menu button. */

export function AppShell({
  companies,
  visitor,
  designer,
  initialCollapsed = false,
  admin = false,
  children,
}: {
  companies: SiteCompany[];
  visitor: NavVisitor | null;
  designer: DesignerBranding;
  /** Read from the cookie on the server, so a refresh renders the rail at
   *  the visitor's width from the first frame. */
  initialCollapsed?: boolean;
  /** the designer, signed in to /admin too: the rail shows a way back to it. */
  admin?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggleRail = useCallback(() => {
    setCollapsed((c) => {
      document.cookie = `${RAIL_COOKIE}=${c ? "expanded" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
      return !c;
    });
  }, []);

  const { sideOpen, setSideOpen, sideTapped, panel, agentSide } = useConversation();
  const [finding, setFinding] = useState(false);
  const pathname = usePathname();
  /* Off Home the side chat is open unless the visitor closed it. Phones,
     where it covers the page, show it only once they've opened it. */
  const showSide = sideOpen && pathname !== "/";
  const showSidePhone = showSide && sideTapped;

  /* Room for what's beside the content: the canvas on Home always takes the
     rail's width, and so does the side chat on a narrower screen (wide ones
     fit both). Opening collapses the rail, closing hands back whatever the
     visitor had. Not saved to the cookie; it's the layout's choice, not
     theirs. */
  const canvasOpen = pathname === "/" && !!panel;
  const railBefore = useRef<boolean | null>(null);
  useEffect(() => {
    const wantsRoom = canvasOpen || (showSide && !window.matchMedia("(min-width: 1440px)").matches);
    if (wantsRoom && railBefore.current === null) {
      railBefore.current = collapsed;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the canvas and the chat borrow the rail's width
      setCollapsed(true);
    } else if (!wantsRoom && railBefore.current !== null) {
      setCollapsed(railBefore.current);
      railBefore.current = null;
    }
  }, [showSide, canvasOpen, collapsed]);

  /* Keep the shell inside the visible viewport so the composer stays above
     the keyboard, and clear of the home-indicator inset. */
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const vv = window.visualViewport;
      const height = vv?.height ?? window.innerHeight;
      const offset = vv?.offsetTop ?? 0;
      root.style.setProperty("--vv-height", `${height}px`);
      root.style.setProperty("--vv-offset-top", `${offset}px`);
    };
    apply();
    window.visualViewport?.addEventListener("resize", apply);
    window.visualViewport?.addEventListener("scroll", apply);
    window.addEventListener("resize", apply);
    return () => {
      window.visualViewport?.removeEventListener("resize", apply);
      window.visualViewport?.removeEventListener("scroll", apply);
      window.removeEventListener("resize", apply);
    };
  }, []);

  /* ⌘B toggles the rail; ⌘K opens "Find or ask anything". */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        toggleRail();
      } else if (key === "k") {
        e.preventDefault();
        setFinding((f) => !f);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleRail]);

  return (
    <div
      className="bg-sidebar text-foreground flex h-[var(--vv-height,100dvh)] w-full overflow-hidden"
      style={{ marginTop: "var(--vv-offset-top, 0px)" }}
    >
      <PageTracker />
      <CommandPalette open={finding} onOpenChange={setFinding} companies={companies} onToggleRail={toggleRail} />
      <MemoryIntro />
      <div
        className={cn(
          "hidden h-dvh shrink-0 transition-[width] duration-(--dur-med) ease-(--ease) motion-reduce:transition-none md:block",
          collapsed ? "w-14" : "w-64",
        )}
      >
        <SideNav companies={companies} visitor={visitor} designer={designer} collapsed={collapsed} admin={admin} onFind={() => setFinding(true)} />
      </div>

      <div
        className={cn(
          "fixed inset-0 z-40 md:hidden",
          open ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/30 transition-opacity",
            open ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setOpen(false)}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-72 shadow-xl transition-transform duration-(--dur-med) ease-(--ease)",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <SideNav
            companies={companies}
            designer={designer}
            visitor={visitor}
            admin={admin}
            onNavigate={() => setOpen(false)}
            onClose={() => setOpen(false)}
            onFind={() => {
              setOpen(false);
              setFinding(true);
            }}
          />
        </div>
      </div>

      {/* Off Home the agent starts on the left. The visitor can pin it to
          the right. A gap separates it from the page. Phones keep a left drawer. */}
      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 bg-background",
          pathname !== "/" && showSide && "md:gap-3 md:bg-sidebar md:p-3 md:pl-0",
        )}
      >
        {pathname !== "/" && showSidePhone ? (
          <button
            type="button"
            aria-label="Close chat"
            onClick={() => setSideOpen(false)}
            className="fixed inset-0 z-30 bg-black/30 md:hidden"
          />
        ) : null}
        {pathname !== "/" ? (
          <div
            data-testid="agent-panel"
            data-agent-side={agentSide}
            aria-hidden={!showSide}
            inert={!showSide ? true : undefined}
            className={cn(
              "fixed inset-y-0 left-0 z-40 flex w-[min(100vw-2.5rem,480px)] transition-transform duration-(--dur-med) ease-(--ease) motion-reduce:transition-none",
              "md:static md:z-auto md:h-auto md:max-w-none md:shrink-0 md:self-stretch md:overflow-hidden md:rounded-lg md:transition-[width,opacity]",
              agentSide === "right" && "md:order-2",
              showSidePhone ? "translate-x-0" : "max-md:pointer-events-none max-md:-translate-x-full",
              showSide
                ? "md:pointer-events-auto md:visible md:w-[480px] md:translate-x-0 md:opacity-100"
                : "md:pointer-events-none md:w-0 md:opacity-0",
            )}
          >
            <div className="bg-card flex min-h-0 w-full flex-col shadow-xl md:w-[480px] md:shrink-0 md:rounded-lg md:shadow-none">
              <Conversation variant="side" onClose={() => setSideOpen(false)} />
            </div>
          </div>
        ) : null}
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col",
            pathname !== "/" && showSide && "md:overflow-hidden md:rounded-lg md:bg-background",
          )}
        >
          <PageBar
            companies={companies}
            onMenu={() => setOpen(true)}
            railCollapsed={collapsed}
            onToggleRail={toggleRail}
            {...(pathname !== "/" ? { chatOpen: showSide, onToggleChat: () => setSideOpen(!showSide) } : {})}
          />
          <div className="flex min-h-0 min-w-0 flex-1">{children}</div>
        </div>
        {pathname !== "/" && !showSidePhone ? (
          <button
            type="button"
            onClick={() => setSideOpen(true)}
            className="bg-primary text-primary-foreground fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-(--panel-shadow) md:hidden"
          >
            <ChatCircle className="size-4" aria-hidden />
            Ask me
          </button>
        ) : null}
      </div>
    </div>
  );
}

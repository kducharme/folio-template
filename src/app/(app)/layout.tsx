import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ChatProvider } from "@/components/chat/chat-provider";
import { AppShell } from "@/components/shell/app-shell";
import { getVisitor, isAdmin } from "@/lib/auth/session";
import { loadMessages } from "@/lib/chat-store";
import { ensureInbox, landingItem, threadForItem } from "@/lib/inbox";
import { getInvite } from "@/lib/invites";
import { initializePlanProgress } from "@/lib/plan";
import { researchFor } from "@/lib/research/store";
import { siteCompanies } from "@/lib/content";
import { designerBranding } from "@/lib/designer";
import { sourceIndex } from "@/lib/sources";
import { parseTheme } from "@/lib/theme";
import { AGENT_SIDE_COOKIE, parseAgentSide, RAIL_COOKIE, SIDE_CHAT_COOKIE } from "@/lib/ui-cookies";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const visitor = await getVisitor();
  /* A valid cookie for a visitor that no longer exists (database reset). */
  if (!visitor || visitor.blockedAt) redirect("/login");
  const companies = siteCompanies();
  /* Their inbox, and the conversation of the item they land in. */
  const inbox = await ensureInbox(visitor);
  const landing = landingItem(inbox.items);
  const thread = landing ? await threadForItem(visitor.id, landing.id) : null;
  const jar = await cookies();
  const railCollapsed = jar.get(RAIL_COOKIE)?.value === "collapsed" || parseTheme(visitor.theme).layout === "focus";
  /* Off Home the side chat starts open, unless the visitor closed it. */
  const sideOpen = jar.get(SIDE_CHAT_COOKIE)?.value !== "closed";
  const agentSide = parseAgentSide(jar.get(AGENT_SIDE_COOKIE)?.value);
  const messages = thread ? await loadMessages(thread.id) : [];
  let research = null;
  if (visitor.inviteId) {
    const invite = await getInvite(visitor.inviteId);
    if (invite) research = await researchFor(invite).catch(() => null);
  }
  const plan = initializePlanProgress(research);

  const designer = designerBranding();

  return (
    <ChatProvider
      initialInbox={inbox}
      initialItemId={landing?.id ?? null}
      initialMessages={messages}
      companies={companies}
      sourceLabels={Object.fromEntries([...sourceIndex().values()].map((src) => [src.id, src.label]))}
      initialSideOpen={sideOpen}
      initialAgentSide={agentSide}
      designer={designer}
      plan={plan}
    >
      <AppShell
        companies={companies}
        visitor={{ name: visitor.name, company: visitor.company }}
        designer={designer}
        admin={await isAdmin()}
        initialCollapsed={railCollapsed}
      >
        {children}
      </AppShell>
    </ChatProvider>
  );
}

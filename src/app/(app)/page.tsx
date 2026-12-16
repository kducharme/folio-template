import { ContinuousChatHome } from "@/components/chat/continuous-chat-home";
import { InboxHome } from "@/components/inbox/inbox-home";
import { getVisitor } from "@/lib/auth/session";
import { getAbout, isTodo } from "@/lib/content";
import { getInvite } from "@/lib/invites";
import { initializePlanProgress } from "@/lib/plan";
import { researchFor } from "@/lib/research/store";

/* Home is either:
   - Plan-guided continuous chat (when invite has research.plan)
   - The visitor's inbox (legacy mode, per-item conversations) */
export default async function HomePage() {
  const { contact } = getAbout();
  const links = [
    contact.linkedin && !isTodo(contact.linkedin) ? { label: "Message me on LinkedIn", href: contact.linkedin } : null,
    contact.calendar && !isTodo(contact.calendar) ? { label: "Book a call", href: contact.calendar } : null,
    contact.email && !isTodo(contact.email) ? { label: "Email me", href: `mailto:${contact.email}` } : null,
  ].filter((l): l is { label: string; href: string } => !!l);

  // Check if this visitor has a plan-guided invite
  const visitor = await getVisitor();
  if (visitor?.inviteId) {
    const invite = await getInvite(visitor.inviteId);
    if (invite) {
      const research = await researchFor(invite).catch(() => null);
      if (research?.plan && research.plan.length > 0) {
        // Plan-guided continuous chat mode
        const planProgress = initializePlanProgress(research);
        return <ContinuousChatHome initialPlan={planProgress} />;
      }
    }
  }

  // Legacy inbox mode (backward compatibility)
  return <InboxHome contact={links} />;
}

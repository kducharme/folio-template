import { ContinuousChatHome } from "@/components/chat/continuous-chat-home";
import { getVisitor } from "@/lib/auth/session";
import { getInvite } from "@/lib/invites";
import { initializePlanProgress } from "@/lib/plan";
import { researchFor } from "@/lib/research/store";

/* Home is one continuous chat. A research plan tailors the steps; everyone
   else, including the open demo, gets the default plan from the portfolio. */
export default async function HomePage() {
  const visitor = await getVisitor();
  let research = null;
  if (visitor?.inviteId) {
    const invite = await getInvite(visitor.inviteId);
    if (invite) research = await researchFor(invite).catch(() => null);
  }
  return <ContinuousChatHome initialPlan={initializePlanProgress(research)} />;
}

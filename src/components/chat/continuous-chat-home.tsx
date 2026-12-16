"use client";

import { useEffect, useState } from "react";

import { useConversation } from "@/components/chat/chat-provider";
import { chatWithAgentLabel } from "@/lib/designer-public";
import { Conversation } from "@/components/chat/conversation";
import { PlanPanel } from "@/components/plan/plan-panel";
import type { PlanProgress } from "@/lib/plan";
import { cn } from "@/lib/utils";

/* ── Continuous Chat Home ─────────────────────────────────────────────────────
   One continuous conversation. The agent sits on the left; "Personalized for
   you" sits on the right (a collapsible strip on a phone). The agent opens
   with a first-person intro, then follows the plan while adapting to questions.
   ─────────────────────────────────────────────────────────────────────────── */

export function ContinuousChatHome({ initialPlan }: { initialPlan: PlanProgress }) {
  const { welcome, designer } = useConversation();
  const [plan] = useState<PlanProgress>(initialPlan);

  // Kick off the welcome when the thread is empty
  useEffect(() => {
    welcome();
  }, [welcome]);

  // TODO: Update plan progress based on agent responses
  // This will be wired up when we add the plan-tracking tool
  // For now, the plan is static and shown to guide the conversation

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
      <div className="order-2 flex min-h-0 min-w-0 flex-1 flex-col md:order-1">
        <Conversation
          key="continuous"
          header={
            <header className="flex h-12 shrink-0 items-center gap-2 border-b px-6">
              <h1 className="body-sm-semibold min-w-0 flex-1 truncate">{chatWithAgentLabel(designer)}</h1>
            </header>
          }
        />
      </div>
      <div className={cn("order-1 w-full shrink-0 md:order-2 md:w-[320px]")}>
        <PlanPanel progress={plan} />
      </div>
    </div>
  );
}

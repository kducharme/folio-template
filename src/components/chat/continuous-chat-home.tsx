"use client";

import { useEffect, useState } from "react";

import { useConversation } from "@/components/chat/chat-provider";
import { chatWithAgentLabel } from "@/lib/designer-public";
import { Conversation } from "@/components/chat/conversation";
import { PlanPanel } from "@/components/plan/plan-panel";
import type { PlanProgress } from "@/lib/plan";
import { cn } from "@/lib/utils";

/* ── Continuous Chat Home ─────────────────────────────────────────────────────
   The plan-guided experience: ONE continuous conversation with the agent,
   guided by a personalized plan shown in a panel on the right. The agent
   opens with a first-person intro, then follows the plan while adapting to
   visitor questions. Steps are checked off automatically as they're covered.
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
    <div className="flex min-h-0 min-w-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Conversation
          key="continuous"
          header={
            <header className="flex h-12 shrink-0 items-center gap-2 border-b px-6">
              <h1 className="body-sm-semibold min-w-0 flex-1 truncate">{chatWithAgentLabel(designer)}</h1>
            </header>
          }
        />
      </div>
      <div className={cn("hidden md:flex", "w-[320px] shrink-0")}>
        <PlanPanel progress={plan} />
      </div>
    </div>
  );
}

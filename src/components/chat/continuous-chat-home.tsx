"use client";

import { ArrowLineLeft, ArrowLineRight } from "@phosphor-icons/react";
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
  const { welcome, designer, agentSide, setAgentSide } = useConversation();
  const [plan] = useState<PlanProgress>(initialPlan);

  // Kick off the welcome when the thread is empty
  useEffect(() => {
    welcome();
  }, [welcome]);

  // TODO: Update plan progress based on agent responses
  // This will be wired up when we add the plan-tracking tool
  // For now, the plan is static and shown to guide the conversation

  return (
    <div
      data-agent-side={agentSide}
      className={cn(
        "bg-sidebar flex min-h-0 min-w-0 flex-1 flex-col md:gap-3 md:p-3",
        agentSide === "right" ? "md:flex-row-reverse" : "md:flex-row",
      )}
    >
      <div className="bg-background order-2 flex min-h-0 min-w-0 flex-1 flex-col md:order-none md:overflow-hidden md:rounded-lg">
        <Conversation
          key="continuous"
          header={
            <header className="hidden h-11 shrink-0 items-center gap-2 border-b px-4 md:flex md:h-12 md:px-6">
              <h1 className="body-sm-semibold min-w-0 flex-1 truncate">{chatWithAgentLabel(designer)}</h1>
              <button
                type="button"
                aria-label={agentSide === "left" ? "Pin chat to the right" : "Pin chat to the left"}
                onClick={() => setAgentSide(agentSide === "left" ? "right" : "left")}
                className="text-muted-foreground hover:bg-muted hover:text-foreground hidden size-8 items-center justify-center rounded-md md:flex"
              >
                {agentSide === "left" ? <ArrowLineRight className="size-4" aria-hidden /> : <ArrowLineLeft className="size-4" aria-hidden />}
              </button>
            </header>
          }
        />
      </div>
      <div className="bg-background order-1 w-full shrink-0 md:order-none md:w-[320px] md:overflow-hidden md:rounded-lg">
        <PlanPanel progress={plan} />
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CaretDown, CaretUp, Info } from "@phosphor-icons/react";
import * as Tooltip from "@radix-ui/react-tooltip";

import { IconButton } from "@/components/ds/buttons";
import { cn } from "@/lib/utils";
import { useConversation } from "@/components/chat/chat-provider";
import type { PlanProgress } from "@/lib/plan";

export function PlanPanel({ progress }: { progress: PlanProgress }) {
  const { designer } = useConversation();
  const [collapsed, setCollapsed] = useState(true);
  
  const { steps } = progress;
  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;

  return (
    <div className="bg-background border-border sticky top-0 z-10 flex w-full flex-col border-b shadow-sm md:static md:w-[320px] md:border-b-0 md:shadow-none">
      <div className="flex h-11 items-center gap-2 px-3 md:h-12 md:px-4">
        <h2 className="body-sm-semibold flex-1">Personalized for you</h2>
        <Tooltip.Provider delayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground inline-flex h-6 w-6 items-center justify-center rounded transition-colors"
                aria-label="About this plan"
              >
                <Info weight="bold" className="h-4 w-4" />
              </button>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                className="bg-popover text-popover-foreground animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 z-50 max-w-xs rounded-lg border px-3 py-2 text-sm shadow-md"
                sideOffset={5}
              >
                This plan was tailored for your company and role, guiding you through the most relevant parts of {designer.firstName}&apos;s work.
                <Tooltip.Arrow className="fill-popover" />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
        <IconButton
          aria-label={collapsed ? "Expand plan" : "Collapse plan"}
          onClick={() => setCollapsed(!collapsed)}
          className="md:hidden"
        >
          {collapsed ? <CaretDown aria-hidden /> : <CaretUp aria-hidden />}
        </IconButton>
      </div>
      
      <div className={cn("flex flex-col gap-2 p-4 pt-2", collapsed && "max-md:hidden")}>
          <div className="text-muted-foreground mb-2 text-xs">
            {completedCount} of {totalCount} completed
          </div>
          <div className="flex flex-col gap-1.5">
            {steps.map((step) => {
              const isCurrent = !step.completed && steps.filter((s) => s.completed).length === steps.indexOf(step);
              const isUpcoming = !step.completed && !isCurrent;
              
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-all",
                    step.completed && "border-border/50 bg-muted/30",
                    isCurrent && "border-primary/50 bg-primary/5",
                    isUpcoming && "border-border/30 bg-background"
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      step.completed && "bg-primary/20 text-primary",
                      isCurrent && "bg-primary text-primary-foreground",
                      isUpcoming && "bg-muted text-muted-foreground"
                    )}
                  >
                    {step.completed ? "✓" : steps.indexOf(step) + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "text-sm font-medium leading-snug",
                        step.completed && "text-muted-foreground line-through",
                        isCurrent && "text-foreground",
                        isUpcoming && "text-muted-foreground"
                      )}
                    >
                      {step.title}
                    </div>
                    {isCurrent && (
                      <div className="text-muted-foreground mt-1 text-xs leading-relaxed">
                        {step.goal}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
    </div>
  );
}

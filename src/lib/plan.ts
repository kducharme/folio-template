import "server-only";

import { getAbout, getProjects } from "@/lib/content";
import { designerBranding } from "@/lib/designer";
import { fallbackPlan, planBrief } from "@/lib/plan-steps";
import type { PlanStep, Research } from "@/lib/research/package";

export { planBrief };

/* ── The plan: continuous chat guided by steps ────────────────────────────────
   A researched invite carries research.plan: steps written after comparing
   the portfolio to the role. Count and order come from that assessment.
   Each step has a rationale the agent uses and the visitor does not see.
   When no plan was stored, generateDefaultPlan is the last resort.
   ─────────────────────────────────────────────────────────────────────────── */

export type PlanProgress = {
  steps: Array<PlanStep & { completed: boolean }>;
  currentStep: PlanStep | null;
};

/** Last resort when research.plan is missing. Titles name the case studies. */
export function generateDefaultPlan(research: Research | null): PlanStep[] {
  const { name, title, firstName } = designerBranding();
  const about = getAbout();
  return fallbackPlan({
    name,
    firstName,
    title,
    email: about.contact.email?.trim() || null,
    projects: getProjects().map((project) => ({ slug: project.slug, title: project.title, summary: project.summary })),
    emphasis: research?.emphasis,
  });
}

/** The stored plan, or the fallback when none was written. */
export function initializePlanProgress(research: Research | null): PlanProgress {
  const plan = research?.plan?.length ? research.plan : generateDefaultPlan(research);
  return {
    steps: plan.map((step) => ({ ...step, completed: false })),
    currentStep: plan[0] || null,
  };
}

/** Mark a step as completed and advance to the next uncompleted step. */
export function advancePlan(progress: PlanProgress, completedStepId: string): PlanProgress {
  const updatedSteps = progress.steps.map((step) =>
    step.id === completedStepId ? { ...step, completed: true } : step
  );
  
  const nextStep = updatedSteps.find((step) => !step.completed) || null;
  
  return {
    steps: updatedSteps,
    currentStep: nextStep,
  };
}

/** Check if a message topic covers a plan step's goal. */
export function checkStepCoverage(step: PlanStep, messageContent: string, projectsShown: string[]): boolean {
  const content = messageContent.toLowerCase();
  const goal = step.goal.toLowerCase();
  
  // Check if step's project slugs appear in shown projects
  if (step.projectSlugs && step.projectSlugs.length > 0) {
    const projectsCovered = step.projectSlugs.some((slug) => projectsShown.includes(slug));
    if (projectsCovered) return true;
  }
  
  // Check if message content relates to step goal (simple keyword matching)
  const keywords = goal.split(/\s+/).filter((w) => w.length > 4);
  const matchCount = keywords.filter((kw) => content.includes(kw)).length;
  
  return matchCount >= Math.min(2, keywords.length / 2);
}


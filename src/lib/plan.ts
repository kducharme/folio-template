import "server-only";

import { getAbout, getCompanies, getProjects } from "@/lib/content";
import { designerBranding } from "@/lib/designer";
import type { PlanStep, Research } from "@/lib/research/package";

/* ── The plan: continuous chat guided by steps ────────────────────────────────
   Each invite can carry a plan (research.plan): an ordered list of steps that
   guide the visitor through the conversation. The agent follows visitor
   questions naturally and checks off steps as they're covered. When no plan
   is given, we generate a sensible default from the knowledge base.
   ─────────────────────────────────────────────────────────────────────────── */

export type PlanProgress = {
  steps: Array<PlanStep & { completed: boolean }>;
  currentStep: PlanStep | null;
};

/** Generate a default plan when none is provided. Always starts with intro,
 *  highlights the lead company's projects, and ends with a close step. */
export function generateDefaultPlan(research: Research | null): PlanStep[] {
  const { name, title } = designerBranding();
  const projects = getProjects();
  const companies = getCompanies();
  const leadCompany = companies[0];
  const leadProjects = leadCompany?.projects.slice(0, 2) ?? projects.slice(0, 2);
  const otherProjects = projects.filter((p) => !leadProjects.some((lp) => lp.slug === p.slug)).slice(0, 2);
  const aboutContact = getAbout().contact.email?.trim() || null;

  const steps: PlanStep[] = [
    {
      id: "intro",
      title: "Introduction",
      goal: `Introduce ${name}: ${title}. Set the stage for the conversation from the about and knowledge content.`,
      projectSlugs: [],
    },
  ];

  if (leadProjects.length) {
    steps.push({
      id: "featured-work",
      title: leadCompany ? `${leadCompany.name} work` : "Featured work",
      goal: `Share the strongest work from ${leadCompany?.name ?? "the portfolio"}, grounded in the case studies.`,
      projectSlugs: leadProjects.map((p) => p.slug),
    });
  }

  const emphasis = research?.emphasis?.join(" ").toLowerCase() || "";
  if (otherProjects.length && (emphasis.includes("platform") || emphasis.includes("earlier") || emphasis.includes("background"))) {
    steps.push({
      id: "earlier-work",
      title: "More background",
      goal: "Show supporting projects from other companies as evidence of range and craft.",
      projectSlugs: otherProjects.map((p) => p.slug),
    });
  }

  steps.push({
    id: "close",
    title: `Get to know ${name.split(" ")[0]} more`,
    goal: aboutContact
      ? `Warm invitation to connect directly. Email ${name} at ${aboutContact}. NO Calendly or booking links.`
      : `Warm invitation to connect directly via the contact options in the content. NO Calendly or booking links.`,
    projectSlugs: [],
  });

  return steps;
}

/** Initialize plan progress from the research package. */
export function initializePlanProgress(research: Research | null): PlanProgress {
  const plan = research?.plan || generateDefaultPlan(research);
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

/** Plan brief for the agent's system prompt. */
export function planBrief(progress: PlanProgress): string {
  const { steps, currentStep } = progress;
  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  
  const lines: string[] = [
    "<plan>",
    `This conversation is guided by a ${totalCount}-step plan. Progress: ${completedCount}/${totalCount} steps completed.`,
    "",
    "Steps:",
  ];
  
  for (const step of steps) {
    const status = step.completed ? "✓ done" : step.id === currentStep?.id ? "← current" : "upcoming";
    lines.push(`- ${step.title} (${status})`);
    lines.push(`  Goal: ${step.goal}`);
    if (step.projectSlugs && step.projectSlugs.length > 0) {
      lines.push(`  Projects: ${step.projectSlugs.join(", ")}`);
    }
  }
  
  lines.push("");
  lines.push("Follow the visitor's questions naturally. The plan is a guide, not a script:");
  lines.push("- When your answer covers a step's goal, check it off automatically");
  lines.push("- The visitor doesn't see step transitions; keep the conversation flowing");
  lines.push("- If they ask about a future step, answer it and mark that step complete");
  lines.push("- Order is relevance-first: adapt to their interests");
  lines.push("");
  
  if (currentStep) {
    lines.push(`Current focus: ${currentStep.title}`);
    lines.push(`Goal: ${currentStep.goal}`);
  }
  
  lines.push("</plan>");
  
  return lines.join("\n");
}

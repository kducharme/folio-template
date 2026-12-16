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

function looksLikeAgentWork(project: { title: string; summary: string; tags?: string[]; badges?: string[] }) {
  return /agent|assistant|\bai\b/i.test([project.title, project.summary, ...(project.tags ?? []), ...(project.badges ?? [])].join(" "));
}

/** Generate a default plan when none is provided. Always intro, then agent
 *  work, then other projects, then a close. */
export function generateDefaultPlan(research: Research | null): PlanStep[] {
  const { name, title, firstName } = designerBranding();
  const projects = getProjects();
  const companies = getCompanies();
  const agentProjects = projects.filter(looksLikeAgentWork).slice(0, 2);
  const lead = agentProjects.length ? agentProjects : projects.slice(0, 1);
  const rest = projects.filter((p) => !lead.some((lp) => lp.slug === p.slug)).slice(0, 2);
  const aboutContact = getAbout().contact.email?.trim() || null;
  const emphasis = research?.emphasis?.filter(Boolean).slice(0, 2).join("; ");
  const leadNames = lead.map((p) => p.title).join(" and ") || "the portfolio";
  const companyName = companies.find((c) => lead.some((p) => p.company === c.name))?.name;

  return [
    {
      id: "intro",
      title: "Introduction",
      goal: `Introduce ${name}: ${title}. Set the stage from the about page and knowledge notes.${emphasis ? ` Keep their interest in mind: ${emphasis}.` : ""}`,
      projectSlugs: [],
    },
    {
      id: "agent-work",
      title: "Agent work",
      goal: companyName
        ? `Share the agent and AI work at ${companyName}, grounded in ${leadNames}.`
        : `Share the agent and AI work, grounded in ${leadNames}.`,
      projectSlugs: lead.map((p) => p.slug),
    },
    {
      id: "projects",
      title: "Projects",
      goal: rest.length
        ? `Walk through the other case studies as evidence of range: ${rest.map((p) => p.title).join(", ")}.`
        : "Walk through the rest of the case studies as evidence of range and craft.",
      projectSlugs: rest.map((p) => p.slug),
    },
    {
      id: "close",
      title: `Get to know ${firstName} more`,
      goal: aboutContact
        ? `Warm invitation to connect directly. Email ${name} at ${aboutContact}. NO Calendly or booking links.`
        : "Warm invitation to connect directly via the contact options in the content. NO Calendly or booking links.",
      projectSlugs: [],
    },
  ];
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

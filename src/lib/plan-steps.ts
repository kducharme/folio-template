import type { PlanStep } from "@/lib/research/package";

/* The last-resort plan, used only when an invite has no researched plan.
   Titles name the person and the case studies. They are not slot labels
   ("Agent work", "The work", "Close"). A researched plan replaces this. */

export type FallbackProject = { slug: string; title: string; summary: string };

export type FallbackPlanInput = {
  name: string;
  firstName: string;
  title: string;
  email: string | null;
  projects: FallbackProject[];
  emphasis?: string[];
};

const looksLikeAgent = (project: FallbackProject) =>
  /agent|assistant|\bai\b/i.test(`${project.title} ${project.summary}`);

function clip(value: string, max: number) {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Case studies the research emphasis names, in the order they are named. */
function highlighted(projects: FallbackProject[], emphasis: string[] | undefined) {
  const text = (emphasis ?? []).join("\n");
  return projects
    .filter((project) => text.includes(project.slug))
    .sort((a, b) => text.indexOf(a.slug) - text.indexOf(b.slug));
}

function projectsToShow(projects: FallbackProject[], emphasis: string[] | undefined) {
  const named = highlighted(projects, emphasis);
  if (named.length) return named.slice(0, 3);
  const agent = projects.filter(looksLikeAgent).slice(0, 2);
  const lead = agent.length ? agent : projects.slice(0, 1);
  const rest = projects.filter((project) => !lead.some((item) => item.slug === project.slug)).slice(0, 1);
  return [...lead, ...rest];
}

export function fallbackPlan(input: FallbackPlanInput): PlanStep[] {
  const shown = projectsToShow(input.projects, input.emphasis);
  const steps: PlanStep[] = [
    {
      id: "meet",
      title: `Meet ${input.firstName}`,
      goal: `Introduce ${input.name}, ${input.title}, from the about page.`,
      rationale: "Fallback. No researched plan was stored, so the chat opens with who the designer is.",
    },
  ];
  for (const project of shown) {
    steps.push({
      id: project.slug,
      title: project.title,
      goal: clip(`Walk through ${project.title}. ${project.summary}`, 500),
      rationale: "Fallback. This case study is in the portfolio. A researched plan would say why it matches the role.",
      projectSlugs: [project.slug],
    });
  }
  steps.push({
    id: "write",
    title: `Write ${input.firstName}`,
    goal: input.email
      ? `Invite them to email ${input.name} at ${input.email}. No calendar link.`
      : "Invite them to use the contact options in the content. No calendar link.",
    rationale: "Fallback close. The ask is a direct note, not a booking link.",
  });
  return steps;
}

type PlanProgressLike = {
  steps: Array<PlanStep & { completed: boolean }>;
  currentStep: PlanStep | null;
};

/** Plan brief for the agent's system prompt. Rationales stay private. */
export function planBrief(progress: PlanProgressLike): string {
  const { steps, currentStep } = progress;
  const completedCount = steps.filter((step) => step.completed).length;
  const lines: string[] = [
    "<plan>",
    `This conversation is guided by a ${steps.length}-step plan written for this visitor. Progress: ${completedCount}/${steps.length} steps completed.`,
    "The step count and order come from that plan. Do not add a generic tour of every project.",
    "Each rationale is for you. Do not read it aloud. Use it to choose what to show.",
    "",
    "Steps:",
  ];
  for (const step of steps) {
    const status = step.completed ? "done" : step.id === currentStep?.id ? "current" : "upcoming";
    lines.push(`- ${step.title} (${status})`);
    lines.push(`  Goal: ${step.goal}`);
    if (step.rationale) lines.push(`  Why this step: ${step.rationale}`);
    if (step.projectSlugs && step.projectSlugs.length > 0) {
      lines.push(`  Projects: ${step.projectSlugs.join(", ")}`);
    }
  }
  lines.push("");
  lines.push("Follow the visitor's questions. The plan is a guide, not a script:");
  lines.push("- When your answer covers a step's goal, check it off automatically");
  lines.push("- The visitor doesn't see step transitions; keep the conversation flowing");
  lines.push("- If they ask about a later step, answer it and mark that step complete");
  lines.push("");
  if (currentStep) {
    lines.push(`Current focus: ${currentStep.title}`);
    lines.push(`Goal: ${currentStep.goal}`);
    if (currentStep.rationale) lines.push(`Why: ${currentStep.rationale}`);
  }
  lines.push("");
  lines.push(
    "Close every turn, including the opening and a thanks, on a specific next move about the current step (or the next step, if this reply already covered the current one). Name the work and why it matters for them. Example: \"Want to see how Northstar's citations work? It maps to AI Assist on board books.\" Then suggest_questions. The chips are that move, in the visitor's voice. Never end on an open \"what would you like to explore?\"",
  );
  lines.push("</plan>");
  return lines.join("\n");
}

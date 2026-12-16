import type { UIMessage } from "ai";

import type { PlanStep } from "@/lib/research/package";

/* ── Move the visitor forward ─────────────────────────────────────────────────
   Every agent turn, including the prepared welcome, closes on the plan: one
   specific next move, then chips for that move. A model that ends on an open
   "what would you like?" or skips suggest_questions is repaired here, so the
   visitor always has something to tap and never a passive closer.
   Pure: no server-only imports, so the chat client can run the same repair.
   ─────────────────────────────────────────────────────────────────────────── */

/** An open closer that waits for the visitor instead of offering a next move. */
const PASSIVE =
  /\b(?:what (?:else )?would you like(?: to (?:dive into|explore|look at|know|see|do))?|where should we start|what should we (?:look at|start with|dive into)|what can i help you|anything else i can help|let me know if)\b/i;

type Step = Pick<PlanStep, "title" | "goal">;

function sentences(text: string) {
  return text.trimEnd().split(/(?<=[.!?])\s+/).filter(Boolean);
}

function titleWords(title: string, min: number) {
  return title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= min);
}

function clip(text: string) {
  const trimmed = text.replace(/\s+/g, " ").trim();
  return trimmed.length <= 60 ? trimmed : `${trimmed.slice(0, 59).trimEnd()}…`;
}

/** The step this reply should offer: the current one, or the next when the
 *  reply already talked about the current step. */
export function offerStep<T extends Step>(steps: T[], index: number, text: string): T | null {
  if (!steps.length) return null;
  const i = Math.min(Math.max(index, 0), steps.length - 1);
  const current = steps[i]!;
  /* A long word from the title ("citations"), not a short one the product
     name also uses ("assist"), so mentioning AI Assist does not skip the step. */
  const covered = titleWords(current.title, 7).some((word) => text.toLowerCase().includes(word));
  if (covered && i + 1 < steps.length) return steps[i + 1]!;
  return current;
}

/** A specific next move. Names the step and uses its goal as the hook. */
export function hookFor(step: Step): string {
  const title = step.title.replace(/[?!.]+$/g, "").trim();
  const goal = step.goal.replace(/\s+/g, " ").trim().replace(/[.?!]+$/, "");
  const lead = goal.length > 140 ? `${goal.slice(0, 137).trimEnd()}…` : goal;
  return `Want to see how ${title} works? ${lead}.`;
}

/** Two short chips in the visitor's voice, about that step. */
export function chipsFor(step: Step | null): string[] {
  if (!step) return ["Show me a project that fits", "How do you make decisions?"];
  const title = step.title.replace(/[?!.]/g, "").trim();
  const chips = [clip(`How does ${title} work?`), clip(`Walk me through ${title}`)].filter(
    (chip) => chip.length >= 3 && chip.length <= 60,
  );
  return chips.length >= 2 ? chips : ["Show me a project that fits", "How do you make decisions?"];
}

/** Drop the hook this repair already added, so a second pass sees the reply
 *  and does not walk to the next step because the hook named this one. */
export function bodyForOffer(text: string) {
  const idx = text.search(/(?:^|[.!?]\s+)Want to see how .+ works\?/i);
  if (idx === -1) return text;
  return text.slice(0, idx).trim();
}

/** Replace a passive last sentence with the step's hook. A specific closer stays. */
export function steerClosing(text: string, step: Step): string {
  const parts = sentences(text);
  const last = parts.at(-1) ?? "";
  if (!PASSIVE.test(last)) return text;
  const hook = hookFor(step);
  if (parts.length <= 1) return hook;
  return `${parts.slice(0, -1).join(" ")} ${hook}`;
}

function toolNameOf(part: { type: string; toolName?: string }) {
  return (part.type === "dynamic-tool" ? (part.toolName ?? "") : part.type.replace(/^tool-/, "")).replace(
    /^mcp__[^_]+__/,
    "",
  );
}

/** Labels of the suggest_questions chips already on a message. */
export function promptChipLabels(parts: UIMessage["parts"]): string[] {
  const labels: string[] = [];
  for (const part of parts) {
    if (toolNameOf(part) !== "suggest_questions") continue;
    const output = "output" in part ? (part.output as { thread?: { kind?: string; items?: { type?: string; label?: string }[] }[] } | undefined) : undefined;
    const fromOutput: string[] = [];
    for (const block of output?.thread ?? []) {
      if (block?.kind !== "actions") continue;
      for (const item of block.items ?? []) {
        if (item?.type === "prompt" && item.label) fromOutput.push(item.label);
      }
    }
    if (fromOutput.length) {
      labels.push(...fromOutput);
      continue;
    }
    const input = "input" in part ? (part.input as { questions?: unknown } | undefined) : undefined;
    if (Array.isArray(input?.questions)) {
      for (const question of input.questions) if (typeof question === "string") labels.push(question);
    }
  }
  return labels;
}

function chipsMatchStep(chips: string[], step: Step) {
  const vocab = titleWords(step.title, 5);
  if (!vocab.length) return false;
  const blob = chips.join(" ").toLowerCase();
  return vocab.some((word) => blob.includes(word));
}

function sameChips(a: string[], b: string[]) {
  return a.length === b.length && a.every((chip, i) => chip === b[i]);
}

function questionPart(questions: string[]): UIMessage["parts"][number] {
  return {
    type: "tool-suggest_questions",
    toolCallId: "plan-chips",
    state: "output-available",
    input: { questions },
    output: {
      thread: [
        {
          kind: "actions",
          items: questions.map((question) => ({ type: "prompt", label: question, prompt: question })),
        },
      ],
    },
  } as UIMessage["parts"][number];
}

/** Rewrite a passive closer and add plan chips when this turn has none that
 *  belong to a plan step. Returns the same message when nothing changes. */
export function steerMessage<T extends { role: string; parts: UIMessage["parts"] }>(
  message: T,
  steps: Step[],
  index: number,
): T {
  if (message.role !== "assistant" || steps.length === 0) return message;
  const joined = message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => part.text)
    .join("\n");
  const step = offerStep(steps, index, bodyForOffer(joined));
  if (!step) return message;

  const parts = message.parts.slice();
  let lastText = -1;
  parts.forEach((part, i) => {
    if (part.type === "text" && part.text.trim()) lastText = i;
  });
  let textChanged = false;
  if (lastText >= 0) {
    const part = parts[lastText];
    if (part?.type === "text") {
      const next = steerClosing(part.text, step);
      if (next !== part.text) {
        parts[lastText] = { ...part, text: next };
        textChanged = true;
      }
    }
  }

  const wanted = chipsFor(step);
  const existing = promptChipLabels(parts);
  const keep =
    sameChips(existing, wanted) || (existing.length >= 2 && steps.some((candidate) => chipsMatchStep(existing, candidate)));
  if (keep && !textChanged) return message;
  if (!keep) {
    const without = parts.filter((part) => toolNameOf(part) !== "suggest_questions");
    without.push(questionPart(wanted));
    return { ...message, parts: without };
  }
  return { ...message, parts };
}

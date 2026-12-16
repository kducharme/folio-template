import "server-only";

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import { z } from "zod";

/* ── Skills ───────────────────────────────────────────────────────────────────
   Procedures for particular situations (a job description, a salary question,
   something the notes don't cover), one markdown file each in content/skills.
   The agent sees only each skill's name and when to use it; it loads the
   steps with load_skill when the situation comes up, so the base prompt stays
   small and a procedure can change without touching code. Some tools only run
   once their skill is loaded this turn (lib/agent/tools).
   ─────────────────────────────────────────────────────────────────────────── */

const SKILLS_DIR = join(process.cwd(), "content", "skills");

const skillMeta = z.object({
  name: z.string(),
  description: z.string(),
  /** Tools the steps call; the gated ones refuse to run without the skill. */
  tools: z.array(z.string()).default([]),
});

export type Skill = z.infer<typeof skillMeta> & { steps: string };

export const getSkills = cache((): Skill[] =>
  readdirSync(SKILLS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data, content } = matter(readFileSync(join(SKILLS_DIR, f), "utf8"));
      return { ...skillMeta.parse(data), steps: content.trim() };
    })
    .sort((a, b) => a.name.localeCompare(b.name)),
);

export function getSkill(name: string) {
  return getSkills().find((s) => s.name === name) ?? null;
}

/** The index the agent always sees: names and when to reach for each. */
export function skillIndex() {
  return getSkills()
    .map((s) => `- ${s.name}: ${s.description}`)
    .join("\n");
}

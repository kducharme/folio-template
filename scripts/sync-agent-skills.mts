/* Copy skills/<name>/ into the folders Cursor and Claude Code read.
   Edit skills/ only, then run: npm run sync-skills */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const canonical = join(root, "skills");
const targets = [".cursor/skills", ".claude/skills"];
const notice = (name: string) =>
  `<!-- GENERATED from skills/${name}/SKILL.md. Edit that file, then run npm run sync-skills. -->\n`;

const names = readdirSync(canonical, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

if (!names.length) {
  console.error("No skills in skills/. Nothing to sync.");
  process.exit(1);
}

for (const target of targets) {
  const destRoot = join(root, target);
  mkdirSync(destRoot, { recursive: true });
  for (const existing of readdirSync(destRoot, { withFileTypes: true })) {
    if (existing.isDirectory() && !names.includes(existing.name)) {
      rmSync(join(destRoot, existing.name), { recursive: true, force: true });
    }
  }
  for (const name of names) {
    const src = join(canonical, name);
    const dest = join(destRoot, name);
    rmSync(dest, { recursive: true, force: true });
    cpSync(src, dest, { recursive: true });
    const skillPath = join(dest, "SKILL.md");
    const body = readFileSync(skillPath, "utf8");
    if (!body.startsWith("<!-- GENERATED")) writeFileSync(skillPath, notice(name) + body);
  }
}

console.log(`Synced ${names.length} skills to ${targets.join(" and ")}.`);

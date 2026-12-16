import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { accept, generatedPlanError, researchInput } from "@/lib/research/package";

const root = join(import.meta.dirname, "../../..");

describe("tailored invite example", () => {
  const payload = JSON.parse(readFileSync(join(root, "skills/create-tailored-invite/example-payload.json"), "utf8"));

  it("has the invite fields the API requires", () => {
    assert.equal(typeof payload.name, "string");
    assert.ok(payload.name.length > 0);
    assert.equal(payload.source, "assistant_sourced");
    assert.equal(typeof payload.research, "object");
  });

  it("accepts the research package", () => {
    const research = researchInput.parse(payload.research);
    assert.equal(generatedPlanError(research), null);
    const taken = accept(research, null, "replace", "assistant");
    assert.equal(taken.ok, true);
    if (taken.ok) assert.equal(taken.research.audience.length, 1);
  });
});

describe("agent skill mirrors", () => {
  const names = readdirSync(join(root, "skills"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const folder of [".cursor/skills", ".claude/skills"]) {
    it(`${folder} matches skills/`, () => {
      for (const name of names) {
        const canonical = readFileSync(join(root, "skills", name, "SKILL.md"), "utf8");
        const copy = readFileSync(join(root, folder, name, "SKILL.md"), "utf8").replace(
          /^<!-- GENERATED[\s\S]*?-->\n/,
          "",
        );
        assert.equal(copy, canonical, `${folder}/${name}`);
      }
    });
  }
});

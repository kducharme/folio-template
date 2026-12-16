import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fallbackPlan, planBrief } from "./plan-steps";

const GENERIC = /^(agent work|the work|projects|close|hello|introduction)$/i;

describe("fallbackPlan", () => {
  const plan = fallbackPlan({
    name: "Alex Rivera",
    firstName: "Alex",
    title: "Product Designer",
    email: "alex@example.com",
    projects: [
      { slug: "northstar-assistant", title: "Northstar Assistant", summary: "A guided coworker that shows its work." },
      { slug: "northstar-onboarding", title: "Onboarding Redesign", summary: "A first project instead of a checklist." },
      { slug: "meridian-insights", title: "Insights Dashboard", summary: "A dashboard operators can scan." },
    ],
    emphasis: ["Lead with these case studies: northstar-onboarding, northstar-assistant"],
  });

  it("names the person and the highlighted case studies, in the order they were named", () => {
    assert.deepEqual(
      plan.map((step) => step.title),
      ["Meet Alex", "Onboarding Redesign", "Northstar Assistant", "Write Alex"],
    );
    assert.equal(plan[1]?.projectSlugs?.[0], "northstar-onboarding");
    for (const step of plan) {
      assert.equal(GENERIC.test(step.title), false);
      assert.ok(step.rationale);
    }
  });
});

describe("planBrief", () => {
  it("gives the agent the rationale and does not turn the plan into a fixed tour", () => {
    const brief = planBrief({
      currentStep: {
        id: "citations",
        title: "Citations in AI Assist",
        goal: "Show the work.",
        rationale: "The posting asks for sources a director can check.",
      },
      steps: [
        {
          id: "citations",
          title: "Citations in AI Assist",
          goal: "Show the work.",
          rationale: "The posting asks for sources a director can check.",
          completed: false,
        },
      ],
    });
    assert.match(brief, /Why this step: The posting asks for sources a director can check/);
    assert.match(brief, /Do not add a generic tour/);
    assert.match(brief, /specific next move/);
    assert.doesNotMatch(brief, /then agent work/);
  });
});

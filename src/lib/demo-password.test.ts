import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { demoPasswordMatches } from "./demo-password";

describe("demo password", () => {
  it("matches the configured password exactly", () => {
    assert.equal(demoPasswordMatches("linear-demo-run", "linear-demo-run"), true);
    assert.equal(demoPasswordMatches("  linear-demo-run ", "linear-demo-run"), true);
  });

  it("rejects anything else", () => {
    assert.equal(demoPasswordMatches("linear-demo-ru", "linear-demo-run"), false);
    assert.equal(demoPasswordMatches("LINEAR-DEMO-RUN", "linear-demo-run"), false);
    assert.equal(demoPasswordMatches("", "linear-demo-run"), false);
  });

  it("never matches when no demo password is configured", () => {
    assert.equal(demoPasswordMatches("anything", undefined), false);
    assert.equal(demoPasswordMatches("anything", "   "), false);
  });
});

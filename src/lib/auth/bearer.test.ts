import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bearerMatches } from "./bearer";

describe("bearerMatches", () => {
  it("accepts the exact bearer secret", () => {
    assert.equal(bearerMatches("Bearer cron-secret", "cron-secret"), true);
  });

  it("fails closed when the secret is unset or the header is wrong", () => {
    assert.equal(bearerMatches("Bearer cron-secret", undefined), false);
    assert.equal(bearerMatches("Bearer cron-secret", ""), false);
    assert.equal(bearerMatches(null, "cron-secret"), false);
    assert.equal(bearerMatches("Bearer ", "cron-secret"), false);
    assert.equal(bearerMatches("Bearer other", "cron-secret"), false);
    assert.equal(bearerMatches("cron-secret", "cron-secret"), false);
  });
});

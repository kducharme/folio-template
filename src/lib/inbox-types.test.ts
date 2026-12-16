import assert from "node:assert/strict";
import { test } from "node:test";

import { isWhy, whySlug } from "./inbox-types";

test("the company item is why-<company>, or why without one", () => {
  assert.equal(whySlug("Linear"), "why-linear");
  assert.equal(whySlug("Acme Health, Inc."), "why-acme-health-inc");
  assert.equal(whySlug("Café Labs"), "why-cafe-labs");
  assert.equal(whySlug(null), "why");
  assert.equal(whySlug("  "), "why");
  assert.ok(whySlug("A very long company name that keeps going and going").length <= 40);
});

test("both forms count as the company item", () => {
  assert.ok(isWhy("why"));
  assert.ok(isWhy("why-linear"));
  assert.ok(!isWhy("intro"));
  assert.ok(!isWhy("whyte-labs"));
});

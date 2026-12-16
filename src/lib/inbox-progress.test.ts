import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { inboxProgressOf, progressLabel } from "./inbox-progress";

describe("inbox progress", () => {
  it("counts done items against everything that isn't dismissed", () => {
    const p = inboxProgressOf([
      { status: "done", kind: "default" },
      { status: "open", kind: "default" },
      { status: "unread", kind: "default" },
      { status: "dismissed", kind: "added" },
      { status: "done", kind: "added" },
    ]);
    assert.deepEqual(p, { done: 2, total: 4, added: 2 });
    assert.equal(progressLabel(p), "2 of 4 done");
  });

  it("reads as zero of three for a fresh inbox", () => {
    const p = inboxProgressOf(["unread", "unread", "unread"].map((status) => ({ status, kind: "default" })));
    assert.equal(progressLabel(p), "0 of 3 done");
  });

  it("says there's no inbox before the first visit", () => {
    assert.equal(progressLabel(inboxProgressOf([])), "No inbox yet");
    assert.equal(progressLabel(null), "No inbox yet");
  });

  it("is complete when everything left is done", () => {
    const p = inboxProgressOf([
      { status: "done", kind: "default" },
      { status: "dismissed", kind: "default" },
      { status: "done", kind: "default" },
    ]);
    assert.equal(p.done, p.total);
  });
});

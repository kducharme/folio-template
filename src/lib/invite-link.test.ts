import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { inviteDraftQuery, parseInviteDraft, researchFromDraft } from "./invite-link";

describe("parseInviteDraft", () => {
  it("keeps the fields an agent would put on the link and drops the rest", () => {
    const draft = parseInviteDraft(
      {
        name: "  Ada Lovelace ",
        company: "Northwind",
        role: "Staff Product Designer",
        welcome: "Hello from the portfolio.",
        projects: "northstar-assistant, not a slug!, meridian-insights",
        jobUrl: "https://example.com/jobs/1",
        notes: "ignore\u0000this",
      },
      new Set(["northstar-assistant", "meridian-insights"]),
    );
    assert.equal(draft.name, "Ada Lovelace");
    assert.deepEqual(draft.projects, ["northstar-assistant", "meridian-insights"]);
    assert.equal(draft.jobUrl, "https://example.com/jobs/1");
    assert.equal(draft.notes, "ignorethis");
  });

  it("rejects urls that are not public http(s)", () => {
    const draft = parseInviteDraft({
      jobUrl: "javascript:alert(1)",
      companyUrl: "http://user:pass@example.com/x",
      linkedin: "file:///etc/passwd",
    });
    assert.equal(draft.jobUrl, "");
    assert.equal(draft.companyUrl, "");
    assert.equal(draft.linkedin, "");
  });

  it("clips a very long welcome", () => {
    const draft = parseInviteDraft({ welcome: "a".repeat(800) });
    assert.equal(draft.welcome.length, 500);
  });
});

describe("researchFromDraft", () => {
  it("points the conversation at the highlighted case studies", () => {
    const draft = parseInviteDraft({ company: "Northwind", role: "Designer", welcome: "Hello.", projects: "northstar-assistant" });
    const research = researchFromDraft(draft);
    assert.ok(research);
    assert.equal(research?.plan, undefined);
    assert.match(research?.emphasis?.[0] ?? "", /northstar-assistant/);
    const query = inviteDraftQuery(draft);
    assert.match(query, /welcome=Hello/);
    assert.match(query, /projects=northstar-assistant/);
  });
});

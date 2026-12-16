import assert from "node:assert/strict";
import { test } from "node:test";

import { customItem, generatedPlanError, merge, researchInput, screen, fromInput } from "./package";

test("unknown fields are rejected, at any depth", () => {
  const top = researchInput.safeParse({ roleSummary: "x", favoriteColor: "blue" });
  assert.equal(top.success, false);
  assert.ok(top.error?.issues.some((i) => i.code === "unrecognized_keys"));
  const deep = researchInput.safeParse({ audience: [{ finding: "x", sourceUrl: "https://a.co", confidence: 0.9, note: "y" }] });
  assert.equal(deep.success, false);
});

test("a finding needs an http(s) source and a confidence from 0 to 1", () => {
  assert.equal(researchInput.safeParse({ audience: [{ finding: "x", sourceUrl: "ftp://a.co", confidence: 0.9 }] }).success, false);
  assert.equal(researchInput.safeParse({ audience: [{ finding: "x", sourceUrl: "https://a.co", confidence: 1.4 }] }).success, false);
  assert.equal(researchInput.safeParse({ audience: [{ finding: "x", sourceUrl: "https://a.co/p", confidence: 0.7 }] }).success, true);
});

test("personal findings are dropped and reported; professional ones stay", () => {
  const { research, screened, rejected } = screen({
    audience: [
      { finding: "Writes about design systems and craft on her blog", sourceUrl: "https://a.co/1", confidence: 0.9 },
      { finding: "Recently moved to Denver with her family", sourceUrl: "https://a.co/2", confidence: 0.8 },
      { finding: "Posts about Sunday church services", sourceUrl: "https://a.co/3", confidence: 0.8 },
    ],
    emphasis: ["lead with platform work", "mention you also have kids"],
    company: "A health-tech company with a strong design culture",
  });
  assert.equal(research.audience?.length, 1);
  assert.deepEqual(research.emphasis, ["lead with platform work"]);
  assert.deepEqual(screened.map((s) => s.reason).sort(), ["family", "family", "religion"]);
  assert.equal(rejected.length, 0);
  assert.equal(research.company, "A health-tech company with a strong design culture");
});

test("personal text in the inbox item or the tone is rejected, not dropped", () => {
  const { rejected } = screen({
    tone: "warm",
    inbox: [{ title: "Why Alex", preview: "Congrats on the wedding!" }],
  });
  assert.deepEqual(rejected.map((r) => r.field), ["inbox[0].preview"]);
});

test("the package writes one item at most: the company-specific one", () => {
  const one = { title: "Why Alex, for Linear", preview: "p", body: "b" };
  assert.equal(researchInput.safeParse({ inbox: [one] }).success, true);
  assert.equal(researchInput.safeParse({ inbox: [{ slug: "why-linear", ...one }] }).success, true);
  assert.equal(researchInput.safeParse({ inbox: [one, { title: "Another", preview: "p" }] }).success, false);
  assert.equal(researchInput.safeParse({ inbox: [] }).success, true);
});

test("an older multi-item plan gives its first item that isn't Folio's own", () => {
  const plan = customItem({
    inbox: [
      { slug: "welcome", title: "Hi", preview: "p" },
      { slug: "why", title: "Why", preview: "p" },
      { slug: "engineers", title: "Engineers", preview: "p" },
      { slug: "reach-out", title: "Talk to me", preview: "p" },
    ],
  });
  assert.equal(plan?.title, "Why");
  assert.equal(customItem({ inbox: [{ slug: "reach-out", title: "r", preview: "p" }] }), null);
  assert.equal(customItem({}), null);
  assert.equal(customItem({ inbox: [{ title: "Why Alex", preview: "p" }] })?.title, "Why Alex");
});

test("merge replaces what's sent, adds to the lists, and keeps one of each line", () => {
  const current = fromInput(
    {
      roleSummary: "old",
      tone: "direct",
      emphasis: ["lead with agents"],
      audience: [{ finding: "Writes about craft", sourceUrl: "https://a.co", confidence: 0.9 }],
    },
    "assistant",
  );
  const next = merge(
    current,
    {
      roleSummary: "new",
      emphasis: ["Lead with agents", "show systems work"],
      audience: [
        { finding: "writes about craft", sourceUrl: "https://a.co", confidence: 0.9 },
        { finding: "Talks about shipping weekly", sourceUrl: "https://b.co", confidence: 0.7 },
      ],
    },
    "admin",
  );
  assert.equal(next.roleSummary, "new");
  assert.equal(next.tone, "direct");
  assert.deepEqual(next.emphasis, ["lead with agents", "show systems work"]);
  assert.equal(next.audience.length, 2);
  assert.equal(next.by, "admin");
  assert.ok(next.audience.every((f) => f.id));
});

test("a research package needs an assessed plan, and every step needs a rationale", () => {
  assert.equal(generatedPlanError(null), null);
  assert.match(generatedPlanError({}) ?? "", /research\.plan is required/);
  assert.match(generatedPlanError({ plan: [{ title: "Citations in AI Assist" }] }) ?? "", /rationale/);
  assert.equal(
    generatedPlanError({
      plan: [{ title: "Citations in AI Assist", rationale: "The posting asks for sources the director can check." }],
    }),
    null,
  );
});

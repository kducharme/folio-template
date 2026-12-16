import type { UIMessage } from "ai";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LEAKED_REPLY_FALLBACK,
  containsLeakedReasoning,
  ensureTextBeforeTools,
  forVisitor,
  replyFallback,
  replyWasOnlyLeak,
  sanitizeAssistantMessage,
  stripLeakedReasoning,
} from "./visible-reply";

/** The monologue a visitor actually saw: the model narrating its instructions. */
const LEAKED_MONOLOGUE = [
  'But they also said "Text comes before blocks: start with your sentence, then call tools."',
  "So I think I should output my text as a paragraph and then call the tools.",
  "Let's see the earlier instruction. They want the tool call syntax and the function schemas.",
  "Never refer to the interface by position.",
  "The system prompt says to start with a sentence.",
  "The instruction says to use the format they expect.",
].join("\n");

const CLEAN = "I've worked on projects like Northstar Assistant, where I led the design of an AI assistant for onboarding.";

describe("stripLeakedReasoning", () => {
  it("fails closed when a reply contains reasoning content", () => {
    const shown = stripLeakedReasoning(LEAKED_MONOLOGUE);
    assert.equal(containsLeakedReasoning(shown), false);
    assert.equal(shown.includes("function schema"), false);
    assert.equal(shown.includes("Text comes before blocks"), false);
    assert.equal(shown.includes("system prompt"), false);
    assert.equal(shown.includes("tool call syntax"), false);
    assert.equal(shown, "");
  });

  it("keeps a clean answer and a clean sentence that sits beside a leak", () => {
    assert.equal(stripLeakedReasoning(CLEAN), CLEAN);
    assert.equal(containsLeakedReasoning(CLEAN), false);
    const mixed = `${CLEAN}\n\n${LEAKED_MONOLOGUE}`;
    assert.equal(stripLeakedReasoning(mixed), CLEAN);
  });

  it("drops think tags and reasoning parts, and never stores the leak", () => {
    const text = forVisitor([
      { type: "reasoning", text: "Text comes before blocks: start with your sentence." },
      { type: "text", text: "<think>the system prompt</think>\n\n" + CLEAN },
      { type: "tool-show_project_card", text: "" },
    ]);
    assert.deepEqual(
      text.map((part) => part.type === "text" ? part.text : part.type),
      [CLEAN, "tool-show_project_card"],
    );

    const onlyLeak = sanitizeAssistantMessage({
      id: "m",
      role: "assistant",
      parts: [{ type: "text", text: LEAKED_MONOLOGUE }],
    });
    assert.equal(replyWasOnlyLeak([{ type: "text", text: LEAKED_MONOLOGUE }]), true);
    assert.equal(onlyLeak.parts.map((part) => (part.type === "text" ? part.text : "")).join(""), LEAKED_REPLY_FALLBACK);
    assert.equal(containsLeakedReasoning(onlyLeak.parts.map((part) => (part.type === "text" ? part.text : "")).join("")), false);
  });

  it("puts a sentence before suggestion chips when the model sent none", () => {
    const chips = [
      {
        type: "tool-suggest_questions",
        toolCallId: "c",
        state: "output-available",
        input: { questions: ["Tell me about your work"] },
      },
    ];
    const saved = sanitizeAssistantMessage(
      { id: "m", role: "assistant", parts: chips as UIMessage["parts"] },
      replyFallback("Hi"),
    );
    assert.equal(saved.parts[0]?.type, "text");
    assert.match(saved.parts[0] && saved.parts[0].type === "text" ? saved.parts[0].text : "", /Hi\./);
    assert.equal(saved.parts[1]?.type, "tool-suggest_questions");

    const already = ensureTextBeforeTools([
      { type: "text", text: "Here's the short version." },
      { type: "tool-suggest_questions" },
    ]);
    assert.equal(already.filter((part) => part.type === "text").length, 1);
    assert.equal(replyFallback("thanks"), "You're welcome. What else would you like to know?");
    assert.match(replyFallback("hey!"), /Hi\./);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextStreamPart, ToolSet } from "ai";

import { ensureReplyText } from "./turn-end";

async function run(parts: TextStreamPart<ToolSet>[], fallback: string) {
  const stream = ensureReplyText(fallback)({ tools: {}, stopStream() {} });
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const out: TextStreamPart<ToolSet>[] = [];
  const reading = (async () => {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      out.push(next.value);
    }
  })();
  for (const part of parts) await writer.write(part);
  await writer.close();
  await reading;
  return out;
}

describe("ensureReplyText", () => {
  it("writes a sentence before chips when the model only called suggest_questions", async () => {
    const out = await run(
      [
        { type: "start-step" },
        { type: "tool-input-start", id: "c", toolName: "suggest_questions" },
        { type: "tool-call", toolCallId: "c", toolName: "suggest_questions", input: { questions: ["Tell me about your work"] } },
        { type: "tool-result", toolCallId: "c", toolName: "suggest_questions", output: {} },
        { type: "finish-step" },
        { type: "finish", finishReason: "tool-calls", totalUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 } },
      ] as TextStreamPart<ToolSet>[],
      "Hi. What would you like to look at?",
    );
    const types = out.map((part) => part.type);
    const textAt = types.indexOf("text-delta");
    const toolAt = types.indexOf("tool-call");
    assert.ok(textAt >= 0 && textAt < toolAt);
    assert.equal(out.find((part) => part.type === "text-delta" && "text" in part && part.text)?.type, "text-delta");
    const sentence = out.find((part) => part.type === "text-delta");
    assert.equal(sentence && sentence.type === "text-delta" ? sentence.text : "", "Hi. What would you like to look at?");
  });

  it("does not add a second sentence when the model already wrote one", async () => {
    const out = await run(
      [
        { type: "text-start", id: "t" },
        { type: "text-delta", id: "t", text: "Good to hear from you." },
        { type: "text-end", id: "t" },
        { type: "tool-call", toolCallId: "c", toolName: "suggest_questions", input: {} },
        { type: "finish-step" },
      ] as TextStreamPart<ToolSet>[],
      "Hi. What would you like to look at?",
    );
    const sentences = out.filter((part) => part.type === "text-delta");
    assert.equal(sentences.length, 1);
    assert.equal(sentences[0]?.type === "text-delta" ? sentences[0].text : "", "Good to hear from you.");
  });
});
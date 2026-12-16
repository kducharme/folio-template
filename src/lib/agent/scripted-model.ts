import "server-only";

import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

import { getProjects } from "@/lib/content";

/* Local development without an API key. Not an agent: it pattern-matches the
   visitor's last message, says one honest line, and calls a real tool, so the
   whole pipeline (stream, tool execution, block validation, rendering,
   persistence) can be exercised for free. Never used in production. */

type Prompt = Parameters<MockLanguageModelV4["doStream"]>[0]["prompt"];

function lastUserText(prompt: Prompt): string {
  for (let i = prompt.length - 1; i >= 0; i--) {
    const m = prompt[i];
    if (m.role === "user") {
      return m.content.map((p) => (p.type === "text" ? p.text : "")).join(" ");
    }
  }
  return "";
}

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 0, text: 0, reasoning: undefined },
};

function words(text: string) {
  return text.split(/(?<= )/).map((delta) => ({ type: "text-delta" as const, id: "t", delta }));
}

export function scriptedModel() {
  return new MockLanguageModelV4({
    provider: "scripted",
    modelId: "local-dev",
    doStream: async ({ prompt }) => {
      const last = prompt.at(-1);
      const afterTool = last?.role === "tool";
      const text = lastUserText(prompt).toLowerCase();
      const projects = getProjects();
      const named = projects.find(
        (p) => text.includes(p.slug.split("-")[0]) || text.includes(p.company.toLowerCase()),
      );
      const section = ["problem", "approach", "decisions", "outcomes", "overview"].find((s) =>
        text.includes(s),
      );

      let say: string;
      let call: { name: string; input: unknown } | null = null;
      if (afterTool) {
        say = "That's from the owner's own notes. Ask me to go deeper on any part of it.";
      } else if (named && (section || /walk me through|deeper|detail/.test(text))) {
        say = `(Local scripted model, no API key set.) Here's the ${section ?? "overview"} for ${named.title}.`;
        call = { name: "show_case_study_section", input: { slug: named.slug, section: section ?? "overview" } };
      } else if (named) {
        say = `(Local scripted model, no API key set.) Here's ${named.title}.`;
        call = { name: "show_project_card", input: { slugs: [named.slug] } };
      } else {
        say = "(Local scripted model, no API key set.) Here's what the designer has written up so far.";
        call = { name: "show_project_card", input: { slugs: projects.map((p) => p.slug) } };
      }

      const chunks = [
        { type: "stream-start" as const, warnings: [] },
        { type: "text-start" as const, id: "t" },
        ...words(say),
        { type: "text-end" as const, id: "t" },
        ...(call
          ? [
              {
                type: "tool-call" as const,
                toolCallId: `call_${Date.now()}`,
                toolName: call.name,
                input: JSON.stringify(call.input),
              },
            ]
          : []),
        {
          type: "finish" as const,
          finishReason: { unified: call ? ("tool-calls" as const) : ("stop" as const), raw: undefined },
          usage,
        },
      ];
      return { stream: simulateReadableStream({ chunks, chunkDelayInMs: 25 }) };
    },
  });
}

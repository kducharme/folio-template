import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { UIMessage } from "ai";

import { chipsFor, hookFor, offerStep, steerClosing, steerMessage } from "./forward";

const steps = [
  {
    title: "Citations in AI Assist",
    goal: "Northstar Assistant shows its work and cites the records behind an answer, the same trust pattern as OnBoard's AI Assist on board books.",
  },
  {
    title: "Tasks with human review",
    goal: "A guided coworker proposes a task and waits for accept, edit, or reject.",
  },
];

function message(text: string, extra: UIMessage["parts"] = []): UIMessage {
  return {
    id: "m",
    role: "assistant",
    parts: [{ type: "text", text }, ...extra],
  };
}

describe("steerClosing", () => {
  it("replaces an open closer with a specific next move", () => {
    const next = steerClosing("I'm Alex. What would you like to dive into first?", steps[0]!);
    assert.match(next, /^I'm Alex\. Want to see how Citations in AI Assist works\?/);
    assert.match(next, /AI Assist on board books/);
    assert.doesNotMatch(next, /what would you like/i);
  });

  it("drops a passive line that sits in front of the email", () => {
    const next = steerClosing(
      "Happy to talk it through. If you have questions, feel free to ask. For logistics, email me at alex@example.com.",
      steps[1]!,
    );
    assert.match(next, /alex@example.com/);
    assert.doesNotMatch(next, /feel free to ask/i);
  });

  it("replaces a menu of options with one next move", () => {
    const next = steerClosing("Would you like the outcomes, or perhaps another project?", steps[1]!);
    assert.match(next, /^Want to see how Tasks with human review works\?/);
    assert.doesNotMatch(next, /would you like/i);
  });

  it("keeps a closer that already offers a next move", () => {
    const text = "You asked about trust. Want to see how Northstar's citations work? It maps to AI Assist on board books.";
    assert.equal(steerClosing(text, steps[0]!), text);
  });
});

describe("offerStep", () => {
  it("stays on the current step until the reply has covered it", () => {
    assert.equal(offerStep(steps, 0, "I'm Alex, and I design products people have to trust.")?.title, "Citations in AI Assist");
  });

  it("moves to the next step once this reply already covered the current one", () => {
    assert.equal(
      offerStep(steps, 0, "The citations are the part that maps to AI Assist.")?.title,
      "Tasks with human review",
    );
  });

  it("does not skip a step just because the product name came up", () => {
    assert.equal(offerStep(steps, 0, "OnBoard's AI Assist answers from board books.")?.title, "Citations in AI Assist");
  });

  it("keeps the welcome on the first step even when the opening names it", () => {
    const steered = steerMessage(
      message("Northstar's citations show the records behind an answer. What would you like to dive into first?"),
      steps,
      0,
    );
    const text = steered.parts.find((part) => part.type === "text");
    const written = text?.type === "text" ? text.text : "";
    assert.match(written, /Citations in AI Assist/);
    assert.doesNotMatch(written, /Tasks with human review/);
    const chip = steered.parts.find((part) => part.type === "tool-suggest_questions");
    const questions = chip && "input" in chip ? (chip.input as { questions: string[] }).questions : [];
    assert.match(questions.join(" "), /Citations in AI Assist/);
    assert.equal(steerMessage(steered, steps, 0), steered);
  });

  it("does not treat the job title in the welcome as the last step", () => {
    const plan = [...steps, { title: "This principal role", goal: "Close on the posting and the email." }];
    const steered = steerMessage(
      message("The Principal Product Designer role at OnBoard sounds interesting. What would you like to dive into first?"),
      plan,
      0,
    );
    const text = steered.parts.find((part) => part.type === "text");
    const written = text?.type === "text" ? text.text : "";
    assert.match(written, /Citations in AI Assist/);
    assert.doesNotMatch(written, /This principal role/);
  });

  it("offers the following step when they just asked about this one", () => {
    assert.equal(
      offerStep(steps, 0, "How does Citations in AI Assist work?")?.title,
      "Tasks with human review",
    );
  });
});

describe("chipsFor", () => {
  it("asks about the step, short enough to show in full", () => {
    const chips = chipsFor(steps[0]!);
    assert.ok(chips.length >= 2 && chips.length <= 3);
    for (const chip of chips) assert.ok(chip.length >= 3 && chip.length <= 60);
    assert.match(chips.join(" "), /Citations in AI Assist/);
    assert.doesNotMatch(chips.join(" "), /Tell me about your work|How do you approach design/);
  });
});

describe("steerMessage", () => {
  it("adds plan chips and a hook when the welcome has neither", () => {
    const steered = steerMessage(message("I'm Alex. What would you like to dive into first?"), steps, 0);
    const text = steered.parts.find((part) => part.type === "text");
    assert.equal(text?.type === "text" ? text.text.includes("What would you like") : true, false);
    assert.match(text?.type === "text" ? text.text : "", /Citations in AI Assist/);
    const labels = steered.parts.filter((part) => part.type === "tool-suggest_questions");
    assert.equal(labels.length, 1);
    assert.match(hookFor(steps[0]!), /Want to see how Citations in AI Assist works\?/);
    assert.equal(steerMessage(steered, steps, 0), steered);
  });

  it("moves the closer and the chips on after they ask about the current step", () => {
    const steered = steerMessage(
      message("I can walk you through the work. Where should we start?"),
      steps,
      0,
      "How does Citations in AI Assist work?",
    );
    const text = steered.parts.find((part) => part.type === "text");
    const written = text?.type === "text" ? text.text : "";
    assert.match(written, /Tasks with human review/);
    assert.doesNotMatch(written, /what would you like|where should we start/i);
    const chip = steered.parts.find((part) => part.type === "tool-suggest_questions");
    const questions = chip && "input" in chip ? (chip.input as { questions: string[] }).questions : [];
    assert.match(questions.join(" "), /Tasks with human review/);
    assert.doesNotMatch(questions.join(" "), /Citations in AI Assist/);
    assert.equal(steerMessage(steered, steps, 0, "How does Citations in AI Assist work?"), steered);
  });

  it("does not add a second chip set when every chip is about the offered step", () => {
    const chips = {
      type: "tool-suggest_questions" as const,
      toolCallId: "c",
      state: "output-available" as const,
      input: { questions: ["How do the citations work?", "Where do the citations show up?"] },
      output: {
        thread: [
          {
            kind: "actions",
            items: [
              { type: "prompt", label: "How do the citations work?", prompt: "How do the citations work?" },
              { type: "prompt", label: "Where do the citations show up?", prompt: "Where do the citations show up?" },
            ],
          },
        ],
      },
    };
    const original = message("The citations are on screen. Want to see how Citations in AI Assist works?", [chips]);
    assert.equal(steerMessage(original, steps, 0), original);
  });

  it("replaces a chip menu that leaves the current step", () => {
    const menu = {
      type: "tool-suggest_questions" as const,
      toolCallId: "c",
      state: "output-available" as const,
      input: {
        questions: ["How do Northstar citations work?", "What is Northstar Assistant?", "Show me Northstar Onboarding"],
      },
      output: {
        thread: [
          {
            kind: "actions",
            items: [
              { type: "prompt", label: "How do Northstar citations work?", prompt: "How do Northstar citations work?" },
              { type: "prompt", label: "What is Northstar Assistant?", prompt: "What is Northstar Assistant?" },
              { type: "prompt", label: "Show me Northstar Onboarding", prompt: "Show me Northstar Onboarding" },
            ],
          },
        ],
      },
    };
    const steered = steerMessage(
      message("Want to see how Northstar's citations work? It maps to AI Assist on board books.", [menu]),
      steps,
      0,
    );
    const chip = steered.parts.find((part) => part.type === "tool-suggest_questions");
    const questions = chip && "input" in chip ? (chip.input as { questions: string[] }).questions : [];
    assert.match(questions.join(" "), /Citations in AI Assist/);
    assert.doesNotMatch(questions.join(" "), /Onboarding|Northstar Assistant/);
    assert.equal(steerMessage(steered, steps, 0), steered);
  });

  it("replaces a generic chip menu and leaves a second pass unchanged", () => {
    const generic = {
      type: "tool-suggest_questions" as const,
      toolCallId: "c",
      state: "output-available" as const,
      input: { questions: ["Tell me about your work", "How do you approach design?"] },
      output: {
        thread: [
          {
            kind: "actions",
            items: [
              { type: "prompt", label: "Tell me about your work", prompt: "Tell me about your work" },
              { type: "prompt", label: "How do you approach design?", prompt: "How do you approach design?" },
            ],
          },
        ],
      },
    };
    const once = steerMessage(message("Good to hear from you.", [generic]), steps, 0);
    assert.equal(once.parts.filter((part) => part.type === "tool-suggest_questions").length, 1);
    const chip = once.parts.find((part) => part.type === "tool-suggest_questions");
    const questions = chip && "input" in chip ? (chip.input as { questions: string[] }).questions : [];
    assert.match(questions.join(" "), /Citations in AI Assist/);
    assert.doesNotMatch(questions.join(" "), /Tell me about your work/);
    assert.equal(steerMessage(once, steps, 0), once);
  });
});

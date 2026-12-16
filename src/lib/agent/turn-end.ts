import { hasToolCall, type StreamTextTransform, type TextStreamPart, type ToolSet } from "ai";

/** suggest_questions closes a turn: the chips are the last thing a visitor
 *  sees. The API backend stops there (stopAtQuestions); Claude Code runs its
 *  own tool loop and often writes a line after the tool anyway, so
 *  endAtQuestions drops anything the model adds once the chips are out,
 *  keeping only the step and finish events the receipt needs. */
export const stopAtQuestions = hasToolCall("suggest_questions");

/** suggest_questions stops the model, so a turn that opens with that tool
 *  never gets a sentence. Hold tool events until text arrives. If the step
 *  ends with only tools, write a short sentence in front of them. */
export function ensureReplyText<TOOLS extends ToolSet>(fallback: string): StreamTextTransform<TOOLS> {
  return () => {
    let sawText = false;
    let injected = false;
    let held: TextStreamPart<TOOLS>[] = [];
    const inject = (controller: TransformStreamDefaultController<TextStreamPart<TOOLS>>) => {
      if (sawText || injected) return;
      injected = true;
      sawText = true;
      controller.enqueue({ type: "text-start", id: "reply-fallback" });
      controller.enqueue({ type: "text-delta", id: "reply-fallback", text: fallback });
      controller.enqueue({ type: "text-end", id: "reply-fallback" });
    };
    const flush = (controller: TransformStreamDefaultController<TextStreamPart<TOOLS>>) => {
      for (const part of held) controller.enqueue(part);
      held = [];
    };
    return new TransformStream<TextStreamPart<TOOLS>, TextStreamPart<TOOLS>>({
      transform(part, controller) {
        if (part.type === "text-delta" && part.text.trim()) sawText = true;
        if (part.type === "text-start" || part.type === "text-delta" || part.type === "text-end") {
          controller.enqueue(part);
          return;
        }
        if (part.type.startsWith("tool-")) {
          if (sawText) controller.enqueue(part);
          else held.push(part);
          return;
        }
        if (part.type === "finish-step") {
          if (!sawText && held.length) inject(controller);
          flush(controller);
          controller.enqueue(part);
          return;
        }
        if (part.type === "finish") {
          if (!sawText) inject(controller);
          flush(controller);
          controller.enqueue(part);
          return;
        }
        controller.enqueue(part);
      },
      flush(controller) {
        if (!sawText && held.length) inject(controller);
        flush(controller);
      },
    });
  };
}
/** Finishing an inbox item ends the turn too: the visitor moves on. */
export const stopAtComplete = hasToolCall("complete_inbox_item");

const KEEP = new Set(["start", "finish", "start-step", "finish-step", "error", "abort"]);
const bare = (name: string) => name.replace(/^mcp__[^_]+__/, "");

export function endAtQuestions<TOOLS extends ToolSet>(): StreamTextTransform<TOOLS> {
  return () => {
    let ended = false;
    return new TransformStream<TextStreamPart<TOOLS>, TextStreamPart<TOOLS>>({
      transform(part, controller) {
        if (ended && !KEEP.has(part.type)) return;
        controller.enqueue(part);
        if (part.type === "tool-result" && (bare(part.toolName) === "suggest_questions" || bare(part.toolName) === "complete_inbox_item")) {
          ended = true;
        }
      },
    });
  };
}

/* A short line after the last block that only points at it or signs off
   ("Those are the three reasons.", "I've put both up for you.") is against
   the rules and the model still writes one now and then. Text that follows a
   tool is held until the next tool (then it goes out, it's a lead-in) or the
   end of its step, where a short pointer is dropped and anything else goes
   out as written. Never past the end of a step: the step loop waits on that
   event, so holding it stalls the whole turn. */
const POINTER =
  /\b(?:above|below|on screen|I've (?:put|laid|pulled|shown|opened|added|lined)|those are|these are|here (?:are|is|'s)|that's (?:it|the)|take a look|have a look|feel free|happy to|let me know)\b/i;
const TOOL_EVENTS = new Set(["tool-input-start", "tool-call", "tool-result", "tool-error"]);

export function dropTrailingPointer<TOOLS extends ToolSet>(): StreamTextTransform<TOOLS> {
  return () => {
    let afterTool = false;
    let held: TextStreamPart<TOOLS>[] = [];
    const flush = (controller: TransformStreamDefaultController<TextStreamPart<TOOLS>>) => {
      for (const p of held) controller.enqueue(p);
      held = [];
    };
    return new TransformStream<TextStreamPart<TOOLS>, TextStreamPart<TOOLS>>({
      transform(part, controller) {
        if (TOOL_EVENTS.has(part.type)) {
          flush(controller);
          afterTool = true;
          controller.enqueue(part);
          return;
        }
        if (part.type === "finish-step" || part.type === "finish") {
          const text = held.map((p) => (p.type === "text-delta" ? p.text : "")).join("").trim();
          if (text && text.length <= 160 && POINTER.test(text)) {
            held = held.filter((p) => !p.type.startsWith("text-"));
          }
          flush(controller);
          controller.enqueue(part);
          return;
        }
        if (afterTool && (held.length || part.type === "text-start")) {
          held.push(part);
          return;
        }
        controller.enqueue(part);
      },
      flush(controller) {
        flush(controller);
      },
    });
  };
}

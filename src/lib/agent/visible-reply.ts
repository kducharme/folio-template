import type { UIMessage } from "ai";

/** Shown when a reply was only leaked reasoning, so the thread is never blank
 *  and never the leak. */
export const LEAKED_REPLY_FALLBACK =
  "I can walk you through the work. Which project should we start with?";

/** Shown when a turn has blocks or chips and no sentence. A greeting gets a
 *  greeting; anything else gets a short offer to start. */
export const NO_TEXT_FALLBACK = "I can walk you through the work. Where should we start?";

export function replyFallback(visitorText: string): string {
  const t = visitorText.trim().toLowerCase().replace(/[!?.…]+$/g, "").trim();
  if (/^(hi|hey|hello|hiya|yo|howdy|good morning|good afternoon|good evening)$/.test(t)) {
    return "Hi. What would you like to look at?";
  }
  if (/^(thanks|thank you|thankyou|thx|ty|cheers|appreciate it)$/.test(t)) {
    return "You're welcome. What else would you like to know?";
  }
  return NO_TEXT_FALLBACK;
}

/** Phrases that only appear when a model narrates its instructions. A normal
 *  answer about the work does not contain them. */
const LEAK_MARKERS: readonly RegExp[] = [
  /text comes before blocks/i,
  /function schemas?/i,
  /system prompt/i,
  /tool[- ]call syntax/i,
  /\bthe instruction says\b/i,
  /\bthey also said\b/i,
  /\bi think i should output\b/i,
  /\bin the format they expect\b/i,
  /let'?s see the earlier/i,
  /never refer to the interface/i,
  /<\/?think>/i,
];

type Part = { type: string; text?: string; toolName?: string };

export function containsLeakedReasoning(text: string): boolean {
  return LEAK_MARKERS.some((re) => re.test(text));
}

/** Drop lines that quote or narrate the instructions. A reply with none of
 *  those phrases is returned unchanged. */
export function stripLeakedReasoning(text: string): string {
  if (!containsLeakedReasoning(text)) return text;
  const withoutThink = text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<\/?think>/gi, "");
  return withoutThink
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .filter((line) => line.trim() && !containsLeakedReasoning(line))
        .join("\n")
        .trim(),
    )
    .filter((paragraph) => paragraph && !containsLeakedReasoning(paragraph))
    .join("\n\n")
    .trim();
}

function isReactTool(part: Part): boolean {
  const name = part.type === "dynamic-tool" ? (part.toolName ?? "") : part.type.replace(/^tool-/, "");
  return name === "react" || name.endsWith("__react");
}

/** Reasoning parts are never visitor-visible. Text that narrates the prompt
 *  is removed. Tool parts stay, so a real project card still renders. */
export function forVisitor<T extends Part>(parts: readonly T[]): T[] {
  const out: T[] = [];
  for (const part of parts) {
    if (part.type === "reasoning" || part.type === "reasoning-file") continue;
    if (part.type !== "text") {
      out.push(part);
      continue;
    }
    const text = stripLeakedReasoning(part.text ?? "");
    if (!text.trim()) continue;
    out.push(text === part.text ? part : { ...part, text });
  }
  return out;
}

export function hasVisitorContent(parts: readonly Part[]): boolean {
  return forVisitor(parts).some((part) => {
    if (part.type === "text") return !!part.text?.trim();
    if (part.type.startsWith("tool-") || part.type === "dynamic-tool") return !isReactTool(part);
    return false;
  });
}

/** True when the model produced something and none of it is safe to show. */
export function replyWasOnlyLeak(parts: readonly Part[]): boolean {
  if (hasVisitorContent(parts)) return false;
  return parts.some(
    (part) =>
      part.type === "reasoning" ||
      part.type === "reasoning-file" ||
      (part.type === "text" && containsLeakedReasoning(part.text ?? "")),
  );
}

/** A turn that is only tools (suggestion chips, a card) gets a sentence in
 *  front. A turn that already has text is left as it is. */
export function ensureTextBeforeTools<T extends Part>(parts: readonly T[], fallback = NO_TEXT_FALLBACK): T[] {
  const hasText = parts.some((part) => part.type === "text" && (part.text ?? "").trim());
  if (hasText) return [...parts];
  const hasTool = parts.some((part) => part.type.startsWith("tool-") || part.type === "dynamic-tool");
  if (!hasTool) return [...parts];
  return [{ type: "text", text: fallback, state: "done" } as unknown as T, ...parts];
}

export function sanitizeAssistantMessage(message: UIMessage, fallback = NO_TEXT_FALLBACK): UIMessage {
  if (message.role !== "assistant") return message;
  if (replyWasOnlyLeak(message.parts)) {
    return { ...message, parts: [{ type: "text", text: LEAKED_REPLY_FALLBACK, state: "done" }] };
  }
  return { ...message, parts: ensureTextBeforeTools(forVisitor(message.parts), fallback) as UIMessage["parts"] };
}

"use client";

import { FileText, Quotes } from "@phosphor-icons/react";
import { isToolUIPart, type UIMessage } from "ai";

import { QuietSources } from "@/components/blocks/sources";
import { Markdown } from "@/components/ds/markdown";
import { ensureTextBeforeTools, forVisitor, LEAKED_REPLY_FALLBACK, NO_TEXT_FALLBACK, replyWasOnlyLeak } from "@/lib/agent/visible-reply";
import { splitAttachment, splitCitation } from "@/lib/attachments";

import { AgentRow } from "./agent-row";
import { WELCOME } from "./chat-provider";
import { Receipt } from "./receipt";
import { ToolPart } from "./tool-part";

export function MessageView({
  message,
  streaming,
  welcome = false,
  reaction = null,
  photo = null,
  replyFallbackText = NO_TEXT_FALLBACK,
}: {
  message: UIMessage;
  streaming: boolean;
  /** A visitor message's emoji reaction from the agent's reply to it. */
  reaction?: string | null;
  /** The agent's opening turn: a first impression, so no source lines or receipt. */
  welcome?: boolean;
  /** Owner photo from content. Unset means no avatar. */
  photo?: string | null;
  /** Sentence used when the model returned only chips or blocks. */
  replyFallbackText?: string;
}) {
  if (message.role === "user") {
    const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    /* The hidden opening turn that asks the agent to welcome the visitor. */
    if (text === WELCOME) return null;
    const { attachment, message: rest } = splitAttachment(text);
    const { citation, message: said } = splitCitation(rest);
    return (
      <div data-turn="user" className="relative ml-auto flex w-fit max-w-[85%] flex-col items-end gap-2">
        {attachment ? (
          <div className="border-border bg-background text-foreground flex max-w-full min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-[13px] leading-5">
            <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">
              <span className="font-semibold">Job description</span> · {attachment.title}
            </span>
          </div>
        ) : null}
        {citation ? (
          <div className="border-border bg-background text-foreground flex max-w-full min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-[13px] leading-5">
            <Quotes className="text-muted-foreground size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">
              <span className="font-semibold">{citation.quote}</span> · {citation.label}
            </span>
          </div>
        ) : null}
        {said.trim() ? (
          <div className="bg-muted text-foreground body-sm rounded-md px-3 py-2 break-words whitespace-pre-wrap">{said}</div>
        ) : null}
        {reaction ? (
          <span
            role="img"
            aria-label={`Reacted ${reaction}`}
            className="bg-background border-border anim-settle-in absolute -top-3 -left-3 flex size-7 items-center justify-center rounded-full border text-[14px] leading-none shadow-sm"
          >
            {reaction}
          </span>
        ) : null}
      </div>
    );
  }

  /* Reasoning parts and narrated instructions are never shown. Nothing to
     show yet: render nothing, so the thinking indicator is the only avatar. */
  const parts = ensureTextBeforeTools(forVisitor(message.parts), replyFallbackText);
  const toolName = (p: { type: string; toolName?: string }) =>
    (p.type === "dynamic-tool" ? (p.toolName ?? "") : p.type.replace(/^tool-/, "")).replace(/^mcp__[^_]+__/, "");
  const visible = parts.some(
    (p) => (p.type === "text" && p.text.trim()) || (isToolUIPart(p) && toolName(p) !== "react"),
  );
  if (!visible) {
    if (!streaming && replyWasOnlyLeak(message.parts)) {
      return (
        <AgentRow photo={photo}>
          <Markdown>{LEAKED_REPLY_FALLBACK}</Markdown>
        </AgentRow>
      );
    }
    return null;
  }

  const body = (
    <div className="flex min-w-0 flex-col gap-3">
      {parts.map((part, i) => {
        if (part.type === "text") {
          if (!part.text.trim()) return null;
          return (
            <Markdown key={i} streaming={streaming && part.state === "streaming"}>
              {part.text}
            </Markdown>
          );
        }
        if (isToolUIPart(part)) {
          const followed = parts.slice(i + 1).some((p) => p.type === "text" || isToolUIPart(p));
          return <ToolPart key={part.toolCallId} part={part} followed={followed} live={streaming} />;
        }
        return null;
      })}
      {!streaming && !welcome ? <Receipt message={message} /> : null}
    </div>
  );
  return <AgentRow photo={photo}>{welcome ? <QuietSources>{body}</QuietSources> : body}</AgentRow>;
}

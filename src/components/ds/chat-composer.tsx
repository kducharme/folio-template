"use client";

import { useEffect, useRef, type KeyboardEvent, type RefObject } from "react";
import { ArrowUp, Eye, FileText, Paperclip, Quotes, Stop, X } from "@phosphor-icons/react";

import { messageAgentLabel, type DesignerBranding } from "@/lib/designer-public";
import { cn } from "@/lib/utils";

import { IconButton } from "./buttons";

/** What the agent can see the visitor looking at, as a tab tucked behind the
 *  composer's top edge rather than a row inside it. */
export function ViewingTab({ label }: { label: string | null }) {
  if (!label) return null;
  return (
    <div className="bg-sidebar text-muted-foreground mx-3 -mb-2 flex min-w-0 items-center gap-1.5 rounded-t-md px-3 pt-1.5 pb-3.5 text-[12px] leading-4 font-medium">
      <Eye className="size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">Viewing {label}</span>
    </div>
  );
}

/* The conversation's input: a field that grows to six lines, Enter to send,
   Shift+Enter for a new line. While the agent is answering, typing still
   works (the message queues) and the button is Stop until there's a draft.
   The paperclip attaches a job description (PDF, Word or text); it shows as
   a chip above the field and goes with the next message. */
export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy = false,
  designer,
  placeholder = "Ask me anything…",
  viewing,
  autoFocus,
  attachment = null,
  attaching = false,
  attachError = null,
  onAttach,
  onRemoveAttachment,
  citation = null,
  onRemoveCitation,
  textareaRef,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  busy?: boolean;
  designer: DesignerBranding;
  placeholder?: string;
  viewing?: string | null;
  autoFocus?: boolean;
  attachment?: { title: string } | null;
  attaching?: boolean;
  attachError?: string | null;
  onAttach?: (file: File) => void;
  onRemoveAttachment?: () => void;
  /** A citation the visitor clicked, sent with their next message. */
  citation?: { quote: string; label: string } | null;
  onRemoveCitation?: () => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}) {
  const ownRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = textareaRef ?? ownRef;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const ready = !!value.trim() || !!attachment || !!citation;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value, ref]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (ready) onSubmit();
    }
  };

  return (
    <div className={cn("flex flex-col", className)}>
      <ViewingTab label={viewing ?? null} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onSubmit();
        }}
        className="border-border focus-within:border-foreground/40 bg-background relative z-10 flex min-h-[92px] w-full flex-col rounded-md border transition-colors"
      >
        {attachment || attaching || attachError || citation ? (
          <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
            {citation ? (
              <span className="border-border bg-muted text-foreground anim-settle-in inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border py-1 pr-1 pl-2 text-[13px] leading-5 font-medium">
                <Quotes className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">
                  {citation.quote}
                  <span className="text-muted-foreground font-normal"> · {citation.label}</span>
                </span>
                <IconButton tone="quiet-on-gray" size="24" onClick={onRemoveCitation} aria-label="Remove the citation">
                  <X className="size-3" aria-hidden />
                </IconButton>
              </span>
            ) : null}
            {attachment ? (
              <span className="border-border bg-muted text-foreground inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border py-1 pr-1 pl-2 text-[13px] leading-5 font-medium">
                <FileText className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">{attachment.title}</span>
                <IconButton
                  tone="quiet-on-gray"
                  size="24"
                  onClick={onRemoveAttachment}
                  aria-label="Remove the job description"
                >
                  <X className="size-3" aria-hidden />
                </IconButton>
              </span>
            ) : attaching ? (
              <span className="kit-small text-muted-foreground">Reading the file…</span>
            ) : null}
            {attachError ? <span className="kit-small text-danger-foreground">{attachError}</span> : null}
          </div>
        ) : null}
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          rows={2}
          autoFocus={autoFocus}
          aria-label={messageAgentLabel(designer)}
          className="text-foreground placeholder:text-placeholder-foreground w-full flex-1 resize-none bg-transparent px-4 pt-4 text-base leading-6 focus-visible:outline-none md:text-sm md:leading-5"
        />
        <div className="flex items-center justify-between gap-3 px-3 pb-3">
          <div className="flex min-w-0 items-center gap-2">
            {onAttach ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onAttach(file);
                    e.target.value = "";
                  }}
                />
                <IconButton
                  onClick={() => fileRef.current?.click()}
                  disabled={attaching}
                  aria-label="Attach a job description"
                  title="Attach a job description (PDF, Word or text)"
                >
                  <Paperclip className="size-4" aria-hidden />
                </IconButton>
              </>
            ) : null}
            <span className="kit-small text-label-foreground truncate">
              {busy && ready ? "Sends when I finish this answer" : null}
            </span>
          </div>
          {busy && onStop && !ready ? (
            <IconButton tone="inverse" onClick={onStop} aria-label="Stop answering">
              <Stop className="size-3.5" aria-hidden />
            </IconButton>
          ) : (
            <IconButton type="submit" tone="primary" disabled={!ready} aria-label={busy ? "Queue message" : "Send message"}>
              <ArrowUp className="size-4" aria-hidden />
            </IconButton>
          )}
        </div>
      </form>
      {/* Inline: this Tailwind build drops `text-center`; worth a look in the polish pass. */}
      <p className="kit-small text-label-foreground mt-2" style={{ textAlign: "center" }}>
        The agent version of {designer.firstName} can make mistakes.
      </p>
    </div>
  );
}

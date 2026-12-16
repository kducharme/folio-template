"use client";

import { useEffect, useState } from "react";
import { Confetti } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { Button } from "@/components/ds/buttons";

export type ContactLink = { label: string; href: string };

/* The category hues plus the primary, so the confetti is the site's own. */
const COLORS = [
  "var(--primitive-tag-plum)",
  "var(--primitive-tag-teal)",
  "var(--primitive-tag-cobalt)",
  "var(--primitive-tag-clay)",
  "var(--primary)",
];

type Piece = { left: number; delay: number; fall: number; drift: number; spin: number; color: string; w: number; h: number };

function pieces(n: number): Piece[] {
  return Array.from({ length: n }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    fall: 2.2 + Math.random() * 1.4,
    drift: (Math.random() - 0.5) * 160,
    spin: 360 + Math.random() * 720,
    color: COLORS[i % COLORS.length],
    w: 6 + Math.round(Math.random() * 4),
    h: 10 + Math.round(Math.random() * 6),
  }));
}

/** Inbox zero: confetti once (none under reduced motion), and a card that
 *  says so and points to the real the designer. Escape or the close button ends it. */
export function InboxZero({
  contact,
  onClose,
  onReachOut,
}: {
  contact: ContactLink[];
  onClose: () => void;
  onReachOut: () => void;
}) {
  const { designer } = useConversation();
  const [confetti] = useState(() => pieces(90));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/20" onClick={onClose} aria-hidden />
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {confetti.map((p, i) => (
          <span
            key={i}
            className="confetti-piece absolute top-0 rounded-[2px]"
            style={
              {
                left: `${p.left}%`,
                width: p.w,
                height: p.h,
                background: p.color,
                "--delay": `${p.delay}s`,
                "--fall": `${p.fall}s`,
                "--drift": `${p.drift}px`,
                "--spin": `${p.spin}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inbox-zero-title"
        className="anim-pop-in bg-card relative flex w-full max-w-sm flex-col items-center gap-4 rounded-xl p-6 text-center shadow-(--panel-shadow)"
      >
        <span className="bg-tag-plum text-tag-plum-ink flex size-12 items-center justify-center rounded-full" aria-hidden>
          <Confetti className="size-6" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 id="inbox-zero-title" className="kit-h2">
            You&apos;ve hit inbox zero.
          </h2>
          <p className="kit-p text-muted-foreground text-pretty">Let&apos;s talk. The real me is one message away.</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          {contact.map((c, i) => (
            <Button key={c.href} href={c.href} target="_blank" rel="noreferrer" variant={i === 0 ? "primary" : "secondary"} size="md">
              {c.label}
            </Button>
          ))}
          <Button variant="ghost" size="md" onClick={onReachOut}>
            {`Back to Reach out to ${designer.firstName}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

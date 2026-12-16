import type { Metadata } from "next";

import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { PageHeader } from "@/components/ds/page-header";
import { THINKING_MARKS } from "@/components/ds/thinking-indicators";

import { LabControls, StageLoop } from "./lab-controls";

export const metadata: Metadata = { title: "Lab: Thinking indicators" };

const LABEL = "kit-small text-muted-foreground";
/* The chat column's ground, so the line sits on what it sits on in chat. */
const CHAT = "bg-background flex h-14 items-center rounded-md border px-4";

export default function ThinkingLabPage() {
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Lab"
          title="Thinking indicators"
          description="Candidates for the drawing beside the chat's thinking line. Each one is shown as it would sit in chat, with the real stage text, and at 4x. All outline strokes in the text colour, so they follow light and dark; each has a still fallback for reduced motion."
        />
        <LabControls>
          <section className="flex flex-col gap-2">
            <p className={LABEL}>Live now: the track</p>
            <div className={CHAT}>
              <StageLoop />
            </div>
          </section>
          <ul className="flex flex-col gap-4">
            {THINKING_MARKS.map(({ id, name, idea, Mark }) => (
              <li key={id} className="bg-card flex flex-col gap-5 rounded-md border p-d-5">
                <div className="flex flex-col gap-1">
                  <h2 className={KIT_TITLE}>{name}</h2>
                  <p className="kit-p text-muted-foreground">{idea}</p>
                </div>
                <div className="flex flex-wrap items-end gap-6">
                  <figure className="flex min-w-60 flex-1 flex-col gap-2">
                    <figcaption className={LABEL}>In chat</figcaption>
                    <div className={CHAT}>
                      <StageLoop mark={<Mark />} />
                    </div>
                  </figure>
                  <figure className="flex flex-col gap-2">
                    <figcaption className={LABEL}>4x</figcaption>
                    <div className="text-muted-foreground">
                      <Mark className="h-20" />
                    </div>
                  </figure>
                </div>
              </li>
            ))}
          </ul>
        </LabControls>
      </div>
    </main>
  );
}

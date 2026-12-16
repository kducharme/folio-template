import { LockSimple } from "@phosphor-icons/react/ssr";

import { getAbout } from "@/lib/content";
import { designerBranding, whyInboxTitle, reachOutInboxTitle } from "@/lib/designer";

import { RequestForm } from "./request-form";

/* The Request Access page: what the bare domain shows anyone without a
   session, and what any personal link that doesn't open (unknown, revoked,
   expired) shows too, identically, so a link never says whether it exists.
   Side by side like sign-in: the request on the left, and on the right a
   blurred glimpse of the inbox a visitor gets once they're in. Phones get
   the form alone. Nothing here links to sign-in: someone with a link opens
   their link. */

/** The glimpse: an inbox like the real one, made up and out of focus. */
function glimpseItems() {
  const { firstName } = designerBranding();
  return [
    { title: "Introduction", preview: "The short version of me: where I come from, what I'm building now, and how I work.", state: "done" as const },
    { title: whyInboxTitle("your team"), preview: "How my work lines up with what your team needs.", state: "unread" as const },
    { title: reachOutInboxTitle(), preview: "Saved the best for last: the real me, one message away.", state: "unread" as const },
  ];
}

function InboxGlimpse() {
  const GLIMPSE = glimpseItems();
  return (
    <div aria-hidden className="pointer-events-none relative w-full max-w-[400px] select-none">
      <div className="bg-card flex flex-col rounded-xl shadow-(--panel-shadow) blur-[3px]">
        <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="kit-h3">Inbox</span>
            <span className="kit-small text-muted-foreground tabular-nums">1 of 4 done</span>
          </div>
          <div className="bg-muted h-1 overflow-hidden rounded-full">
            <div className="bg-primary h-full w-1/4 rounded-full" />
          </div>
        </div>
        <ul className="flex flex-col gap-1 px-3 pb-4">
          {GLIMPSE.map((item, i) => (
            <li key={item.title} className={i === 1 ? "bg-ui-hover flex gap-3 rounded-md px-3 py-3" : "flex gap-3 rounded-md px-3 py-3"}>
              <span className="flex h-5 w-4 shrink-0 items-center justify-center">
                {item.state === "done" ? (
                  <span className="border-muted-foreground/50 size-2 rounded-full border-[1.5px]" />
                ) : (
                  <span className="bg-primary size-2 rounded-full" />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className={item.state === "done" ? "text-muted-foreground text-[14px] leading-5 font-medium" : "text-[14px] leading-5 font-semibold"}>
                  {item.title}
                </span>
                <span className="text-muted-foreground text-[13px] leading-[18px]">{item.preview}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <span className="bg-card text-foreground absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border px-4 py-2 text-[13px] leading-5 font-medium whitespace-nowrap shadow-(--panel-shadow)">
        <LockSimple className="size-4" aria-hidden />
        Written for each visitor
      </span>
    </div>
  );
}

export function RequestAccessScreen() {
  const about = getAbout();
  return (
    /* Exactly one screen tall on desktop, like sign-in: only the form column
       scrolls, and only when the window is too short for it. */
    <main className="bg-background grid min-h-dvh md:h-dvh md:grid-cols-2 md:overflow-hidden">
      <div className="flex items-center justify-center px-4 py-12 sm:px-8 md:min-h-0 md:overflow-y-auto md:px-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex flex-col gap-2">
            <h1 className="kit-h1">{about.name}</h1>
            <p className="kit-p text-muted-foreground text-pretty">
              {about.title}. My portfolio is an app with an agent version of me inside, and it opens by invitation.
              Tell me who you are and I&apos;ll send you a link.
            </p>
          </div>
          <RequestForm />
        </div>
      </div>
      <aside aria-label="A glimpse of the portfolio" className="hidden min-h-0 p-3 pl-0 md:flex">
        <div className="bg-sidebar flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md px-12 py-12">
          <InboxGlimpse />
        </div>
      </aside>
    </main>
  );
}

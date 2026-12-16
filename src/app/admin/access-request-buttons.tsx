"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";

import { approveRequest, denyRequest, type Approval } from "./access-request-actions";

/** Approve or deny a pending request. Approving shows their link and
 *  password once: it's the only time the password exists in plain text, so
 *  copy it into the message your assistant sends. */
export function AccessRequestButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Approval | { error: string } | null>(null);
  const router = useRouter();

  if (result && "password" in result) {
    return (
      <div className="bg-accent-tint border-accent-tint-border flex flex-col gap-2 rounded-md border px-3 py-2">
        <span className="kit-small text-muted-foreground">Approved. Send {result.name} their link and password (shown once).</span>
        <span className="flex flex-wrap items-center gap-2">
          <code className="text-[13px] leading-5 break-all">{result.url}</code>
          <Button variant="ghost" size="xs" onClick={() => navigator.clipboard.writeText(result.url)}>
            <Copy aria-hidden /> Copy link
          </Button>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <code className="text-[13px] leading-5">{result.password}</code>
          <Button variant="ghost" size="xs" onClick={() => navigator.clipboard.writeText(result.password)}>
            <Copy aria-hidden /> Copy password
          </Button>
          <Button variant="secondary" size="xs" className="ml-auto" onClick={() => router.refresh()}>
            Done
          </Button>
        </span>
      </div>
    );
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <span className="flex justify-end gap-1">
        <Button variant="secondary" size="xs" disabled={pending} onClick={() => start(async () => setResult(await approveRequest(id)))}>
          {pending ? "Working…" : "Approve"}
        </Button>
        <Button variant="quiet" size="xs" disabled={pending} onClick={() =>
            start(async () => {
              const r = await denyRequest(id);
              setResult(r.error ? { error: r.error } : null);
            })
          }>
          Deny
        </Button>
      </span>
      {result && "error" in result ? <span className="kit-small text-danger-foreground">{result.error}</span> : null}
    </span>
  );
}

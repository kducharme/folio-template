"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ds/buttons";

import { InviteShare } from "./invite-share";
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
      <div className="bg-accent-tint border-accent-tint-border flex min-w-0 flex-col gap-3 rounded-md border px-3 py-2">
        <InviteShare
          url={result.url}
          password={result.password}
          intro={`Approved. Send ${result.name} the one-click link (shown once).`}
        />
        <Button variant="secondary" size="xs" className="w-fit" onClick={() => router.refresh()}>
          Done
        </Button>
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

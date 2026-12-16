"use client";

import { Copy } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";
import { magicInviteUrl } from "@/lib/magic-link";

/** What the owner sends. The one-click link is the thing to copy.
 *  The page and the password are there for someone who wants the extra step. */
export function InviteShare({
  url,
  password,
  intro,
}: {
  url: string;
  password: string;
  intro: string;
}) {
  const magic = magicInviteUrl(url, password);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="kit-p">{intro}</p>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="kit-small text-muted-foreground">One-click link</p>
        <p className="text-foreground text-[13px] leading-5 break-all">{magic}</p>
        <Button variant="secondary" size="xs" className="w-fit" onClick={() => navigator.clipboard.writeText(magic)}>
          <Copy aria-hidden /> Copy link
        </Button>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="kit-small text-muted-foreground">
          Or send the page and the password separately. The page alone still asks them to type it.
        </p>
        <p className="text-[13px] leading-5 break-all">
          <a href={url} className="text-foreground underline-offset-2 hover:underline">
            {url}
          </a>
        </p>
        <p className="flex flex-wrap items-center gap-2 text-[13px] leading-5">
          <code>{password}</code>
          <Button variant="ghost" size="xs" onClick={() => navigator.clipboard.writeText(password)}>
            <Copy aria-hidden /> Copy password
          </Button>
        </p>
      </div>
    </div>
  );
}

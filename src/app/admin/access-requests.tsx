import { inArray } from "drizzle-orm";

import { TextLink } from "@/components/ds/buttons";
import { Pill } from "@/components/ds/pill";
import { listAccessRequests } from "@/lib/access-requests";
import { getDb, schema } from "@/lib/db";
import { inviteStatus } from "@/lib/invites";

import { AccessRequestButtons } from "./access-request-buttons";

/* People who asked for access from the Request Access page: the pending
   ones to approve or deny (the same logic as the machine API), and the
   history below. Approving creates their invite and shows the link and
   password once; the app never emails them. */

const when = (d: Date | null) =>
  d ? d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

export async function AccessRequests({ origin }: { origin: string }) {
  const rows = await listAccessRequests();
  const pending = rows.filter((r) => r.status === "pending");
  const decided = rows.filter((r) => r.status !== "pending");
  const inviteIds = decided.map((r) => r.inviteId).filter((id): id is string => !!id);
  const db = await getDb();
  const invites = inviteIds.length ? await db.select().from(schema.invites).where(inArray(schema.invites.id, inviteIds)) : [];
  const byId = new Map(invites.map((i) => [i.id, i]));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="kit-h2">Access requests</h2>
        {pending.length ? (
          <Pill variant="status-dot" tone="info" size="sm">
            {pending.length} pending
          </Pill>
        ) : null}
      </div>
      <div className="bg-card flex flex-col gap-6 rounded-md border p-4">
        {pending.length ? (
          <ul className="divide-border/60 flex flex-col divide-y">
            {pending.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] leading-5">
                  <span>
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-muted-foreground"> · {[r.role, r.company].filter(Boolean).join(" at ")}</span>
                  </span>
                  <span className="text-muted-foreground">
                    {r.email}
                    {r.linkedin ? (
                      <>
                        {" · "}
                        <TextLink href={r.linkedin} target="_blank" rel="noreferrer" className="text-[13px]">
                          LinkedIn
                        </TextLink>
                      </>
                    ) : null}
                    {" · "}
                    {when(r.createdAt)}
                  </span>
                  {r.message ? <p className="text-foreground text-pretty whitespace-pre-line">{r.message}</p> : null}
                </div>
                <AccessRequestButtons id={r.id} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit-p text-muted-foreground">Nothing waiting. New requests from the Request Access page show up here.</p>
        )}

        {decided.length ? (
          <div className="flex flex-col gap-2 border-t pt-4">
            <h3 className="kit-small text-muted-foreground font-medium">History</h3>
            <table className="w-full border-collapse">
              <tbody className="divide-border/60 divide-y">
                {decided.map((r) => {
                  const invite = r.inviteId ? byId.get(r.inviteId) : undefined;
                  return (
                    <tr key={r.id}>
                      <td className="py-2 pr-2 align-top text-[13px] leading-5">
                        <span className="font-semibold">{r.name}</span>
                        <span className="text-muted-foreground block">{[r.company, r.email].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className="px-2 py-2 align-top text-[13px] leading-5">
                        <Pill variant="status-dot" tone={r.status === "approved" ? "success" : "neutral"} size="sm">
                          {r.status === "approved" ? "Approved" : "Denied"}
                        </Pill>
                      </td>
                      <td className="text-muted-foreground px-2 py-2 align-top text-[13px] leading-5 whitespace-nowrap">{when(r.decidedAt)}</td>
                      <td className="py-2 pl-2 text-right align-top text-[13px] leading-5">
                        {invite?.slug ? (
                          inviteStatus(invite) === "active" ? (
                            <TextLink href={`${origin}/i/${invite.slug}`} target="_blank" className="text-[13px]">
                              Their link
                            </TextLink>
                          ) : (
                            <span className="text-muted-foreground">Invite {inviteStatus(invite)}</span>
                          )
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </section>
  );
}

import { z } from "zod";

import { writeTeaser } from "@/lib/agent/invite-teaser";
import { getInvite, personalUrl, setInviteTeaser } from "@/lib/invites";
import { authorize, json } from "@/lib/machine-api";
import { researchFor } from "@/lib/research/store";

/* Rewrites the teaser a personal link plays, e.g. after updating the note.
   Bearer REPORT_API_TOKEN (lib/machine-api). */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/teaser">) {
  const denied = await authorize(request, "POST /api/agent/invites/:id/teaser");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const invite = await getInvite(id);
  if (!invite) return json({ error: "Not found" }, 404);
  const teaser = await writeTeaser(invite, await researchFor(invite)).catch(() => null);
  if (!teaser) return json({ error: "Couldn't write a teaser that holds to the content; try again" }, 502);
  await setInviteTeaser(id, teaser);
  return json({ inviteId: id, link: personalUrl(invite.slug), teaser });
}

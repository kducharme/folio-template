import { z } from "zod";

import { getSession, getVisitor } from "@/lib/auth/session";
import { loadMessages } from "@/lib/chat-store";
import { completeItem, dismissItem, getItem, openItem, threadForItem } from "@/lib/inbox";

/* One of the signed-in visitor's inbox items. GET: the item and its
   conversation so far. POST: the only moves a visitor can make on their own
   items (open, done, dismiss); everything else is the agent's or the designer's,
   and lib/inbox refuses anything that isn't an allowed move. */

const NO_STORE = { "cache-control": "private, no-store" };

async function owner(ctx: RouteContext<"/api/inbox/items/[id]">) {
  const [visitor, session] = await Promise.all([getVisitor(), getSession()]);
  if (!visitor || !session) return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return { error: Response.json({ error: "Not found" }, { status: 404 }) };
  return { visitor, id };
}

export async function GET(_request: Request, ctx: RouteContext<"/api/inbox/items/[id]">) {
  const o = await owner(ctx);
  if (o.error) return o.error;
  const item = await getItem(o.visitor.id, o.id);
  if (!item) return Response.json({ error: "Not found" }, { status: 404 });
  const thread = await threadForItem(o.visitor.id, item.id);
  return Response.json({ item, messages: await loadMessages(thread.id) }, { headers: NO_STORE });
}

const body = z.object({ action: z.enum(["open", "done", "dismiss"]) });

export async function POST(request: Request, ctx: RouteContext<"/api/inbox/items/[id]">) {
  const o = await owner(ctx);
  if (o.error) return o.error;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const move =
    parsed.data.action === "open"
      ? await openItem(o.visitor.id, o.id)
      : parsed.data.action === "done"
        ? await completeItem(o.visitor.id, o.id, "visitor")
        : await dismissItem(o.visitor.id, o.id);
  if (!move) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(move, { headers: NO_STORE });
}

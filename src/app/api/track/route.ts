import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getSession } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { projectSlugOf } from "@/lib/paths";
import { touch } from "@/lib/visitors";

/* One small endpoint for everything the client reports: a page opened, a page
   left (with how long it was visible), and named events. Bodies may arrive as
   text/plain from navigator.sendBeacon, so the JSON is parsed by hand. */

const EVENT_TYPES = [
  "block_opened",
  "block_closed",
  "restyle_requested",
  "link_clicked",
  "prompt_suggested_clicked",
  "chip_clicked",
  "chat_sent",
  "panel_toggled",
] as const;

const body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("view"), path: z.string().max(512) }),
  z.object({
    kind: z.literal("view_end"),
    id: z.uuid(),
    durationMs: z.number().int().min(0).max(1000 * 60 * 60 * 12),
  }),
  z.object({
    kind: z.literal("event"),
    type: z.enum(EVENT_TYPES),
    path: z.string().max(512).optional(),
    data: z.record(z.string(), z.unknown()).optional(),
  }),
]);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  let parsed;
  try {
    parsed = body.safeParse(JSON.parse(await request.text()));
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });

  const db = await getDb();
  const input = parsed.data;
  const ids = { visitorId: session.vid, sessionId: session.sid };

  if (input.kind === "view") {
    const [row] = await db
      .insert(schema.pageViews)
      .values({ ...ids, path: input.path, project: projectSlugOf(input.path) })
      .returning({ id: schema.pageViews.id });
    await touch(session.vid, session.sid);
    return Response.json({ id: row.id });
  }

  if (input.kind === "view_end") {
    await db
      .update(schema.pageViews)
      .set({ durationMs: input.durationMs })
      .where(and(eq(schema.pageViews.id, input.id), eq(schema.pageViews.visitorId, session.vid)));
    await touch(session.vid, session.sid);
    return new Response(null, { status: 204 });
  }

  await db.insert(schema.events).values({ ...ids, type: input.type, path: input.path, data: input.data });
  await touch(session.vid, session.sid);
  return new Response(null, { status: 204 });
}

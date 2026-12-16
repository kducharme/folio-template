import { getSession, getVisitor } from "@/lib/auth/session";
import { ensureInbox } from "@/lib/inbox";

/* The signed-in visitor's inbox (lib/inbox), written the first time. */

export async function GET() {
  const [visitor, session] = await Promise.all([getVisitor(), getSession()]);
  if (!visitor || !session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await ensureInbox(visitor), { headers: { "cache-control": "private, no-store" } });
}

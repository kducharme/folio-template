import { getSession } from "@/lib/auth/session";
import { sourceIndex } from "@/lib/sources";

/** Resolves a source id to its passage, for a visitor opening a citation. */
export async function GET(request: Request) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const source = sourceIndex().get(id);
  if (!source) return Response.json({ error: "Unknown source" }, { status: 404 });
  return Response.json(source);
}

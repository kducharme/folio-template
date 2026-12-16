import { getSession, getVisitor } from "@/lib/auth/session";
import { caseStudyData } from "@/lib/case-study-data";
import { getProject } from "@/lib/content";

/* A project's case study as data for the canvas on Home (a project link
   clicked in the conversation, or the agent's open_case_study): the same view
   its page shows, with this visitor's composed views. Signed-in only. */

export async function GET(_request: Request, ctx: RouteContext<"/api/case-study/[slug]">) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const { slug } = await ctx.params;
  const project = getProject(slug);
  if (!project) return Response.json({ error: "Not found" }, { status: 404 });
  const visitor = await getVisitor();
  return Response.json(await caseStudyData(project, visitor?.id ?? null), { headers: { "cache-control": "private, no-store" } });
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { getSession } from "@/lib/auth/session";
import { getProject } from "@/lib/content";

/* A case study's pictures, for signed-in visitors only (unlike /public, which
   anyone with the URL can open). Only files a project lists in its
   `visuals` are served. */

const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml" };

export async function GET(_request: Request, ctx: RouteContext<"/api/media/[slug]/[file]">) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const { slug, file } = await ctx.params;
  const listed = getProject(slug)?.visuals.find((v) => v.file === file);
  if (!listed) return new Response("Not found", { status: 404 });
  const body = await readFile(join(process.cwd(), "content", "media", slug, listed.file)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": TYPES[listed.file.split(".").pop() ?? ""] ?? "application/octet-stream",
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
      /* Our own diagrams, but an SVG opened directly is a document: no
         scripts, no outside requests. */
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
    },
  });
}

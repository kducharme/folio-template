import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getVisitor } from "@/lib/auth/session";
import { createView, deleteView } from "@/lib/case-views";
import { getProject } from "@/lib/content";
import { requestIpHash } from "@/lib/request-ip";

export const maxDuration = 90;

const body = z.object({ project: z.string().max(80), prompt: z.string().trim().min(3).max(400) });

export async function POST(request: NextRequest) {
  const visitor = await getVisitor();
  if (!visitor || visitor.blockedAt) return new NextResponse("Unauthorized", { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !getProject(parsed.data.project)) return new NextResponse("Bad request", { status: 400 });
  try {
    const result = await createView(visitor.id, parsed.data.project, parsed.data.prompt, await requestIpHash());
    if ("error" in result) return NextResponse.json(result, { status: 429 });
    return NextResponse.json(result);
  } catch (err) {
    console.warn("[views] composing failed", err);
    return NextResponse.json({ error: "I couldn't compose that view just now. Try again in a moment." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const visitor = await getVisitor();
  const id = request.nextUrl.searchParams.get("id");
  if (!visitor || !id) return new NextResponse("Bad request", { status: 400 });
  await deleteView(visitor.id, id);
  return new NextResponse(null, { status: 204 });
}

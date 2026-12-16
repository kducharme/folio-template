import { NextResponse, type NextRequest } from "next/server";

import { bearerMatches } from "@/lib/auth/bearer";
import { isAdmin } from "@/lib/auth/session";
import { evalCase, evalModelLabel, runEvalCase } from "@/lib/agent/evals";

/* Runs one eval case (scripts/eval.mts drives the suite). EVAL_SECRET as a
   bearer token, or the admin cookie. The proxy lets /api/evals through
   without a visitor session, so this check is the gate. */
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const bearer = bearerMatches(request.headers.get("authorization"), process.env.EVAL_SECRET);
  if (!bearer && !(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const parsed = evalCase.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  const judge = request.nextUrl.searchParams.get("judge") !== "0";
  const b = request.nextUrl.searchParams.get("backend");
  const force = b === "api" || b === "claude-code" ? b : undefined;
  try {
    return NextResponse.json({ model: evalModelLabel(force), result: await runEvalCase(parsed.data, { judge, backend: force }) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

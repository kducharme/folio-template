import { NextResponse, type NextRequest } from "next/server";

import { proposeLearnings } from "@/lib/agent/learnings";
import { bearerMatches } from "@/lib/auth/bearer";

/* Vercel Cron calls this daily (vercel.json) with CRON_SECRET as a bearer
   token; /admin's "Run now" calls proposeLearnings directly. The proxy lets
   /api/cron through without a visitor session, so the secret is the gate. */
export const maxDuration = 120;

export async function GET(request: NextRequest) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  return NextResponse.json(await proposeLearnings());
}

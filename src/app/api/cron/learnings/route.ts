import { NextResponse, type NextRequest } from "next/server";

import { proposeLearnings } from "@/lib/agent/learnings";

/* Vercel Cron calls this daily (vercel.json) with CRON_SECRET as a bearer
   token; /admin's "Run now" calls proposeLearnings directly. The proxy lets
   /api/cron through without a visitor session, so the secret is the gate. */
export const maxDuration = 120;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  return NextResponse.json(await proposeLearnings());
}

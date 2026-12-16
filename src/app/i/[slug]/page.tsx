import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";

import type { Teaser } from "@/lib/agent/invite-teaser";
import { getVisitor } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { getAbout } from "@/lib/content";
import { openInviteLink } from "@/lib/invites";
import { isOpenDemo } from "@/lib/open-demo";

import { LoginScreen } from "../../login/login-screen";
import { RequestAccessScreen } from "../../request-access/request-access-screen";

/* A personal link (/i/<20 random characters>): the sign-in page addressed to
   one person, their name and details filled in and a teaser written for
   them beside the form. They still type the password the designer sent, so a link
   that travels further than its person isn't enough on its own; once
   they're signed in, the link takes them straight in. A link that
   doesn't open (unknown, revoked or expired) shows the Request Access page,
   exactly as the bare domain does, so it never says whether it exists. */

export const dynamic = "force-dynamic";
/* The same title either way, for the same reason. */
export function generateMetadata(): Metadata {
  return { title: { absolute: getAbout().name }, robots: { index: false } };
}

export default async function PersonalLinkPage({ params, searchParams }: PageProps<"/i/[slug]">) {
  const { slug } = await params;
  const invite = /^[a-z0-9-]{4,64}$/.test(slug) ? await openInviteLink(slug) : null;
  if (!invite) return <RequestAccessScreen />;

  /* The open, on the visitor the invite was created with (older invites
     have none until they sign in). */
  const db = await getDb();
  const [visitor] = await db
    .select({ id: schema.visitors.id })
    .from(schema.visitors)
    .where(eq(schema.visitors.inviteId, invite.id))
    .limit(1);
  if (visitor) {
    await db.insert(schema.events).values({ visitorId: visitor.id, type: "link_opened", path: "/i", data: { inviteId: invite.id } });
  }
  /* Already signed in on this invite (the session cookie lasts 30 days):
     straight to their inbox. Signed in as anyone else, the form shows, so
     the link can still switch who's signed in. */
  const signedIn = await getVisitor();
  if (signedIn?.inviteId === invite.id) redirect("/");

  const { ref, utm_source } = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const companyLogoUrl = (invite.research as { companyLogoUrl?: string } | null)?.companyLogoUrl;
  const teaser = (invite.teaser as Teaser | null) ?? null;
  return (
    <LoginScreen
      heading={invite.company ? `Welcome to my portfolio, ${invite.company}!` : "Welcome to my portfolio!"}
      intro={
        teaser?.welcome ||
        "I built my portfolio as an app, with a working agent version of me inside it, and set it up for you. Enter the password from my message to come in."
      }
      source={str(ref) ?? str(utm_source)}
      slug={slug}
      defaults={{ name: invite.name, email: invite.email ?? undefined, company: invite.company ?? undefined }}
      teaser={teaser}
      companyLogoUrl={companyLogoUrl}
      openDemo={isOpenDemo()}
    />
  );
}

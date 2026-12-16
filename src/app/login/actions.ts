"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { findActiveCode, markCodeUsed } from "@/lib/access-codes";
import { developmentDefault } from "@/lib/auth/dev-defaults";
import { verifyPassword } from "@/lib/auth/password";
import { getDb, schema } from "@/lib/db";
import { demoInviteFor } from "@/lib/demo";
import { designerBranding } from "@/lib/designer";
import { findActiveInvite, SITE_URL } from "@/lib/invites";
import { loginBlocked, recordAttempt } from "@/lib/login-attempts";
import { seedPreparedWelcome } from "@/lib/agent/prepared-welcome";
import { requestIpHash, requestOrigin } from "@/lib/request-ip";
import { cookieOptions, SESSION_COOKIE, SESSION_MAX_AGE, signSession } from "@/lib/auth/token";
import { findOrCreateVisitor, startSession } from "@/lib/visitors";

export type LoginField = "name" | "password" | "email" | "company";
export type LoginState = {
  /** A problem that belongs to one field, shown under that field. */
  fieldErrors?: Partial<Record<LoginField, string>>;
  /** A problem with sign-in itself, shown above the button. */
  error?: string;
  values?: Record<string, string>;
};

const form = z.object({
  name: z.string().trim().min(1, "Tell me your name so I know who's visiting.").max(80),
  password: z.string().min(1, "Enter the access password."),
  email: z.union([z.literal(""), z.email("That email doesn't look right.")]).optional(),
  company: z.string().trim().max(120).optional(),
  next: z.string().optional(),
  ref: z.string().max(512).optional(),
  /** A question asked in the sign-in preview; the chat opens by answering it. */
  ask: z.string().trim().max(500).optional(),
  /** The personal link the form is on (/i/<slug>), if any. */
  slug: z.string().max(80).optional(),
});

/** Where the visitor came from before the login page, as host and path
 *  (no query string, which can carry tokens). Same-site referrers are noise. */
function cleanReferrer(ref: string | undefined) {
  if (!ref) return null;
  try {
    const u = new URL(ref);
    const siteHost = (() => {
      try {
        return new URL(SITE_URL).hostname;
      } catch {
        return "localhost";
      }
    })();
    if (!/^https?:$/.test(u.protocol) || u.hostname === siteHost || u.hostname === "localhost") return null;
    return `${u.hostname}${u.pathname === "/" ? "" : u.pathname}`.slice(0, 200);
  } catch {
    return /^[a-z0-9_-]{1,40}$/i.test(ref) ? ref : null;
  }
}

/** Only same-site paths, so the login page can't be used as an open redirect. */
function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")
    ? next
    : "/";
}

export async function login(_prev: LoginState, data: FormData): Promise<LoginState> {
  const raw = Object.fromEntries(
    ["name", "password", "email", "company", "next", "ref", "ask", "slug"].map((k) => [k, String(data.get(k) ?? "")]),
  );
  const values = { name: raw.name, email: raw.email, company: raw.company };
  const parsed = form.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: LoginState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as LoginField;
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors, values };
  }

  /* Too many wrong passwords from this network, on this link or overall:
     stop before checking another (lib/login-attempts). */
  const ipHash = await requestIpHash();
  const slug = parsed.data.slug || null;
  if (await loginBlocked(ipHash, slug)) {
    return { error: "Too many attempts. Try again in a few minutes.", values };
  }

  /* The shared password, a personal invite, or one of the designer's trackable
     access codes. */
  const stored = developmentDefault(process.env.PORTFOLIO_PASSWORD, "portfolio");
  const shared = verifyPassword(parsed.data.password, stored);
  /* The demo account (lib/demo) signs in only with DEMO_INVITE_PASSWORD. */
  const demo = shared ? null : await demoInviteFor(parsed.data.password);
  /* On a personal link, an invite's password only opens that link's invite. */
  const found = shared || demo ? null : await findActiveInvite(parsed.data.password);
  const personal = found && (!slug || found.slug === slug) ? found : null;
  const invite = demo ?? personal;
  const code = shared || invite || found ? null : await findActiveCode(parsed.data.password);
  if (!shared && !invite && !code) {
    await recordAttempt(ipHash, slug, false);
    await new Promise((r) => setTimeout(r, 400));
    return {
      fieldErrors: { password: "That password isn't right. Check the message it came with." },
      values,
    };
  }
  await recordAttempt(ipHash, slug, true);

  const visitor = await findOrCreateVisitor({ ...parsed.data, accessCodeId: code?.id ?? null, invite });
  if (visitor.blockedAt) {
    return {
      error: `This portfolio isn't available right now. Reach out to ${designerBranding().firstName} directly.`,
      values,
    };
  }
  const session = await startSession({
    visitorId: visitor.id,
    ...(await requestOrigin()),
    ipHash,
    referrer: cleanReferrer(parsed.data.ref),
    accessCodeId: code?.id ?? null,
    inviteId: invite?.id ?? null,
  });
  if (code) await markCodeUsed(code.id);
  const db = await getDb();
  await db.insert(schema.events).values({
    visitorId: visitor.id,
    sessionId: session.id,
    type: "login_success",
    path: slug ? "/i" : "/login",
    data: { via: demo ? "demo" : invite ? "invite" : code ? "code" : "shared", ...(slug ? { slug } : {}) },
  });
  /* Someone the designer invited about a role: their welcome was written ahead from
     the research, so it's there the moment they land. */
  await seedPreparedWelcome(visitor, invite).catch((err) => console.warn("[login] couldn't seed the welcome", err));
  const token = await signSession({ sid: session.id, vid: visitor.id, name: visitor.name });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(SESSION_MAX_AGE));

  const next = safeNext(parsed.data.next);
  const ask = parsed.data.ask;
  redirect(ask && next === "/" ? `/?q=${encodeURIComponent(ask)}` : next);
}

import { jwtVerify, SignJWT } from "jose";

/* Signed cookies for the visitor session and the admin session. Edge-safe
   (jose only) so the proxy can verify without touching the database. */

export const SESSION_COOKIE = "pf_session";
export const ADMIN_COOKIE = "pf_admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
export const ADMIN_MAX_AGE = 60 * 60 * 12;

export type SessionClaims = { sid: string; vid: string; name: string };

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (value) return new TextEncoder().encode(value);
  /* A known key only while running `next dev`. Production, tests, and an
     unset NODE_ENV refuse to sign or accept cookies. */
  if (process.env.NODE_ENV === "development") {
    return new TextEncoder().encode("local-dev-only-secret-change-me-0000000000");
  }
  throw new Error("SESSION_SECRET is not set");
}

export async function signSession(claims: SessionClaims) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .setSubject("visitor")
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { subject: "visitor" });
    if (typeof payload.sid !== "string" || typeof payload.vid !== "string") return null;
    return { sid: payload.sid, vid: payload.vid, name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}

export async function signAdmin() {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_MAX_AGE}s`)
    .setSubject("admin")
    .sign(secret());
}

export async function verifyAdmin(token: string | undefined) {
  if (!token) return false;
  try {
    await jwtVerify(token, secret(), { subject: "admin" });
    return true;
  } catch {
    return false;
  }
}

export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

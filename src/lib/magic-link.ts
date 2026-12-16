/** A personal link can carry its password in the URL fragment (`#k=`).
 *  The fragment stays in the browser: it is not sent with the request and
 *  does not appear in server logs. The sign-in page reads it, fills the
 *  password field, and removes it from the address bar. The visitor taps
 *  Sign in. A fragment that is not an invite password is ignored. */

const INVITE_PASSWORD = /^[a-z]+(-[a-z]+){2,}-\d{2}$/;

/** Lowercase, words joined by single hyphens. Matches invite sign-in. */
export function normalizeInviteKey(input: string) {
  return input.trim().toLowerCase().split(/[\s\-_.]+/).filter(Boolean).join("-");
}

export function looksLikeInviteKey(input: string) {
  return INVITE_PASSWORD.test(normalizeInviteKey(input));
}

/** The password from a location hash, or null when there is no usable key. */
export function passwordFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  let key = "";
  try {
    key = new URLSearchParams(raw).get("k") ?? "";
  } catch {
    return null;
  }
  if (!looksLikeInviteKey(key)) return null;
  return normalizeInviteKey(key);
}

/** The link to share. `pageUrl` is the personal page without a fragment. */
export function magicInviteUrl(pageUrl: string, password: string): string {
  const base = pageUrl.split("#")[0];
  return `${base}#k=${encodeURIComponent(normalizeInviteKey(password))}`;
}

/** A mark the owner actually set: a site path or an http(s) URL.
 *  Anything else, including a missing value, is not a logo. */
export function ownerMarkSrc(value: string | undefined | null): string | null {
  const t = value?.trim() ?? "";
  if (!t || /\s/.test(t)) return null;
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  try {
    const url = new URL(t);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

import "server-only";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";

/** The caller's IP as Vercel reports it (first hop of x-forwarded-for). Never
 *  stored: rate limits and session records keep requestIpHash instead. */
export async function requestIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/** A keyed hash of an IP: the same network always maps to the same value, so
 *  per-IP limits still work, but the address can't be read back. */
export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const key = process.env.SESSION_SECRET?.trim() || (process.env.NODE_ENV === "development" ? "local-dev-only-secret" : "");
  if (!key) return null;
  return createHmac("sha256", key).update(`ip:${ip}`).digest("base64url").slice(0, 22);
}

export async function requestIpHash(): Promise<string | null> {
  return hashIp(await requestIp());
}

/** What a sign-in records about where it came from, from the request alone:
 *  a coarse device label and Vercel's two-letter country. */
export async function requestOrigin() {
  const h = await headers();
  const country = h.get("x-vercel-ip-country");
  return {
    userAgent: h.get("user-agent"),
    device: deviceLabel(h.get("user-agent")),
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
  };
}

/** "Mobile · iOS · Safari" from a user agent; good enough to tell a phone
 *  from a laptop, not a fingerprint. */
export function deviceLabel(ua: string | null): string | null {
  if (!ua) return null;
  const type = /bot|crawl|spider|curl|wget|python|node-fetch|headless/i.test(ua)
    ? "Bot"
    : /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))
      ? "Tablet"
      : /Mobi|iPhone|Android/i.test(ua)
        ? "Mobile"
        : "Desktop";
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Mac OS X|Macintosh/i.test(ua)
        ? "macOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : /CrOS/i.test(ua)
            ? "ChromeOS"
            : /Linux/i.test(ua)
              ? "Linux"
              : null;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua) || /CriOS\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : null;
  return [type, os, browser].filter(Boolean).join(" · ");
}

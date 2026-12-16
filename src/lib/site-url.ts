/** Absolute origin for invite links. An explicit SITE_URL wins. On Vercel,
 *  the production domain (or this deployment's URL) is used so a new site
 *  does not need the variable set by hand. */
export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const explicit = (env.SITE_URL || env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, "");
  if (explicit) return explicit;
  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (env.VERCEL_ENV === "production" && production) return `https://${production}`;
  const deployment = env.VERCEL_URL?.trim();
  if (deployment) return `https://${deployment}`;
  return "http://localhost:3100";
}

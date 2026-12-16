/** Gives a deploy a session-signing secret when nobody set one.
 *  The value stays out of git (.folio/ is ignored). On Vercel each build
 *  starts clean, so a new deploy signs visitors out unless SESSION_SECRET
 *  is set in the project. */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function ensureSessionSecret() {
  if (process.env.SESSION_SECRET?.trim()) return;
  const dir = join(process.cwd(), ".folio");
  const file = join(dir, "session-secret");
  let secret = existsSync(file) ? readFileSync(file, "utf8").trim() : "";
  if (!secret) {
    secret = randomBytes(32).toString("base64url");
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, secret, { mode: 0o600 });
  }
  process.env.SESSION_SECRET = secret;
}

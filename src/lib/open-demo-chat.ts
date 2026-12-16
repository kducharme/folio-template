/** Shown instead of calling the model when a public demo has no API key. */
export const CHAT_NOT_CONFIGURED =
  "Chat isn't configured yet. Add an Anthropic API key to turn it on. You can still browse the case studies.";

/** A friendly stand-in when OPEN_DEMO is on and there is no Anthropic key.
 *  Local development still uses the scripted model, which does not error. */
export function openDemoChatNotice(env: NodeJS.ProcessEnv = process.env): string | null {
  const open = env.OPEN_DEMO?.trim().toLowerCase();
  if (open !== "true" && open !== "1") return null;
  if (env.ANTHROPIC_API_KEY?.trim()) return null;
  if (env.AGENT_BACKEND === "scripted" || env.AGENT_BACKEND === "claude-code") return null;
  if (env.AGENT_BACKEND !== "api" && env.NODE_ENV !== "production") return null;
  return CHAT_NOT_CONFIGURED;
}

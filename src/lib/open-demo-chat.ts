import { CHAT_UNCONFIGURED, chooseBackend } from "@/lib/agent/chat-backend";

/** Shown instead of calling the model when this server has no way to answer.
 *  A Vercel deploy uses AI Gateway and does not take this path. Local
 *  development uses the scripted model. */
export const CHAT_NOT_CONFIGURED = CHAT_UNCONFIGURED;

export function openDemoChatNotice(env: NodeJS.ProcessEnv = process.env): string | null {
  return chooseBackend(env) === "unconfigured" ? CHAT_NOT_CONFIGURED : null;
}

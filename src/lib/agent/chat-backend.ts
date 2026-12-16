/** Which model answers, decided from the environment alone so tests can
 *  cover it without booting the app.
 *
 *  Precedence, first match:
 *  1. AGENT_BACKEND, when it names a backend
 *  2. ANTHROPIC_API_KEY
 *  3. OPENAI_API_KEY
 *  4. GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY
 *  5. AI_GATEWAY_API_KEY (works off Vercel)
 *  6. A Vercel deploy, which uses AI Gateway with OIDC and no key
 *  7. Locally, the Claude CLI, then a scripted stand-in
 *
 *  MODEL is the model id for whichever option won. AGENT_MODEL is the same
 *  setting when MODEL is empty. A value with a slash (provider/model) is a
 *  gateway id. Direct providers ignore it and use their own default. */

/** Cheapest Gateway model that returned a plain answer with tool use on the
 *  live catalog (16 Dec 2026). `nvidia/nemotron-3.5-lightning-free` is $0, but
 *  it spends the turn on reasoning and that reasoning was shown to visitors.
 *  This model is $0.10 / $0.40 per million tokens, inside the $5 monthly
 *  Gateway credit. `gemini-3.5-flash-lite` is not on that free credit. */
export const DEFAULT_GATEWAY_MODEL = "google/gemini-2.5-flash-lite";
export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";
export const DEFAULT_OPENAI_MODEL = "gpt-5.6-terra";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export type Backend = "api" | "openai" | "google" | "gateway" | "claude-code" | "scripted" | "unconfigured";

const FORCED: readonly Backend[] = ["api", "openai", "google", "gateway", "claude-code", "scripted"];

type Env = Record<string, string | undefined>;

export function chooseBackend(env: Env, opts?: { claudeCli?: boolean }): Backend {
  const forced = env.AGENT_BACKEND;
  if (forced && (FORCED as readonly string[]).includes(forced)) return forced as Backend;
  if (env.ANTHROPIC_API_KEY?.trim()) return "api";
  if (env.OPENAI_API_KEY?.trim()) return "openai";
  if (env.GEMINI_API_KEY?.trim() || env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) return "google";
  if (env.AI_GATEWAY_API_KEY?.trim()) return "gateway";
  if (env.VERCEL === "1" || env.VERCEL_OIDC_TOKEN?.trim()) return "gateway";
  if (env.NODE_ENV !== "production" && opts?.claudeCli) return "claude-code";
  if (env.NODE_ENV !== "production") return "scripted";
  return "unconfigured";
}

/** MODEL, or AGENT_MODEL when MODEL is empty. */
export function configuredModel(env: Env = process.env): string | undefined {
  return env.MODEL?.trim() || env.AGENT_MODEL?.trim() || undefined;
}

/** The model id for the backend that won. Direct providers do not accept a
 *  gateway slug (it contains a slash). */
export function modelIdFor(backend: string, env: Env = process.env): string {
  const custom = configuredModel(env);
  const direct = custom && !custom.includes("/") ? custom : undefined;
  if (backend === "gateway") return custom?.includes("/") ? custom : DEFAULT_GATEWAY_MODEL;
  if (backend === "openai") return direct ?? DEFAULT_OPENAI_MODEL;
  if (backend === "google") return direct ?? DEFAULT_GEMINI_MODEL;
  if (backend === "api" || backend === "claude-code") return direct ?? DEFAULT_ANTHROPIC_MODEL;
  return direct ?? DEFAULT_ANTHROPIC_MODEL;
}

/** @deprecated Use modelIdFor("gateway", env). */
export function gatewayModelId(env: Env = process.env): string {
  return modelIdFor("gateway", env);
}

const CARD =
  "Chat isn't turned on yet. The site owner adds a card under Vercel → AI Gateway so the free monthly credit can start. That card verifies the account; the included credit is not a charge. You can still read the case studies.";

const QUOTA =
  "The free AI allowance for this site is used up for now. You can still read the case studies. It comes back next month.";

const BUSY = "The chat is busy right now. Wait a moment and try again. The case studies are still here.";

const UNCONFIGURED =
  "Chat isn't connected on this server. On Vercel it is included. Anywhere else, add a Gemini, OpenAI, Anthropic, or AI Gateway key. You can still read the case studies.";

/** A sentence a visitor can read when a model call fails. */
export function explainChatFailure(error: unknown): string {
  const text = errorText(error).toLowerCase();
  if (text.includes("chat_unconfigured") || text.includes("isn't connected")) return UNCONFIGURED;
  if (text.includes("customer_verification_required") || text.includes("payment method")) return CARD;
  if (
    text.includes("quota_for_entity_exceeded") ||
    text.includes("insufficient_funds") ||
    text.includes("resource_exhausted") ||
    text.includes("credit")
  ) {
    return QUOTA;
  }
  if (text.includes("429") || text.includes("rate limit") || text.includes("too many")) return BUSY;
  return "Something went wrong on my side. Try that again in a moment.";
}

function errorText(error: unknown, depth = 0): string {
  if (!error || depth > 4) return "";
  if (typeof error === "string") return error;
  return typeof error !== "object" ? String(error) : joinError(error as Record<string, unknown>, depth);
}

function joinError(record: Record<string, unknown>, depth: number): string {
  return [record.message, record.type, record.statusCode, errorText(record.cause, depth + 1)]
    .filter((part) => part != null && part !== "")
    .join(" ");
}

export const CHAT_UNCONFIGURED = UNCONFIGURED;

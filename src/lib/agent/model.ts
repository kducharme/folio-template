import "server-only";

import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { anthropic } from "@ai-sdk/anthropic";
import type { Instructions, LanguageModel, ToolSet } from "ai";

import { scriptedModel } from "./scripted-model";

/** Sonnet for the conversation (it holds the voice and the rules far better
 *  than Haiku); Haiku for background jobs. With prompt caching, the ~12k
 *  tokens of content are billed at cache-read rates after the first call. */
export const DEFAULT_MODEL = "claude-sonnet-5-5";
export const UTILITY_MODEL = "claude-haiku-5-5";
export const TOOL_SERVER = "portfolio";

/* ── Which model answers ──────────────────────────────────────────────────────
   Hosted: the Anthropic API (ANTHROPIC_API_KEY). Local: headless Claude Code
   under the owner's own login, so testing bills his subscription, not the key.
   AGENT_BACKEND=api|claude-code|scripted forces one. With neither a key nor
   the `claude` CLI, a scripted stand-in keeps the pipeline testable.
   ─────────────────────────────────────────────────────────────────────────── */

export type Backend = "api" | "claude-code" | "scripted";

let cli: string | null | undefined;
function claudeCli() {
  if (cli !== undefined) return cli;
  try {
    cli = execFileSync("which", ["claude"], { encoding: "utf8" }).trim() || null;
  } catch {
    cli = null;
  }
  return cli;
}

export function backend(): Backend {
  const forced = process.env.AGENT_BACKEND;
  if (forced === "api" || forced === "claude-code" || forced === "scripted") return forced;
  if (process.env.NODE_ENV === "production") return "api";
  return claudeCli() ? "claude-code" : process.env.ANTHROPIC_API_KEY ? "api" : "scripted";
}

export type AgentModel = {
  backend: Backend;
  model: LanguageModel;
  /** Pass to streamText. Claude Code runs the tools itself (over MCP), so it
   *  gets none here and its instructions ride in the model's settings. */
  tools?: ToolSet;
  instructions?: Instructions;
};

/** The system prompt in two parts: what's the same for everyone (cached by
 *  the provider: rules, tools and all of the designer's content, ~12k tokens) and
 *  what's about this visitor right now (never cached). */
export type PromptParts = { cached: string; fresh: string };

/* The Claude Code provider (and the Agent SDK's ~200MB native binary behind
   it) is only ever loaded on a developer machine. It's imported dynamically
   and excluded from deploys in next.config.ts, so production functions stay
   small. */
const loadClaudeCode = () => import("ai-sdk-provider-claude-code");

export async function agentModel(prompt: PromptParts, tools: ToolSet, force?: Backend): Promise<AgentModel> {
  const instructions = `${prompt.cached}\n\n${prompt.fresh}`;
  const which = force ?? backend();
  const id = process.env.AGENT_MODEL || DEFAULT_MODEL;

  if (which === "api") {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
    return {
      backend: which,
      model: anthropic(id),
      tools,
      instructions: [
        {
          role: "system",
          content: prompt.cached,
          providerOptions: { anthropic: { cacheControl: { type: "ephemeral", ttl: "1h" } } },
        },
        { role: "system", content: prompt.fresh },
      ],
    };
  }

  if (which === "claude-code") {
    const { claudeCode, createAiSdkMcpServer } = await loadClaudeCode();
    /* The CLI takes aliases; map the model id to its family. */
    const alias = /opus/.test(id) ? "opus" : /sonnet/.test(id) ? "sonnet" : /fable/.test(id) ? "fable" : "haiku";
    return {
      backend: which,
      model: claudeCode(alias, {
        systemPrompt: instructions,
        /* No built-in tools at all (no Bash, no file access): a visitor's
           message must never reach this machine. Only the block tools, as an
           in-process MCP server. */
        tools: [],
        mcpServers: { [TOOL_SERVER]: createAiSdkMcpServer(TOOL_SERVER, tools) },
        /* Only that server: none of the owner's own MCP config or claude.ai
           connectors (Gmail, Slack, …) load into a visitor's session. */
        strictMcpConfig: true,
        env: { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" },
        allowedTools: Object.keys(tools).map((name) => `mcp__${TOOL_SERVER}__${name}`),
        permissionPrompts: "none",
        persistSession: false,
        verbatimPrompts: true,
        /* The CLI thinks by default; the API backend doesn't. Off, so local
           answers behave like production ones. */
        thinking: { type: "disabled" },
        maxTurns: 6,
        /* An empty working directory, so no project settings or CLAUDE.md load. */
        cwd: tmpdir(),
        pathToClaudeCodeExecutable: claudeCli() ?? undefined,
      }),
    };
  }

  return { backend: which, model: scriptedModel(), tools, instructions };
}

/** A plain model with no tools and no instructions baked in, for jobs that
 *  run beside the conversation. Null when only the scripted stand-in is
 *  available. */
async function plainModel(family: "haiku" | "sonnet"): Promise<LanguageModel | null> {
  const which = backend();
  if (which === "api") {
    if (!process.env.ANTHROPIC_API_KEY) return null;
    return anthropic(family === "haiku" ? UTILITY_MODEL : process.env.AGENT_MODEL || DEFAULT_MODEL);
  }
  if (which === "claude-code") {
    const { claudeCode } = await loadClaudeCode();
    return claudeCode(family, {
      tools: [],
      strictMcpConfig: true,
      env: { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" },
      permissionPrompts: "none",
      /* Structured output that needs a second turn resumes the session, which
         fails with "No conversation found" if it was never saved. Local only;
         production runs on the API. */
      persistSession: true,
      verbatimPrompts: true,
      /* Structured output can take the CLI more than one turn; a judgment
         job (teaser, fit brief) gets a few, a quick categorization one. */
      maxTurns: family === "haiku" ? 1 : 4,
      cwd: tmpdir(),
      pathToClaudeCodeExecutable: claudeCli() ?? undefined,
    });
  }
  return null;
}

/** Small background jobs (categorizing questions): the cheapest family. */
export const utilityModel = () => plainModel("haiku");

/** Work that needs judgment over all of the designer's content (a fit brief, a
 *  composed view): the conversation's own family. */
export const reasoningModel = () => plainModel("sonnet");


/* ── The visitor-context research agent ──────────────────────────────────────
   Hosted: Claude's server-side web search and web fetch (billed on the same
   key: $10 per 1,000 searches, fetched pages as input tokens), plus our own
   guarded fetch_page for pages web fetch can't read. Locally: the Claude Code
   CLI's own WebSearch, with fetch_page over MCP; no other built-in tools.
   Every page either path reads is recorded by the caller, so findings can be
   held to sources that were actually retrieved (lib/visitor-context).
   ─────────────────────────────────────────────────────────────────────────── */
export async function researchAgent(fetchPage: ToolSet[string]) {
  const which = backend();
  const id = process.env.AGENT_MODEL || DEFAULT_MODEL;
  if (which === "api") {
    if (!process.env.ANTHROPIC_API_KEY) return null;
    return {
      backend: which,
      model: anthropic(id) as LanguageModel,
      tools: {
        /* The basic variants: the dynamic-filtering ones run code execution
           internally, whose results the AI SDK can't match to a declared tool
           ("Tool call srvtoolu_… not found"). Pages are capped instead. */
        web_search: anthropic.tools.webSearch_20250305({ maxUses: 8 }),
        web_fetch: anthropic.tools.webFetch_20250910({ maxUses: 12, maxContentTokens: 8000 }),
        fetch_page: fetchPage,
      } as ToolSet,
    };
  }
  if (which === "claude-code") {
    const { claudeCode, createAiSdkMcpServer } = await loadClaudeCode();
    return {
      backend: which,
      model: claudeCode("sonnet", {
        tools: ["WebSearch"],
        mcpServers: { research: createAiSdkMcpServer("research", { fetch_page: fetchPage }) },
        strictMcpConfig: true,
        env: { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" },
        allowedTools: ["WebSearch", "mcp__research__fetch_page"],
        permissionPrompts: "none",
        persistSession: false,
        verbatimPrompts: true,
        maxTurns: 30,
        cwd: tmpdir(),
        pathToClaudeCodeExecutable: claudeCli() ?? undefined,
      }) as LanguageModel,
      tools: undefined,
    };
  }
  return null;
}

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
  /* Content is read from disk at request time, so it has to ship with every
     server function that renders a page or runs the agent. */
  outputFileTracingIncludes: {
    "/**": ["./content/**/*"],
  },
  /* Local-only backends never ship: the embedded database, and Claude Code
     with the Agent SDK's native binaries (lib/agent/model.ts). */
  serverExternalPackages: ["@electric-sql/pglite", "ai-sdk-provider-claude-code", "@anthropic-ai/claude-agent-sdk"],
  outputFileTracingExcludes: {
    "/**": [
      "./node_modules/@anthropic-ai/claude-agent-sdk*/**",
      "./node_modules/ai-sdk-provider-claude-code/**",
      "./node_modules/@electric-sql/pglite/**",
      "./resources/**",
      "./.data/**",
    ],
  },
};

export default nextConfig;

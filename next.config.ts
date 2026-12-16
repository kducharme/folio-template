import type { NextConfig } from "next";

import { ensureSessionSecret } from "./scripts/ensure-build-secrets";

ensureSessionSecret();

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
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      security.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
    }
    return [{ source: "/:path*", headers: security }];
  },
};

export default nextConfig;

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  chooseBackend,
  DEFAULT_ANTHROPIC_MODEL,
  DEFAULT_GATEWAY_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  explainChatFailure,
  modelIdFor,
} from "./chat-backend";

describe("chooseBackend", () => {
  it("uses the gateway on Vercel when no Anthropic key is set", () => {
    assert.equal(chooseBackend({ VERCEL: "1", NODE_ENV: "production" }), "gateway");
  });

  it("treats an Anthropic key as the upgrade, including on Vercel", () => {
    assert.equal(chooseBackend({ VERCEL: "1", ANTHROPIC_API_KEY: "sk-test", NODE_ENV: "production" }), "api");
  });

  it("stays on the scripted stand-in for local development", () => {
    assert.equal(chooseBackend({ NODE_ENV: "development" }), "scripted");
  });

  it("does not pretend a production server off Vercel has a model", () => {
    assert.equal(chooseBackend({ NODE_ENV: "production" }), "unconfigured");
  });

  it("lets one key replace the gateway, in a fixed order", () => {
    assert.equal(chooseBackend({ VERCEL: "1", OPENAI_API_KEY: "sk-openai", NODE_ENV: "production" }), "openai");
    assert.equal(chooseBackend({ VERCEL: "1", GEMINI_API_KEY: "gem", NODE_ENV: "production" }), "google");
    assert.equal(
      chooseBackend({ VERCEL: "1", OPENAI_API_KEY: "sk-openai", GEMINI_API_KEY: "gem", NODE_ENV: "production" }),
      "openai",
    );
    assert.equal(
      chooseBackend({
        VERCEL: "1",
        ANTHROPIC_API_KEY: "sk-ant",
        OPENAI_API_KEY: "sk-openai",
        GEMINI_API_KEY: "gem",
        NODE_ENV: "production",
      }),
      "api",
    );
  });

  it("accepts the Google SDK env name and a gateway key off Vercel", () => {
    assert.equal(chooseBackend({ GOOGLE_GENERATIVE_AI_API_KEY: "gem", NODE_ENV: "production" }), "google");
    assert.equal(chooseBackend({ AI_GATEWAY_API_KEY: "gw", NODE_ENV: "production" }), "gateway");
  });
});

describe("MODEL", () => {
  it("defaults each provider, and prefers MODEL over AGENT_MODEL", () => {
    assert.equal(modelIdFor("gateway", {}), DEFAULT_GATEWAY_MODEL);
    assert.equal(modelIdFor("api", {}), DEFAULT_ANTHROPIC_MODEL);
    assert.equal(modelIdFor("openai", {}), DEFAULT_OPENAI_MODEL);
    assert.equal(modelIdFor("google", {}), DEFAULT_GEMINI_MODEL);
    assert.equal(modelIdFor("api", { MODEL: "claude-opus-5-5", AGENT_MODEL: "claude-haiku-5-5" }), "claude-opus-5-5");
  });

  it("keeps a slash id on the gateway and off direct providers", () => {
    assert.equal(modelIdFor("gateway", { AGENT_MODEL: "google/gemini-3.8-flash" }), "google/gemini-3.8-flash");
    assert.equal(modelIdFor("api", { MODEL: "google/gemini-3.8-flash" }), DEFAULT_ANTHROPIC_MODEL);
    assert.equal(modelIdFor("google", { MODEL: "gemini-3.5-flash-lite" }), "gemini-3.5-flash-lite");
  });
});

describe("explainChatFailure", () => {
  it("tells the owner about the card step without sounding like a stack trace", () => {
    const text = explainChatFailure({ message: "customer_verification_required", statusCode: 403 });
    assert.match(text, /card/);
    assert.match(text, /case studies/);
  });

  it("explains a used-up allowance", () => {
    assert.match(explainChatFailure({ type: "insufficient_funds", statusCode: 402 }), /used up/);
  });

  it("asks them to wait on a rate limit", () => {
    assert.match(explainChatFailure({ statusCode: 429, message: "rate limit" }), /Wait a moment/);
  });
});

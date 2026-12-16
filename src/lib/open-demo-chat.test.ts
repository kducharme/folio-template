import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CHAT_NOT_CONFIGURED, openDemoChatNotice } from "./open-demo-chat";

describe("chat without a configured model", () => {
  it("explains a production server that is not on Vercel and has no key", () => {
    assert.equal(openDemoChatNotice({ NODE_ENV: "production" }), CHAT_NOT_CONFIGURED);
  });

  it("stays quiet on Vercel, where AI Gateway answers", () => {
    assert.equal(openDemoChatNotice({ VERCEL: "1", NODE_ENV: "production", OPEN_DEMO: "true" }), null);
  });

  it("stays quiet when an Anthropic key is set", () => {
    assert.equal(openDemoChatNotice({ ANTHROPIC_API_KEY: "sk-test", NODE_ENV: "production" }), null);
  });

  it("leaves local development on the scripted model", () => {
    assert.equal(openDemoChatNotice({ OPEN_DEMO: "1", NODE_ENV: "development" }), null);
  });
});

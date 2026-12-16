import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CHAT_NOT_CONFIGURED, openDemoChatNotice } from "./open-demo-chat";

describe("open demo without an API key", () => {
  it("returns a friendly notice in production", () => {
    assert.equal(
      openDemoChatNotice({ OPEN_DEMO: "true", NODE_ENV: "production" }),
      CHAT_NOT_CONFIGURED,
    );
  });

  it("stays quiet when the key is set or the demo is off", () => {
    assert.equal(openDemoChatNotice({ OPEN_DEMO: "true", ANTHROPIC_API_KEY: "sk-test", NODE_ENV: "production" }), null);
    assert.equal(openDemoChatNotice({ NODE_ENV: "production" }), null);
  });

  it("leaves local development on the scripted model", () => {
    assert.equal(openDemoChatNotice({ OPEN_DEMO: "1", NODE_ENV: "development" }), null);
  });
});

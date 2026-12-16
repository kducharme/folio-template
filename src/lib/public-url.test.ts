import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPrivateAddress, isSafeWebhookUrl } from "./public-url";

describe("webhook URL guard", () => {
  it("treats metadata and private ranges as private", () => {
    for (const ip of ["169.254.169.254", "127.0.0.1", "10.1.2.3", "192.168.1.1", "172.16.0.1", "::1", "fe80::1"]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
    assert.equal(isPrivateAddress("8.8.8.8"), false);
  });

  it("rejects non-https, credentials, localhost, and link-local literals", async () => {
    assert.equal(await isSafeWebhookUrl("http://example.com/hook"), false);
    assert.equal(await isSafeWebhookUrl("https://user:pass@example.com/hook"), false);
    assert.equal(await isSafeWebhookUrl("https://localhost/hook"), false);
    assert.equal(await isSafeWebhookUrl("https://169.254.169.254/latest/meta-data"), false);
    assert.equal(await isSafeWebhookUrl("https://metadata.google.internal/"), false);
    assert.equal(await isSafeWebhookUrl("not a url"), false);
  });
});

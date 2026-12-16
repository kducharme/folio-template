import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveSiteUrl } from "./site-url";

describe("resolveSiteUrl", () => {
  it("prefers an explicit site url and drops a trailing slash", () => {
    assert.equal(resolveSiteUrl({ SITE_URL: "https://ada.example/" }), "https://ada.example");
  });

  it("uses the Vercel production domain when nothing was set", () => {
    assert.equal(
      resolveSiteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "ada.vercel.app", VERCEL_URL: "ada-abc.vercel.app" }),
      "https://ada.vercel.app",
    );
  });

  it("uses this deployment's url on preview", () => {
    assert.equal(
      resolveSiteUrl({ VERCEL_ENV: "preview", VERCEL_PROJECT_PRODUCTION_URL: "ada.vercel.app", VERCEL_URL: "ada-git-main.vercel.app" }),
      "https://ada-git-main.vercel.app",
    );
  });

  it("falls back to the local port the docs use", () => {
    assert.equal(resolveSiteUrl({}), "http://localhost:3100");
  });
});

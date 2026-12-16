import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { developmentDefault } from "./dev-defaults";

function setNodeEnv(value: string | undefined) {
  const env = process.env as { NODE_ENV?: string };
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

describe("developmentDefault", () => {
  const prev = process.env.NODE_ENV;
  afterEach(() => {
    setNodeEnv(prev);
  });

  it("keeps a configured password in production", () => {
    setNodeEnv("production");
    assert.equal(developmentDefault("scrypt:salt:hash", "admin"), "scrypt:salt:hash");
  });

  it("does not apply portfolio or admin defaults outside development", () => {
    for (const env of ["production", "test", undefined] as const) {
      setNodeEnv(env);
      assert.equal(developmentDefault(undefined, "portfolio"), undefined);
      assert.equal(developmentDefault("   ", "admin"), undefined);
    }
  });

  it("applies the fallback only while developing", () => {
    setNodeEnv("development");
    assert.equal(developmentDefault(undefined, "portfolio"), "portfolio");
    assert.equal(developmentDefault("", "admin"), "admin");
  });
});

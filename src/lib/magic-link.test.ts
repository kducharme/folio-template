import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { magicInviteUrl, ownerMarkSrc, passwordFromHash } from "./magic-link";

describe("passwordFromHash", () => {
  it("reads an invite password from the fragment", () => {
    assert.equal(passwordFromHash("#k=onboard-design-sample-42"), "onboard-design-sample-42");
  });

  it("accepts a key that was spaced or capitalized, as sign-in does", () => {
    assert.equal(passwordFromHash("#k=Onboard%20Design%20Sample%2042"), "onboard-design-sample-42");
  });

  it("ignores a missing, empty, or wrong key and leaves the field empty", () => {
    assert.equal(passwordFromHash(""), null);
    assert.equal(passwordFromHash("#"), null);
    assert.equal(passwordFromHash("#k="), null);
    assert.equal(passwordFromHash("#k=nope"), null);
    assert.equal(passwordFromHash("#password=onboard-design-sample-42"), null);
  });
});

describe("magicInviteUrl", () => {
  it("puts the password in the fragment and leaves the page url alone", () => {
    assert.equal(
      magicInviteUrl("https://folio-template-demo.vercel.app/i/onboard-sample", "onboard-design-sample-42"),
      "https://folio-template-demo.vercel.app/i/onboard-sample#k=onboard-design-sample-42",
    );
  });

  it("replaces a fragment that was already on the page url", () => {
    assert.equal(
      magicInviteUrl("https://example.com/i/abcd#old", "maple-ridge-otter-42"),
      "https://example.com/i/abcd#k=maple-ridge-otter-42",
    );
  });
});

describe("ownerMarkSrc", () => {
  it("keeps a path or http logo and drops anything else", () => {
    assert.equal(ownerMarkSrc("/logos/mine.svg"), "/logos/mine.svg");
    assert.equal(ownerMarkSrc("https://cdn.example.com/mark.svg"), "https://cdn.example.com/mark.svg");
    assert.equal(ownerMarkSrc(""), null);
    assert.equal(ownerMarkSrc(undefined), null);
    assert.equal(ownerMarkSrc("javascript:alert(1)"), null);
  });
});

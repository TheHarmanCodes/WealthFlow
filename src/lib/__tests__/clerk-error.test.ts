import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getClerkErrorMessage } from "../clerk-error.ts";

describe("getClerkErrorMessage", () => {
  it("prefers top-level longMessage over message and errors array", () => {
    assert.equal(
      getClerkErrorMessage({
        longMessage: "Top long",
        message: "Top short",
        errors: [{ longMessage: "Nested long", message: "Nested short" }],
      }),
      "Top long",
    );
  });

  it("falls back through top message, nested longMessage, and nested message", () => {
    assert.equal(
      getClerkErrorMessage({
        message: "Top short",
        errors: [{ longMessage: "Nested long" }],
      }),
      "Top short",
    );
    assert.equal(
      getClerkErrorMessage({
        errors: [{ longMessage: "Nested long", message: "Nested short" }],
      }),
      "Nested long",
    );
    assert.equal(
      getClerkErrorMessage({
        errors: [{ message: "Nested short" }],
      }),
      "Nested short",
    );
  });

  it("returns fallback for non-objects, nulls, or empty error objects", () => {
    assert.equal(getClerkErrorMessage(null), "An error occurred");
    assert.equal(getClerkErrorMessage(undefined, "Custom"), "Custom");
    assert.equal(getClerkErrorMessage("raw string", "Custom"), "Custom");
    assert.equal(getClerkErrorMessage({ errors: [] }, "Custom"), "Custom");
  });
});

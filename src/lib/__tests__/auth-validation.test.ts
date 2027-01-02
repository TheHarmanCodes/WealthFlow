import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PASSWORD_RULES,
  backupCodeSchema,
  emailOtpSignInSchema,
  forgotPasswordStep2Schema,
  signInSchema,
  signUpStep1Schema,
  signUpStep2Schema,
  signUpStep3Schema,
  sixDigitCodeSchema,
} from "../auth-validation.ts";

describe("auth-validation schemas", () => {
  it("validates signInSchema with trimming and default rememberMe", () => {
    const parsed = signInSchema.parse({
      identifier: "  user@example.com  ",
      password: "secret",
    });
    assert.equal(parsed.identifier, "user@example.com");
    assert.equal(parsed.rememberMe, false);
    assert.equal(
      signInSchema.safeParse({ identifier: "   ", password: "secret" }).success,
      false,
    );
  });

  it("validates email OTP sign-in and 6-digit codes", () => {
    assert.equal(
      emailOtpSignInSchema.safeParse({ email: " test@example.com " }).success,
      true,
    );
    assert.equal(
      emailOtpSignInSchema.safeParse({ email: "not-an-email" }).success,
      false,
    );
    assert.equal(sixDigitCodeSchema.safeParse(" 123456 ").success, true);
    assert.equal(sixDigitCodeSchema.safeParse("12345a").success, false);
    assert.equal(sixDigitCodeSchema.safeParse("12345").success, false);
    assert.equal(backupCodeSchema.safeParse("ABC123").success, true);
    assert.equal(backupCodeSchema.safeParse("12345").success, false);
  });

  it("lowercases email and enforces username rules in signUpStep1Schema", () => {
    const parsed = signUpStep1Schema.parse({
      firstName: " Asha ",
      lastName: " Rao ",
      username: "asha.rao_1",
      email: "  ASHA@Example.COM ",
    });
    assert.equal(parsed.firstName, "Asha");
    assert.equal(parsed.lastName, "Rao");
    assert.equal(parsed.email, "asha@example.com");
    assert.equal(
      signUpStep1Schema.safeParse({
        firstName: "Asha",
        lastName: "Rao",
        username: "ab",
        email: "asha@example.com",
      }).success,
      false,
    );
    assert.equal(
      signUpStep1Schema.safeParse({
        firstName: "Asha",
        lastName: "Rao",
        username: "bad name!",
        email: "asha@example.com",
      }).success,
      false,
    );
  });

  it("enforces password complexity and match in step 2 and password reset", () => {
    assert.equal(
      signUpStep2Schema.safeParse({
        password: "Strong!1",
        confirmPassword: "Strong!1",
      }).success,
      true,
    );
    const mismatch = signUpStep2Schema.safeParse({
      password: "Strong!1",
      confirmPassword: "Strong!2",
    });
    assert.equal(mismatch.success, false);
    assert.equal(mismatch.error.issues[0]?.path[0], "confirmPassword");

    assert.equal(
      forgotPasswordStep2Schema.safeParse({
        otpCode: "654321",
        password: "Strong!1",
        confirmPassword: "Strong!1",
      }).success,
      true,
    );
    assert.equal(
      forgotPasswordStep2Schema.safeParse({
        otpCode: "123",
        password: "weak",
        confirmPassword: "weak",
      }).success,
      false,
    );
  });

  it("matches PASSWORD_RULES validators consistently", () => {
    for (const rule of PASSWORD_RULES) {
      assert.equal(rule.validate("Strong!1", "Strong!1"), true, rule.id);
    }
    const matchRule = PASSWORD_RULES.find((r) => r.id === "match");
    assert.ok(matchRule);
    assert.equal(matchRule.validate("Strong!1", "Other!1"), false);
  });

  it("requires explicit terms and privacy acceptance in signUpStep3Schema", () => {
    const ok = signUpStep3Schema.parse({
      acceptTerms: true,
      acceptPrivacy: true,
      otpCode: "001122",
    });
    assert.equal(ok.marketingConsent, false);
    assert.equal(
      signUpStep3Schema.safeParse({
        acceptTerms: false,
        acceptPrivacy: true,
        otpCode: "001122",
      }).success,
      false,
    );
    assert.equal(
      signUpStep3Schema.safeParse({
        acceptTerms: true,
        acceptPrivacy: false,
        otpCode: "001122",
      }).success,
      false,
    );
  });
});

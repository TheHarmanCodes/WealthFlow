import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  WALLET_BRANDS,
  filterWalletBrands,
  getWalletBrandById,
} from "../wallet-brand-catalog.ts";

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const BRAND_ICONS_PATH = path.resolve(
  THIS_DIR,
  "../../components/wallet/brand-icons.tsx",
);
const BANK_LOGOS_DIR = path.resolve(
  THIS_DIR,
  "../../components/wallet/bank-logos",
);

describe("wallet-brand-catalog", () => {
  it("keeps all brand IDs unique and preserves every legacy saved card ID", () => {
    const ids = WALLET_BRANDS.map((b) => b.id);
    assert.equal(new Set(ids).size, ids.length, "Duplicate brand ID detected");

    const legacyIds = [
      "visa",
      "mastercard",
      "rupay",
      "amex",
      "sbi",
      "hdfc",
      "icici",
      "axis",
      "kotak",
      "cash",
      "upi",
      "wallet",
    ];
    for (const id of legacyIds) {
      assert.ok(getWalletBrandById(id), `Missing legacy brand ID: ${id}`);
    }

    // Physical Cash must appear exactly once
    assert.equal(WALLET_BRANDS.filter((b) => b.id === "cash").length, 1);
  });

  it("assigns valid display metadata and logoSource for every entry", () => {
    const validSources = new Set([
      "payment-icon",
      "auraveni",
      "thesvg",
      "simple-icons",
      "local",
      "monogram",
    ]);

    for (const brand of WALLET_BRANDS) {
      assert.ok(brand.label.trim().length > 0, `${brand.id}: empty label`);
      assert.ok(
        brand.shortLabel.trim().length > 0,
        `${brand.id}: empty shortLabel`,
      );
      assert.ok(
        validSources.has(brand.logoSource),
        `${brand.id}: invalid logoSource ${brand.logoSource}`,
      );
      if (brand.logoSource === "monogram") {
        assert.equal(brand.logoKind, "monogram", `${brand.id}: logoKind mismatch`);
        assert.ok(brand.badgeBg, `${brand.id}: missing badgeBg`);
        assert.ok(brand.badgeFg, `${brand.id}: missing badgeFg`);
        assert.ok(brand.monogram, `${brand.id}: missing monogram`);
      } else {
        assert.equal(brand.logoKind, "vector", `${brand.id}: expected vector`);
      }
    }
  });

  it("wires every vector brand ID in brand-icons.tsx with zero remote URLs or duplicate SVG IDs", () => {
    const brandIconsSrc = fs.readFileSync(BRAND_ICONS_PATH, "utf8");
    assert.equal(
      /SvgUri|https?:\/\//i.test(brandIconsSrc),
      false,
      "brand-icons.tsx must stay 100% offline with zero remote URLs or SvgUri",
    );

    const vectorBrands = WALLET_BRANDS.filter((b) => b.logoKind === "vector");
    for (const brand of vectorBrands) {
      const hasCase = brandIconsSrc.includes(`case "${brand.id}":`);
      const hasMapKey = new RegExp(`\\b${brand.id}:\\s*`).test(brandIconsSrc);
      assert.ok(
        hasCase || hasMapKey,
        `Vector brand "${brand.id}" (${brand.logoSource}) is not wired in brand-icons.tsx`,
      );
    }

    const logoFiles = fs
      .readdirSync(BANK_LOGOS_DIR)
      .filter((f) => f.endsWith(".tsx"));
    assert.equal(logoFiles.length, 40, "Expected 40 converted bank-logo TSX files");

    const seenIds = new Map<string, string>();
    for (const file of logoFiles) {
      const content = fs.readFileSync(path.join(BANK_LOGOS_DIR, file), "utf8");
      assert.ok(content.includes("viewBox="), `${file}: missing viewBox`);
      assert.equal(
        /SvgUri|https?:\/\//i.test(content),
        false,
        `${file}: must contain zero remote URLs`,
      );
      for (const match of content.matchAll(/\bid="([^"]+)"/g)) {
        const id = match[1];
        assert.ok(
          !seenIds.has(id),
          `Duplicate SVG id "${id}" in ${file} and ${seenIds.get(id)}`,
        );
        seenIds.set(id, file);
      }
    }
  });

  it("matches exact abbreviations and aliases case-insensitively", () => {
    const checks: [string, string][] = [
      ["sbi", "sbi"],
      ["GPAY", "gpay"],
      ["bob", "bob"],
      ["amex", "amex"],
      ["VISA", "visa"],
      ["pnb", "pnb"],
      ["idfc", "idfc"],
      ["ippb", "ippb"],
      ["rbl", "rbl"],
      ["bofa", "bofa"],
      ["iob", "iob"],
      ["citi", "citibank"],
    ];
    for (const [query, expectedId] of checks) {
      const results = filterWalletBrands(WALLET_BRANDS, query, "all");
      assert.ok(
        results.some((b) => b.id === expectedId),
        `Query "${query}" should include "${expectedId}"`,
      );
    }
  });

  it("filters cleanly by category pill and handles empty/no-match queries", () => {
    const all = filterWalletBrands(WALLET_BRANDS, "   ", "all");
    assert.equal(all.length, WALLET_BRANDS.length);

    const networks = filterWalletBrands(WALLET_BRANDS, "", "network");
    assert.ok(networks.length >= 9);
    assert.ok(networks.every((b) => b.category === "network"));

    const banks = filterWalletBrands(WALLET_BRANDS, "", "bank");
    assert.ok(banks.length >= 36);
    assert.ok(banks.every((b) => b.category === "bank"));

    const digital = filterWalletBrands(WALLET_BRANDS, "", "digital");
    assert.ok(digital.some((b) => b.id === "cash"));
    assert.ok(digital.some((b) => b.id === "gpay"));
    assert.ok(digital.some((b) => b.id === "upi"));

    const none = filterWalletBrands(WALLET_BRANDS, "zzzzzz-no-bank", "all");
    assert.equal(none.length, 0);
  });
});

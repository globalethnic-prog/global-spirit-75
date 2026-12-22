import test from "node:test";
import assert from "node:assert/strict";
import { detectPreferredLanguage, getLocalizedCountryName } from "./i18n.ts";

test("detectPreferredLanguage picks Greek for GR and CY visitors", () => {
  assert.equal(detectPreferredLanguage("GR", ["en-US"]), "el");
  assert.equal(detectPreferredLanguage("cy", ["en-GB"]), "el");
});

test("detectPreferredLanguage picks English for non-Greek countries", () => {
  assert.equal(detectPreferredLanguage("DE", ["de-DE"]), "en");
  assert.equal(detectPreferredLanguage("US", ["en-US"]), "en");
  assert.equal(detectPreferredLanguage("BE", ["fr-BE"]), "en");
});

test("detectPreferredLanguage falls back to browser language when country is unknown", () => {
  assert.equal(detectPreferredLanguage("XX", ["el-GR", "en"]), "el");
  assert.equal(detectPreferredLanguage(null, ["en-US"]), "en");
  assert.equal(detectPreferredLanguage(undefined, []), "el");
});

test("getLocalizedCountryName returns localized Greek and English names", () => {
  assert.equal(getLocalizedCountryName("GR", "el"), "Ελλάδα");
  assert.equal(getLocalizedCountryName("GR", "en"), "Greece");
  assert.equal(getLocalizedCountryName("XX", "en"), "Other / Unknown");
  assert.equal(getLocalizedCountryName("XX", "el"), "Άλλη / Άγνωστη");
});

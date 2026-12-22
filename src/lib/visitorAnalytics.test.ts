import test from "node:test";
import assert from "node:assert/strict";
import {
  PRESENCE_ACTIVE_WINDOW_MS,
  aggregateActiveCountries,
  clampCountryName,
  getGreekCountryName,
  isPresenceActive,
  normalizeCountryCode,
  sanitizeSessionId,
} from "./visitorAnalytics.ts";

test("normalizeCountryCode accepts ISO-2 uppercase and falls back to XX", () => {
  assert.equal(normalizeCountryCode("gr"), "GR");
  assert.equal(normalizeCountryCode(" DE "), "DE");
  assert.equal(normalizeCountryCode("ZZ"), "XX");
  assert.equal(normalizeCountryCode("T1"), "XX");
  assert.equal(normalizeCountryCode("Greece"), "XX");
  assert.equal(normalizeCountryCode(""), "XX");
});

test("getGreekCountryName resolves Greek names and unknown fallback", () => {
  assert.equal(getGreekCountryName("GR"), "Ελλάδα");
  assert.equal(getGreekCountryName("DE"), "Γερμανία");
  assert.equal(getGreekCountryName("XX"), "Άλλη / Άγνωστη");
});

test("clampCountryName keeps names bounded within 1..64 chars", () => {
  const long = "A".repeat(120);
  const clamped = clampCountryName(long, "XX");
  assert.ok(clamped.length >= 1 && clamped.length <= 64);
});

test("sanitizeSessionId validates allowed chars and enforces 8..64 length", () => {
  assert.equal(sanitizeSessionId("gs75_abc12345"), "gs75_abc12345");
  const generated = sanitizeSessionId("x!");
  assert.ok(/^[a-zA-Z0-9_-]{8,64}$/.test(generated));
});

test("isPresenceActive checks cutoff window accurately", () => {
  const now = 1_000_000;
  assert.equal(isPresenceActive(now - 60_000, now), true);
  assert.equal(isPresenceActive(now - PRESENCE_ACTIVE_WINDOW_MS, now), true);
  assert.equal(isPresenceActive(now - PRESENCE_ACTIVE_WINDOW_MS - 1, now), false);
  assert.equal(isPresenceActive(0, now), false);
});

test("aggregateActiveCountries filters stale entries and sorts descending", () => {
  const now = 2_000_000;
  const result = aggregateActiveCountries(
    [
      { sessionId: "s1", countryCode: "GR", countryName: "Ελλάδα", lastSeenMs: now - 10_000 },
      { sessionId: "s2", countryCode: "GR", countryName: "Ελλάδα", lastSeenMs: now - 20_000 },
      { sessionId: "s3", countryCode: "DE", countryName: "Γερμανία", lastSeenMs: now - 30_000 },
      { sessionId: "s4", countryCode: "US", countryName: "ΗΠΑ", lastSeenMs: now - PRESENCE_ACTIVE_WINDOW_MS - 5000 },
    ],
    now
  );

  assert.equal(result.onlineCount, 3);
  assert.equal(result.activeCountries.length, 2);
  assert.equal(result.activeCountries[0].countryCode, "GR");
  assert.equal(result.activeCountries[0].count, 2);
  assert.equal(result.activeCountries[1].countryCode, "DE");
  assert.equal(result.activeCountries[1].count, 1);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  createAiQuotaGuard,
  extractClientQuotaKey,
  formatAiQuotaErrorEl,
  normalizeAiSearchCacheKey,
  resolveAiQuotaLimits,
  type AiQuotaLimits,
} from "./aiQuota.ts";

const baseLimits: AiQuotaLimits = {
  globalDaily: 5,
  daily: {
    aiSearch: 3,
    translate: 4,
    voiceTranscribe: 2,
    liveSubtitle: 2,
  },
  perMinute: {
    aiSearch: 2,
    translate: 10,
    voiceTranscribe: 10,
    liveSubtitle: 10,
  },
  perIpDaily: {
    aiSearch: 2,
    translate: 2,
    voiceTranscribe: 2,
    liveSubtitle: 2,
  },
};

test("enforces per-minute burst limit without consuming daily quota on rejection", () => {
  const guard = createAiQuotaGuard(baseLimits);
  const t0 = Date.UTC(2026, 11, 21, 10, 0, 0);

  assert.equal(guard.consume("aiSearch", "1.2.3.4", t0).allowed, true);
  assert.equal(guard.consume("aiSearch", "5.6.7.8", t0 + 1000).allowed, true);

  const blocked = guard.consume("aiSearch", "9.9.9.9", t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, "rate_limit");
  assert.equal(guard.getSnapshot(t0 + 2000).globalUsed, 2);

  // After 60s window expires, next call succeeds
  const later = guard.consume("aiSearch", "9.9.9.9", t0 + 61_000);
  assert.equal(later.allowed, true);
  assert.equal(guard.getSnapshot(t0 + 61_000).globalUsed, 3);
});

test("enforces per-IP daily limit, bucket daily limit, and global daily cap", () => {
  const guard = createAiQuotaGuard(baseLimits);
  const t0 = Date.UTC(2026, 11, 21, 12, 0, 0);

  assert.equal(guard.consume("translate", "10.0.0.1", t0).allowed, true);
  assert.equal(guard.consume("translate", "10.0.0.1", t0 + 10).allowed, true);

  const ipBlocked = guard.consume("translate", "10.0.0.1", t0 + 20);
  assert.equal(ipBlocked.allowed, false);
  assert.equal(ipBlocked.reason, "ip_daily");

  // Other IP still works until bucket or global cap
  assert.equal(guard.consume("voiceTranscribe", "10.0.0.2", t0 + 30).allowed, true);
  assert.equal(guard.consume("voiceTranscribe", "10.0.0.2", t0 + 40).allowed, true);
  const bucketBlocked = guard.consume("voiceTranscribe", "10.0.0.3", t0 + 50);
  assert.equal(bucketBlocked.allowed, false);
  assert.equal(bucketBlocked.reason, "bucket_daily");

  assert.equal(guard.consume("liveSubtitle", "10.0.0.4", t0 + 60).allowed, true);
  const globalBlocked = guard.consume("liveSubtitle", "10.0.0.4", t0 + 70);
  assert.equal(globalBlocked.allowed, false);
  assert.equal(globalBlocked.reason, "global_daily");
});

test("resets counters cleanly at UTC midnight", () => {
  const guard = createAiQuotaGuard(baseLimits);
  const beforeMidnight = Date.UTC(2026, 11, 21, 23, 59, 50);
  const afterMidnight = Date.UTC(2026, 11, 22, 0, 0, 10);

  assert.equal(guard.consume("translate", "1.1.1.1", beforeMidnight).allowed, true);
  assert.equal(guard.consume("translate", "1.1.1.1", beforeMidnight + 1000).allowed, true);
  assert.equal(guard.consume("translate", "1.1.1.1", beforeMidnight + 2000).allowed, false);

  assert.equal(guard.consume("translate", "1.1.1.1", afterMidnight).allowed, true);
  assert.equal(guard.getSnapshot(afterMidnight).globalUsed, 1);
  assert.equal(guard.getSnapshot(afterMidnight).dayKey, "2026-12-22");
});

test("resolves env overrides including explicit 0 kill-switch and ignores invalid values", () => {
  const resolved = resolveAiQuotaLimits({
    AI_DAILY_LIMIT_GLOBAL: "200",
    AI_DAILY_LIMIT_SEARCH: "0",
    AI_DAILY_LIMIT_TRANSLATE: "-5",
    AI_DAILY_LIMIT_VOICE: "abc",
    AI_DAILY_LIMIT_LIVE_SUBTITLE: "15",
  });
  assert.equal(resolved.globalDaily, 200);
  assert.equal(resolved.daily.aiSearch, 0);
  assert.equal(resolved.daily.translate, 300);
  assert.equal(resolved.daily.voiceTranscribe, 30);
  assert.equal(resolved.daily.liveSubtitle, 15);
});

test("normalizes search cache keys, client keys, and Greek error messages", () => {
  assert.equal(normalizeAiSearchCacheKey("  Jazz   από  το Τόκιο "), "jazz από το τόκιο");
  assert.equal(extractClientQuotaKey("203.0.113.5, 10.0.0.1", "127.0.0.1"), "203.0.113.5");
  assert.equal(extractClientQuotaKey(undefined, "::ffff:198.51.100.2"), "198.51.100.2");
  assert.ok(formatAiQuotaErrorEl("rate_limit").includes("δευτερόλεπτα"));
  assert.ok(formatAiQuotaErrorEl("global_daily").includes("00:00 UTC"));
});

export type AiQuotaBucket = "aiSearch" | "translate" | "voiceTranscribe" | "liveSubtitle";

export type AiQuotaRejectReason =
  | "global_daily"
  | "bucket_daily"
  | "ip_daily"
  | "rate_limit";

export interface AiQuotaLimits {
  globalDaily: number;
  daily: Record<AiQuotaBucket, number>;
  perMinute: Record<AiQuotaBucket, number>;
  perIpDaily: Record<AiQuotaBucket, number>;
}

export interface AiQuotaDecision {
  allowed: boolean;
  reason?: AiQuotaRejectReason;
  retryAfterSec?: number;
  dayKey: string;
}

export const DEFAULT_AI_QUOTA_LIMITS: AiQuotaLimits = {
  globalDaily: 450,
  daily: {
    aiSearch: 100,
    translate: 300,
    voiceTranscribe: 30,
    liveSubtitle: 40,
  },
  perMinute: {
    aiSearch: 10,
    translate: 12,
    voiceTranscribe: 6,
    liveSubtitle: 6,
  },
  perIpDaily: {
    aiSearch: 25,
    translate: 100,
    voiceTranscribe: 15,
    liveSubtitle: 20,
  },
};

const MAX_IP_KEYS = 2000;
const MINUTE_WINDOW_MS = 60_000;

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

export function resolveAiQuotaLimits(
  env: Record<string, string | undefined>
): AiQuotaLimits {
  return {
    globalDaily: parseNonNegativeInt(
      env.AI_DAILY_LIMIT_GLOBAL,
      DEFAULT_AI_QUOTA_LIMITS.globalDaily
    ),
    daily: {
      aiSearch: parseNonNegativeInt(
        env.AI_DAILY_LIMIT_SEARCH,
        DEFAULT_AI_QUOTA_LIMITS.daily.aiSearch
      ),
      translate: parseNonNegativeInt(
        env.AI_DAILY_LIMIT_TRANSLATE,
        DEFAULT_AI_QUOTA_LIMITS.daily.translate
      ),
      voiceTranscribe: parseNonNegativeInt(
        env.AI_DAILY_LIMIT_VOICE,
        DEFAULT_AI_QUOTA_LIMITS.daily.voiceTranscribe
      ),
      liveSubtitle: parseNonNegativeInt(
        env.AI_DAILY_LIMIT_LIVE_SUBTITLE,
        DEFAULT_AI_QUOTA_LIMITS.daily.liveSubtitle
      ),
    },
    perMinute: { ...DEFAULT_AI_QUOTA_LIMITS.perMinute },
    perIpDaily: { ...DEFAULT_AI_QUOTA_LIMITS.perIpDaily },
  };
}

export function getUtcDayKey(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function secondsUntilNextUtcDay(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  const nextMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return Math.max(1, Math.ceil((nextMidnight - nowMs) / 1000));
}

export function normalizeAiSearchCacheKey(query: string): string {
  return query.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 260);
}

export function extractClientQuotaKey(
  xForwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined
): string {
  const rawXff = Array.isArray(xForwardedFor) ? xForwardedFor[0] : xForwardedFor;
  const firstHop = (rawXff || "").split(",")[0]?.trim();
  const candidate = (firstHop || remoteAddress || "unknown")
    .toLowerCase()
    .replace(/^::ffff:/, "")
    .slice(0, 64);
  return candidate || "unknown";
}

export function formatAiQuotaErrorEl(reason: AiQuotaRejectReason | undefined): string {
  if (reason === "rate_limit") {
    return "Πολλές αιτήσεις AI μαζεμένες. Περίμενε λίγα δευτερόλεπτα και δοκίμασε ξανά.";
  }
  if (reason === "ip_daily") {
    return "Έφτασες το ημερήσιο όριο χρήσης AI για σήμερα. Θα ανανεωθεί αύριο (00:00 UTC).";
  }
  return "Συμπληρώθηκε το ημερήσιο όριο ασφαλείας AI της εφαρμογής για σήμερα. Θα ανανεωθεί αύριο (00:00 UTC).";
}

export interface AiQuotaGuard {
  consume(bucket: AiQuotaBucket, clientKey: string, nowMs?: number): AiQuotaDecision;
  getSnapshot(nowMs?: number): {
    dayKey: string;
    globalUsed: number;
    globalLimit: number;
    byBucket: Record<AiQuotaBucket, { used: number; limit: number }>;
  };
}

export function createAiQuotaGuard(
  limits: AiQuotaLimits = DEFAULT_AI_QUOTA_LIMITS
): AiQuotaGuard {
  let activeDay = getUtcDayKey(0);
  let globalUsed = 0;
  let bucketUsed: Record<AiQuotaBucket, number> = {
    aiSearch: 0,
    translate: 0,
    voiceTranscribe: 0,
    liveSubtitle: 0,
  };
  let perIpUsed = new Map<string, number>();
  const minuteHits: Record<AiQuotaBucket, number[]> = {
    aiSearch: [],
    translate: [],
    voiceTranscribe: [],
    liveSubtitle: [],
  };

  function rollDayIfNeeded(nowMs: number): string {
    const dayKey = getUtcDayKey(nowMs);
    if (dayKey !== activeDay) {
      activeDay = dayKey;
      globalUsed = 0;
      bucketUsed = {
        aiSearch: 0,
        translate: 0,
        voiceTranscribe: 0,
        liveSubtitle: 0,
      };
      perIpUsed = new Map<string, number>();
    }
    return dayKey;
  }

  function pruneMinuteWindow(bucket: AiQuotaBucket, nowMs: number): number[] {
    const cutoff = nowMs - MINUTE_WINDOW_MS;
    const arr = minuteHits[bucket];
    let firstValid = 0;
    while (firstValid < arr.length && arr[firstValid] <= cutoff) {
      firstValid += 1;
    }
    if (firstValid > 0) {
      arr.splice(0, firstValid);
    }
    return arr;
  }

  return {
    consume(bucket, clientKey, nowMs = Date.now()) {
      const dayKey = rollDayIfNeeded(nowMs);
      const safeClient = (clientKey || "unknown").slice(0, 64);
      const ipMapKey = `${bucket}::${safeClient}`;

      if (globalUsed >= limits.globalDaily) {
        return {
          allowed: false,
          reason: "global_daily",
          retryAfterSec: secondsUntilNextUtcDay(nowMs),
          dayKey,
        };
      }

      if (bucketUsed[bucket] >= limits.daily[bucket]) {
        return {
          allowed: false,
          reason: "bucket_daily",
          retryAfterSec: secondsUntilNextUtcDay(nowMs),
          dayKey,
        };
      }

      const currentIpCount = perIpUsed.get(ipMapKey) || 0;
      if (currentIpCount >= limits.perIpDaily[bucket]) {
        return {
          allowed: false,
          reason: "ip_daily",
          retryAfterSec: secondsUntilNextUtcDay(nowMs),
          dayKey,
        };
      }

      const recent = pruneMinuteWindow(bucket, nowMs);
      if (recent.length >= limits.perMinute[bucket]) {
        const oldest = recent[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + MINUTE_WINDOW_MS - nowMs) / 1000));
        return {
          allowed: false,
          reason: "rate_limit",
          retryAfterSec,
          dayKey,
        };
      }

      if (!perIpUsed.has(ipMapKey) && perIpUsed.size >= MAX_IP_KEYS) {
        const firstKey = perIpUsed.keys().next().value;
        if (firstKey) perIpUsed.delete(firstKey);
      }

      globalUsed += 1;
      bucketUsed[bucket] += 1;
      perIpUsed.set(ipMapKey, currentIpCount + 1);
      recent.push(nowMs);

      return { allowed: true, dayKey };
    },

    getSnapshot(nowMs = Date.now()) {
      const dayKey = rollDayIfNeeded(nowMs);
      return {
        dayKey,
        globalUsed,
        globalLimit: limits.globalDaily,
        byBucket: {
          aiSearch: { used: bucketUsed.aiSearch, limit: limits.daily.aiSearch },
          translate: { used: bucketUsed.translate, limit: limits.daily.translate },
          voiceTranscribe: {
            used: bucketUsed.voiceTranscribe,
            limit: limits.daily.voiceTranscribe,
          },
          liveSubtitle: {
            used: bucketUsed.liveSubtitle,
            limit: limits.daily.liveSubtitle,
          },
        },
      };
    },
  };
}

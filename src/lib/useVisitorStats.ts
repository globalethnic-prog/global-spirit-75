import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PRESENCE_ACTIVE_WINDOW_MS,
  PRESENCE_HEARTBEAT_MS,
  aggregateActiveCountries,
  clampCountryName,
  normalizeCountryCode,
  sanitizeSessionId,
  type ActiveCountryCount,
  type ActivePresenceEntry,
  type CountryVisitStat,
  type VisitorGeo,
} from "./visitorAnalytics";

const GEO_STORAGE_KEY = "gs75_visitor_geo_v1";
const VISIT_RECORDED_KEY = "gs75_visit_recorded_v1";
const PRESENCE_SESSION_KEY = "gs75_presence_session_id_v1";
const STATS_POLL_MS = 30_000;

let visitRecordedInMemory = false;

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = sanitizeSessionId(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `gs75_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`
        : null
    );
    sessionStorage.setItem(PRESENCE_SESSION_KEY, created);
    return created;
  } catch {
    return sanitizeSessionId(null);
  }
}

async function resolveVisitorGeo(): Promise<VisitorGeo> {
  try {
    const cachedRaw = sessionStorage.getItem(GEO_STORAGE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as Partial<VisitorGeo>;
      if (parsed.countryCode && parsed.countryName) {
        const code = normalizeCountryCode(parsed.countryCode);
        return { countryCode: code, countryName: clampCountryName(parsed.countryName, code) };
      }
    }
  } catch {
    // ignore storage errors
  }

  let countryCode = "XX";
  let countryName = "Άλλη / Άγνωστη";
  let needsClientGeo = false;

  try {
    const res = await fetch("/api/visitor-geo");
    if (res.ok) {
      const data = (await res.json()) as {
        countryCode?: string;
        countryName?: string;
        needsClientGeo?: boolean;
      };
      countryCode = normalizeCountryCode(data.countryCode);
      countryName = clampCountryName(data.countryName, countryCode);
      needsClientGeo = Boolean(data.needsClientGeo);
    }
  } catch {
    needsClientGeo = true;
  }

  if (needsClientGeo && countryCode === "XX") {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch("https://get.geojs.io/v1/ip/country.json", {
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as { country?: string; name?: string };
        const code = normalizeCountryCode(data.country);
        if (code !== "XX") {
          countryCode = code;
          countryName = clampCountryName(data.name, code);
        }
      }
    } catch {
      window.clearTimeout(timer);
    }
  }

  const geo: VisitorGeo = { countryCode, countryName };
  if (countryCode !== "XX") {
    try {
      sessionStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(geo));
    } catch {
      // ignore storage errors
    }
  }
  return geo;
}

export interface UseVisitorStatsResult {
  isLoading: boolean;
  totalVisits: number;
  onlineCount: number;
  countries: CountryVisitStat[];
  activeCountries: ActiveCountryCount[];
  myCountry: VisitorGeo | null;
  error: string | null;
}

interface VisitorStatsApiResponse {
  totalVisits?: number;
  countries?: Array<{ countryCode?: string; countryName?: string; visits?: number }>;
  presenceEntries?: Array<{
    sessionId?: string;
    countryCode?: string;
    countryName?: string;
    lastSeenMs?: number;
  }>;
}

export function useVisitorStats(): UseVisitorStatsResult {
  const [totalVisits, setTotalVisits] = useState(0);
  const [countries, setCountries] = useState<CountryVisitStat[]>([]);
  const [presenceEntries, setPresenceEntries] = useState<ActivePresenceEntry[]>([]);
  const [myCountry, setMyCountry] = useState<VisitorGeo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const sessionIdRef = useRef<string>(getOrCreateSessionId());

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/visitor-stats");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as VisitorStatsApiResponse;
      const val = Number(data.totalVisits || 0);
      setTotalVisits(Number.isFinite(val) && val >= 0 ? val : 0);

      const nextCountries: CountryVisitStat[] = (data.countries || []).map((c) => {
        const code = normalizeCountryCode(c.countryCode);
        return {
          countryCode: code,
          countryName: clampCountryName(c.countryName, code),
          visits: Math.max(0, Number(c.visits || 0)),
        };
      });
      setCountries(nextCountries);

      const nextPresence: ActivePresenceEntry[] = (data.presenceEntries || []).map((p) => {
        const code = normalizeCountryCode(p.countryCode);
        return {
          sessionId: String(p.sessionId || ""),
          countryCode: code,
          countryName: clampCountryName(p.countryName, code),
          lastSeenMs: Number(p.lastSeenMs || Date.now()),
        };
      });
      setPresenceEntries(nextPresence);
      setNowTick(Date.now());
      setIsLoading(false);
      setError(null);
    } catch {
      setIsLoading(false);
      setError("Δεν ήταν δυνατή η φόρτωση των στατιστικών.");
    }
  }, []);

  // 1. Periodic stats polling + local clock tick to expire stale presence entries
  useEffect(() => {
    void fetchStats();
    const pollTimer = window.setInterval(() => {
      void fetchStats();
    }, STATS_POLL_MS);
    return () => {
      window.clearInterval(pollTimer);
    };
  }, [fetchStats]);

  // 2. Resolve visitor country, record persistent visit once per session, and maintain live presence heartbeat
  useEffect(() => {
    let cancelled = false;
    let heartbeatTimer: number | null = null;
    const sessionId = sessionIdRef.current;

    const removePresence = () => {
      const payload = JSON.stringify({ sessionId });
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon("/api/visitor-stats/leave", payload);
      } else {
        void fetch("/api/visitor-stats/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {
          // best-effort cleanup on unload
        });
      }
    };

    const boot = async () => {
      const geo = await resolveVisitorGeo();
      if (cancelled) return;
      setMyCountry(geo);

      let alreadyRecorded = visitRecordedInMemory;
      try {
        if (sessionStorage.getItem(VISIT_RECORDED_KEY) === "1") {
          alreadyRecorded = true;
        }
      } catch {
        // ignore storage errors
      }

      if (!alreadyRecorded) {
        visitRecordedInMemory = true;
        try {
          sessionStorage.setItem(VISIT_RECORDED_KEY, "1");
        } catch {
          // ignore storage errors
        }
        try {
          const res = await fetch("/api/visitor-stats/visit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              countryCode: geo.countryCode,
              countryName: geo.countryName,
            }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        } catch {
          visitRecordedInMemory = false;
          try {
            sessionStorage.removeItem(VISIT_RECORDED_KEY);
          } catch {
            // ignore
          }
        }
      }

      if (cancelled) return;

      const sendHeartbeat = async () => {
        try {
          await fetch("/api/visitor-stats/heartbeat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId,
              countryCode: geo.countryCode,
              countryName: geo.countryName,
            }),
          });
        } catch {
          // ignore transient network errors
        }
      };

      await sendHeartbeat();
      if (cancelled) return;
      void fetchStats();

      heartbeatTimer = window.setInterval(() => {
        void sendHeartbeat();
      }, PRESENCE_HEARTBEAT_MS);
    };

    void boot();
    window.addEventListener("pagehide", removePresence);
    window.addEventListener("beforeunload", removePresence);

    return () => {
      cancelled = true;
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      window.removeEventListener("pagehide", removePresence);
      window.removeEventListener("beforeunload", removePresence);
      removePresence();
    };
  }, [fetchStats]);

  const { onlineCount, activeCountries } = useMemo(
    () => aggregateActiveCountries(presenceEntries, nowTick, PRESENCE_ACTIVE_WINDOW_MS),
    [presenceEntries, nowTick]
  );

  return {
    isLoading,
    totalVisits,
    onlineCount,
    countries,
    activeCountries,
    myCountry,
    error,
  };
}

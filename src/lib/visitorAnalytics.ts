import { COUNTRY_NAME_GR } from "../data/presets";

export interface VisitorGeo {
  countryCode: string;
  countryName: string;
}

export interface CountryVisitStat {
  countryCode: string;
  countryName: string;
  visits: number;
}

export interface ActivePresenceEntry {
  sessionId: string;
  countryCode: string;
  countryName: string;
  lastSeenMs: number;
}

export interface ActiveCountryCount {
  countryCode: string;
  countryName: string;
  count: number;
}

export const PRESENCE_ACTIVE_WINDOW_MS = 5 * 60 * 1000;
export const PRESENCE_HEARTBEAT_MS = 2 * 60 * 1000;

let regionDisplayNamesEl: Intl.DisplayNames | null = null;
try {
  if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
    regionDisplayNamesEl = new Intl.DisplayNames(["el"], { type: "region" });
  }
} catch {
  regionDisplayNamesEl = null;
}

export function normalizeCountryCode(raw: string | null | undefined): string {
  const code = String(raw || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(code) && code !== "ZZ" && code !== "T1") {
    return code;
  }
  return "XX";
}

export function getGreekCountryName(countryCode: string, fallbackName?: string): string {
  const code = normalizeCountryCode(countryCode);
  if (code === "XX") return "Άλλη / Άγνωστη";
  if (COUNTRY_NAME_GR[code]) return COUNTRY_NAME_GR[code];

  try {
    const localized = regionDisplayNamesEl?.of(code);
    if (localized && localized !== code) {
      return localized.slice(0, 64);
    }
  } catch {
    // ignore unsupported code
  }

  const trimmed = String(fallbackName || "").trim();
  if (trimmed && trimmed.length <= 64) return trimmed;
  return code;
}

export function clampCountryName(raw: string | null | undefined, countryCode: string): string {
  const resolved = getGreekCountryName(countryCode, raw || undefined);
  const cleaned = resolved.trim().slice(0, 64);
  return cleaned.length > 0 ? cleaned : "Άλλη / Άγνωστη";
}

export function sanitizeSessionId(raw: string | null | undefined): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
  if (cleaned.length >= 8 && cleaned.length <= 64) {
    return cleaned;
  }
  const randomPart = Math.random().toString(36).slice(2, 14);
  const timePart = Date.now().toString(36);
  return `gs75_${timePart}_${randomPart}`.slice(0, 64);
}

export function isPresenceActive(
  lastSeenMs: number,
  nowMs: number,
  windowMs: number = PRESENCE_ACTIVE_WINDOW_MS
): boolean {
  if (!Number.isFinite(lastSeenMs) || lastSeenMs <= 0) return false;
  return nowMs - lastSeenMs <= windowMs;
}

export function aggregateActiveCountries(
  entries: ActivePresenceEntry[],
  nowMs: number,
  windowMs: number = PRESENCE_ACTIVE_WINDOW_MS
): { onlineCount: number; activeCountries: ActiveCountryCount[] } {
  const active = entries.filter((entry) => isPresenceActive(entry.lastSeenMs, nowMs, windowMs));
  const counts = new Map<string, ActiveCountryCount>();

  for (const entry of active) {
    const code = normalizeCountryCode(entry.countryCode);
    const existing = counts.get(code);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(code, {
        countryCode: code,
        countryName: getGreekCountryName(code, entry.countryName),
        count: 1,
      });
    }
  }

  const activeCountries = Array.from(counts.values()).sort(
    (a, b) => b.count - a.count || a.countryName.localeCompare(b.countryName, "el")
  );

  return { onlineCount: active.length, activeCountries };
}

export function formatGreekCount(value: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return new Intl.NumberFormat("el-GR").format(safe);
}

import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import fs from "fs";
import dns from "dns/promises";
import net from "net";
import http from "http";
import https from "https";
import { GoogleGenAI } from "@google/genai";
import { detectAiPlaybackIntent } from "./src/lib/aiIntent.ts";
import {
  FRESH_START_WINDOW_SEC,
  createIcyFrameParser,
  isMeaningfulTrackTitle,
  normalizeTrackTitle,
  parseIcyStreamTitle,
  selectBestProbeCandidate,
  type ProbeCandidateResult,
} from "./src/lib/trackSwitch.ts";
import {
  ALLOWED_SUBTITLE_LANG_CODES,
  getSubtitleLanguage,
} from "./src/lib/subtitleLanguages.ts";
import {
  createAiQuotaGuard,
  extractClientQuotaKey,
  formatAiQuotaErrorEl,
  normalizeAiSearchCacheKey,
  resolveAiQuotaLimits,
} from "./src/lib/aiQuota.ts";

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === "production";

const RADIO_MIRRORS = [
  "https://de1.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://fr1.api.radio-browser.info",
];

const USER_AGENT = "GlobalSpirit75Radio/1.0";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta client for gemini-3.5-transcribe audio fallback on mobile browsers
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const aiQuotaGuard = createAiQuotaGuard(resolveAiQuotaLimits(process.env));
const AI_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  if (memoryCache.size > 400) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const lower = ip.toLowerCase();

  // Strip IPv4-mapped IPv6 prefix
  if (lower.startsWith("::ffff:")) {
    return isPrivateIp(lower.slice(7));
  }

  if (net.isIPv4(lower)) {
    const parts = lower.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(lower)) {
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // ULA
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true; // link-local
    if (lower.startsWith("ff")) return true; // multicast
    return false;
  }

  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  if (typeof rawUrl !== "string" || rawUrl.length < 8 || rawUrl.length > 2048) {
    throw new Error("Μη έγκυρο URL ροής.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Μη έγκυρη μορφή URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Επιτρέπονται μόνο διευθύνσεις HTTP/HTTPS.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    throw new Error("Μη επιτρεπτός προορισμός.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error("Μη επιτρεπτή ιδιωτική διεύθυνση.");
    }
    return parsed;
  }

  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses.length) {
    throw new Error("Αδυναμία επίλυσης ονόματος διακομιστή.");
  }

  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error("Μη επιτρεπτός προορισμός δικτύου.");
    }
  }

  return parsed;
}

interface RawStation {
  stationuuid?: string;
  name?: string;
  url?: string;
  url_resolved?: string;
  homepage?: string;
  favicon?: string;
  tags?: string;
  country?: string;
  countrycode?: string;
  state?: string;
  language?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
  clickcount?: number;
  lastcheckok?: number;
  hls?: number;
}

export interface NormalizedStation {
  id: string;
  name: string;
  url: string;
  urlResolved: string;
  homepage: string;
  favicon: string;
  tags: string[];
  country: string;
  countryCode: string;
  state: string;
  language: string;
  codec: string;
  bitrate: number;
  votes: number;
  clickCount: number;
  hls: boolean;
}

function normalizeStations(
  rawList: RawStation[],
  order: string = "votes"
): NormalizedStation[] {
  const seen = new Set<string>();
  const results: NormalizedStation[] = [];

  for (const item of rawList) {
    const rawStreamUrl = (item.url_resolved || item.url || "").trim();
    if (!rawStreamUrl || (!rawStreamUrl.startsWith("http://") && !rawStreamUrl.startsWith("https://"))) {
      continue;
    }
    const name = (item.name || "").trim().replace(/\s+/g, " ");
    if (!name) continue;

    const dedupeKey = `${name.toLowerCase()}::${rawStreamUrl.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const tags = (item.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    const favicon = (item.favicon || "").trim();
    const safeFavicon =
      favicon.startsWith("https://") || favicon.startsWith("http://") ? favicon : "";

    const homepage = (item.homepage || "").trim();
    const safeHomepage =
      homepage.startsWith("https://") || homepage.startsWith("http://") ? homepage : "";

    results.push({
      id: item.stationuuid || dedupeKey,
      name,
      url: (item.url || rawStreamUrl).trim(),
      urlResolved: rawStreamUrl,
      homepage: safeHomepage,
      favicon: safeFavicon,
      tags,
      country: (item.country || "").trim(),
      countryCode: (item.countrycode || "").trim().toUpperCase(),
      state: (item.state || "").trim(),
      language: (item.language || "").trim(),
      codec: (item.codec || "MP3").trim().toUpperCase(),
      bitrate: Number(item.bitrate || 0),
      votes: Number(item.votes || 0),
      clickCount: Number(item.clickcount || 0),
      hls: Boolean(item.hls === 1 || rawStreamUrl.toLowerCase().includes(".m3u8")),
    });
  }

  // Prefer non-HLS direct audio streams so Web Audio EQ & MediaRecorder work natively,
  // while preserving the caller's chosen sort order.
  results.sort((a, b) => {
    if (a.hls !== b.hls) return a.hls ? 1 : -1;
    if (order === "clickcount") {
      return b.clickCount - a.clickCount || b.votes - a.votes;
    }
    if (order === "bitrate") {
      return b.bitrate - a.bitrate || b.votes - a.votes;
    }
    if (order === "name") {
      return a.name.localeCompare(b.name, "el");
    }
    if (order === "clicktrend" || order === "changetimestamp" || order === "random") {
      return 0; // Keep exact upstream Radio Browser order for trending, newest, and random
    }
    const scoreA = a.votes + a.clickCount * 0.05 + (a.bitrate >= 128 ? 50 : 0);
    const scoreB = b.votes + b.clickCount * 0.05 + (b.bitrate >= 128 ? 50 : 0);
    return scoreB - scoreA;
  });

  return results;
}

async function fetchRadioBrowser<T>(endpoint: string): Promise<T> {
  let lastError: unknown = null;

  for (const base of RADIO_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(`${base}${endpoint}`, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} from ${base}`);
        continue;
      }
      const data = (await response.json()) as T;
      return data;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
  }

  throw lastError || new Error("Αδυναμία σύνδεσης στον κατάλογο σταθμών.");
}

async function openValidatedStream(
  rawUrl: string,
  extraHeaders: Record<string, string>,
  redirectsLeft = 5
): Promise<{ res: http.IncomingMessage; req: http.ClientRequest; finalUrl: string }> {
  const parsed = await validateExternalUrl(rawUrl);

  return new Promise((resolve, reject) => {
    const client = parsed.protocol === "https:" ? https : http;
    const req = client.request(
      parsed,
      {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "*/*",
          ...extraHeaders,
        },
        timeout: 12000,
      },
      (res) => {
        const status = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          openValidatedStream(nextUrl, extraHeaders, redirectsLeft - 1).then(resolve).catch(reject);
          return;
        }
        resolve({ res, req, finalUrl: parsed.toString() });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Χρονικό όριο σύνδεσης στη ροή."));
    });
    req.on("error", reject);
    req.end();
  });
}

async function unwrapPlaylistIfNeeded(rawUrl: string): Promise<string> {
  const lower = rawUrl.toLowerCase().split("?")[0];
  if (!lower.endsWith(".pls") && !lower.endsWith(".m3u")) {
    return rawUrl;
  }

  const { res, req } = await openValidatedStream(rawUrl, {});
  const text = await new Promise<string>((resolve) => {
    let body = "";
    res.on("data", (chunk: Buffer) => {
      if (body.length < 32768) body += chunk.toString("utf8");
    });
    res.on("end", () => resolve(body));
    res.on("error", () => resolve(""));
    setTimeout(() => {
      req.destroy();
      resolve(body);
    }, 3500);
  });

  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^File\d+=/i.test(trimmed)) {
      const candidate = trimmed.replace(/^File\d+=/i, "").trim();
      if (candidate.startsWith("http://") || candidate.startsWith("https://")) return candidate;
    }
    if (trimmed && !trimmed.startsWith("#") && (trimmed.startsWith("http://") || trimmed.startsWith("https://"))) {
      return trimmed;
    }
  }
  return rawUrl;
}

const app = express();
app.use(express.json({ limit: "100kb" }));

// 1. Countries list
app.get("/api/countries", async (req: Request, res: Response) => {
  try {
    const fresh = req.query.fresh === "1";
    const cached = !fresh
      ? getCached<Array<{ name: string; code: string; stationCount: number }>>("countries")
      : null;
    if (cached) {
      res.json({ countries: cached, updatedAt: Date.now() });
      return;
    }
    const raw = await fetchRadioBrowser<Array<{ name: string; iso_3166_1: string; stationcount: number }>>(
      "/json/countries?order=stationcount&reverse=true&hidebroken=true&limit=120"
    );
    const countries = raw
      .filter((c) => c.iso_3166_1 && c.stationcount >= 5)
      .map((c) => ({
        name: c.name,
        code: c.iso_3166_1.toUpperCase(),
        stationCount: Number(c.stationcount || 0),
      }));
    setCached("countries", countries, 10 * 60 * 1000);
    res.json({ countries, updatedAt: Date.now() });
  } catch (err) {
    console.error("countries error:", err);
    res.status(502).json({ error: "Αποτυχία φόρτωσης χωρών." });
  }
});

// 2. Genres / tags list
app.get("/api/genres", async (req: Request, res: Response) => {
  try {
    const fresh = req.query.fresh === "1";
    const cached = !fresh
      ? getCached<Array<{ name: string; stationCount: number }>>("genres")
      : null;
    if (cached) {
      res.json({ genres: cached, updatedAt: Date.now() });
      return;
    }
    const raw = await fetchRadioBrowser<Array<{ name: string; stationcount: number }>>(
      "/json/tags?order=stationcount&reverse=true&hidebroken=true&limit=120"
    );
    const genres = raw
      .filter((t) => {
        const clean = (t.name || "").trim();
        return clean.length >= 2 && clean.length <= 26 && t.stationcount >= 25;
      })
      .map((t) => ({
        name: t.name.trim().toLowerCase(),
        stationCount: Number(t.stationcount || 0),
      }));
    setCached("genres", genres, 10 * 60 * 1000);
    res.json({ genres, updatedAt: Date.now() });
  } catch (err) {
    console.error("genres error:", err);
    res.status(502).json({ error: "Αποτυχία φόρτωσης ειδών μουσικής." });
  }
});

// 3. Stations search & filter
app.get("/api/stations", async (req: Request, res: Response) => {
  try {
    const fresh = req.query.fresh === "1";
    const q = String(req.query.q || "").trim().slice(0, 80);
    const countryCode = String(req.query.countryCode || "").trim().toUpperCase().slice(0, 4);
    const tag = String(req.query.tag || "").trim().toLowerCase().slice(0, 40);
    const state = String(req.query.state || "").trim().slice(0, 50);
    const language = String(req.query.language || "").trim().toLowerCase().slice(0, 30);
    const orderRaw = String(req.query.order || "votes");
    const allowedOrders = new Set([
      "votes",
      "clickcount",
      "clicktrend",
      "changetimestamp",
      "bitrate",
      "random",
      "name",
    ]);
    const order = allowedOrders.has(orderRaw) ? orderRaw : "votes";
    const limit = Math.min(Math.max(Number(req.query.limit || 40), 1), 80);

    const params = new URLSearchParams();
    params.set("hidebroken", "true");
    params.set("limit", String(limit));
    params.set("order", order);
    if (order !== "name" && order !== "random") {
      params.set("reverse", "true");
    }
    if (q) params.set("name", q);
    if (countryCode && countryCode !== "ALL") params.set("countrycode", countryCode);
    if (tag && tag !== "all") params.set("tag", tag);
    if (state) params.set("state", state);
    if (language) params.set("language", language);

    const cacheKey = `stations:${params.toString()}`;
    if (!fresh && order !== "random") {
      const cached = getCached<NormalizedStation[]>(cacheKey);
      if (cached) {
        res.json({ stations: cached, updatedAt: Date.now() });
        return;
      }
    }

    const raw = await fetchRadioBrowser<RawStation[]>(`/json/stations/search?${params.toString()}`);
    const stations = normalizeStations(raw, order);

    if (order !== "random") {
      setCached(cacheKey, stations, 2 * 60 * 1000);
    }
    res.json({ stations, updatedAt: Date.now() });
  } catch (err) {
    console.error("stations error:", err);
    res.status(502).json({ error: "Αδυναμία φόρτωσης σταθμών από τον κατάλογο." });
  }
});

// 4. Register station click count upstream
app.post("/api/station-click", async (req: Request, res: Response) => {
  try {
    const id = String(req.body?.id || "").trim();
    if (!/^[a-f0-9-]{8,64}$/i.test(id)) {
      res.status(400).json({ ok: false });
      return;
    }
    await fetchRadioBrowser(`/json/url/${encodeURIComponent(id)}`);
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

// 5. Real Live Stream Audio Proxy (enables CORS-free Web Audio EQ, VU meters & MediaRecorder!)
app.get("/api/stream", async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || "").trim();
  if (!rawUrl) {
    res.status(400).json({ error: "Λείπει το URL της ροής." });
    return;
  }

  let upstreamReq: http.ClientRequest | null = null;
  let upstreamRes: http.IncomingMessage | null = null;

  const cleanup = () => {
    try {
      upstreamRes?.destroy();
    } catch {
      // ignore
    }
    try {
      upstreamReq?.destroy();
    } catch {
      // ignore
    }
  };

  req.on("close", cleanup);

  try {
    const unwrapped = await unwrapPlaylistIfNeeded(rawUrl);
    const opened = await openValidatedStream(unwrapped, {
      "Icy-MetaData": "0",
    });
    upstreamReq = opened.req;
    upstreamRes = opened.res;

    const status = upstreamRes.statusCode || 502;
    if (status < 200 || status >= 300) {
      cleanup();
      res.status(502).json({ error: `Ο σταθμός επέστρεψε σφάλμα (${status}).` });
      return;
    }

    const contentType = String(upstreamRes.headers["content-type"] || "audio/mpeg").toLowerCase();
    if (contentType.includes("text/html") || contentType.includes("application/json")) {
      cleanup();
      res.status(502).json({ error: "Η διεύθυνση δεν περιέχει έγκυρη ροή ήχου." });
      return;
    }

    res.status(200);
    res.setHeader("Content-Type", contentType.includes("audio") || contentType.includes("ogg") || contentType.includes("aac") || contentType.includes("mpeg") ? contentType : "audio/mpeg");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Access-Control-Allow-Origin", "*");

    upstreamRes.on("error", () => {
      cleanup();
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });

    upstreamRes.pipe(res);
  } catch (err) {
    cleanup();
    const message = err instanceof Error ? err.message : "Σφάλμα σύνδεσης στη ροή ήχου.";
    if (!res.headersSent) {
      res.status(400).json({ error: message });
    } else {
      res.end();
    }
  }
});

// 6. Real ICY Metadata ("Now Playing") reader + Fast Parallel Fresh-Start Prober
interface IcyTrackPayload {
  title: string | null;
  stationName: string | null;
  bitrate: string | null;
  genre: string | null;
  ageSec: number | null;
  freshStart: boolean;
}

interface TrackSighting {
  normalized: string;
  raw: string;
  firstSeenAt: number;
  lastSeenAt: number;
  changedFromPrevious: boolean;
}

const trackSightings = new Map<string, TrackSighting>();
const MAX_TRACK_SIGHTINGS = 400;

function recordTrackSighting(
  rawUrl: string,
  title: string | null,
  stationName: string | null
): { ageSec: number | null; freshStart: boolean; meaningful: boolean } {
  const now = Date.now();
  if (!isMeaningfulTrackTitle(title, stationName)) {
    return { ageSec: null, freshStart: false, meaningful: false };
  }

  const norm = normalizeTrackTitle(title);
  const existing = trackSightings.get(rawUrl);

  if (!existing) {
    if (trackSightings.size >= MAX_TRACK_SIGHTINGS) {
      const oldestKey = trackSightings.keys().next().value;
      if (oldestKey) trackSightings.delete(oldestKey);
    }
    trackSightings.set(rawUrl, {
      normalized: norm,
      raw: String(title).trim(),
      firstSeenAt: now,
      lastSeenAt: now,
      changedFromPrevious: false,
    });
    return { ageSec: null, freshStart: false, meaningful: true };
  }

  if (existing.normalized !== norm) {
    trackSightings.set(rawUrl, {
      normalized: norm,
      raw: String(title).trim(),
      firstSeenAt: now,
      lastSeenAt: now,
      changedFromPrevious: true,
    });
    return { ageSec: 0, freshStart: true, meaningful: true };
  }

  existing.lastSeenAt = now;
  const ageSec = Math.max(0, Math.round((now - existing.firstSeenAt) / 1000));
  const freshStart = existing.changedFromPrevious && ageSec <= FRESH_START_WINDOW_SEC;
  return { ageSec, freshStart, meaningful: true };
}

async function readIcyNowPlaying(
  rawUrl: string,
  opts: {
    timeoutMs: number;
    cacheTtlMs: number;
    skipCache?: boolean;
    hintStationName?: string | null;
  }
): Promise<ProbeCandidateResult> {
  const startedAt = Date.now();
  const cacheKey = `icy:${rawUrl}`;

  if (!opts.skipCache) {
    const cached = getCached<IcyTrackPayload>(cacheKey);
    if (cached) {
      const hasTrack = isMeaningfulTrackTitle(
        cached.title,
        opts.hintStationName || cached.stationName
      );
      return {
        url: rawUrl,
        title: cached.title,
        stationName: cached.stationName,
        bitrate: cached.bitrate,
        genre: cached.genre,
        hasTrackInfo: hasTrack,
        freshStart: cached.freshStart,
        ageSec: cached.ageSec,
        reachable: true,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  let upstreamReq: http.ClientRequest | null = null;
  let upstreamRes: http.IncomingMessage | null = null;
  let settled = false;
  let hardTimer: ReturnType<typeof setTimeout> | null = null;

  return new Promise<ProbeCandidateResult>((resolve) => {
    const finish = (
      base: {
        title: string | null;
        stationName: string | null;
        bitrate: string | null;
        genre: string | null;
      },
      reachable: boolean
    ) => {
      if (settled) return;
      settled = true;
      if (hardTimer) {
        clearTimeout(hardTimer);
        hardTimer = null;
      }
      try {
        upstreamRes?.destroy();
      } catch {
        // ignore
      }
      try {
        upstreamReq?.destroy();
      } catch {
        // ignore
      }

      const sighting = recordTrackSighting(
        rawUrl,
        base.title,
        opts.hintStationName || base.stationName
      );
      const payload: IcyTrackPayload = {
        ...base,
        ageSec: sighting.ageSec,
        freshStart: sighting.freshStart,
      };
      if (reachable) {
        setCached(cacheKey, payload, opts.cacheTtlMs);
      }

      resolve({
        url: rawUrl,
        title: payload.title,
        stationName: payload.stationName,
        bitrate: payload.bitrate,
        genre: payload.genre,
        hasTrackInfo: sighting.meaningful,
        freshStart: sighting.freshStart,
        ageSec: sighting.ageSec,
        reachable,
        latencyMs: Date.now() - startedAt,
      });
    };

    hardTimer = setTimeout(() => {
      finish({ title: null, stationName: null, bitrate: null, genre: null }, false);
    }, opts.timeoutMs);

    void (async () => {
      try {
        const unwrapped = await unwrapPlaylistIfNeeded(rawUrl);
        if (settled) return;
        const opened = await openValidatedStream(unwrapped, {
          "Icy-MetaData": "1",
        });
        if (settled) {
          opened.res.destroy();
          opened.req.destroy();
          return;
        }
        upstreamReq = opened.req;
        upstreamRes = opened.res;

        const metaInt = Number(upstreamRes.headers["icy-metaint"] || 0);
        const stationName = upstreamRes.headers["icy-name"]
          ? String(upstreamRes.headers["icy-name"])
          : null;
        const bitrate = upstreamRes.headers["icy-br"] ? String(upstreamRes.headers["icy-br"]) : null;
        const genre = upstreamRes.headers["icy-genre"]
          ? String(upstreamRes.headers["icy-genre"])
          : null;

        if (!metaInt || metaInt <= 0 || metaInt > 131072) {
          finish({ title: null, stationName, bitrate, genre }, true);
          return;
        }

        let chunks: Buffer[] = [];
        let totalBytes = 0;

        upstreamRes.on("data", (chunk: Buffer) => {
          if (settled) return;
          chunks.push(chunk);
          totalBytes += chunk.length;

          if (totalBytes > metaInt + 1) {
            const merged = Buffer.concat(chunks);
            const metaLengthByte = merged[metaInt];
            const metaLength = metaLengthByte * 16;

            if (metaLength === 0) {
              finish({ title: null, stationName, bitrate, genre }, true);
              return;
            }

            if (merged.length >= metaInt + 1 + metaLength) {
              const metaBuffer = merged.subarray(metaInt + 1, metaInt + 1 + metaLength);
              const metaText = metaBuffer.toString("utf8").replace(/\0/g, "").trim();
              const cleanTitle = parseIcyStreamTitle(metaText);
              finish({ title: cleanTitle, stationName, bitrate, genre }, true);
              return;
            }
          }

          if (totalBytes > metaInt + 4200) {
            finish({ title: null, stationName, bitrate, genre }, true);
          }
        });

        upstreamRes.on("error", () => {
          finish({ title: null, stationName, bitrate, genre }, true);
        });

        upstreamRes.on("end", () => {
          finish({ title: null, stationName, bitrate, genre }, true);
        });
      } catch {
        finish({ title: null, stationName: null, bitrate: null, genre: null }, false);
      }
    })();
  });
}

app.get("/api/now-playing", async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || "").trim();
  if (!rawUrl || (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://"))) {
    res.status(400).json({ error: "Λείπει έγκυρο URL." });
    return;
  }

  const fresh = req.query.fresh === "1";
  const result = await readIcyNowPlaying(rawUrl, {
    timeoutMs: 6500,
    cacheTtlMs: fresh ? 3000 : 12000,
    skipCache: fresh,
  });

  res.json({
    title: result.title,
    stationName: result.stationName,
    bitrate: result.bitrate,
    genre: result.genre,
    ageSec: result.ageSec,
    freshStart: result.freshStart,
  });
});

// 6a. Real-time SSE ICY track watcher (detects song changes the exact millisecond upstream emits StreamTitle)
app.get("/api/track-watch", async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || "").trim();
  const hintStationName = String(req.query.name || "").trim().slice(0, 120) || null;
  if (!rawUrl || (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://"))) {
    res.status(400).json({ error: "Λείπει έγκυρο URL." });
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  let closed = false;
  let upstreamReq: http.ClientRequest | null = null;
  let upstreamRes: http.IncomingMessage | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;

  const sendEvent = (event: string, data: Record<string, unknown>) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (keepaliveTimer) {
      clearInterval(keepaliveTimer);
      keepaliveTimer = null;
    }
    try {
      upstreamRes?.destroy();
    } catch {
      // ignore
    }
    try {
      upstreamReq?.destroy();
    } catch {
      // ignore
    }
    if (!res.writableEnded) {
      res.end();
    }
  };

  req.on("close", cleanup);
  keepaliveTimer = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(": keepalive\n\n");
    }
  }, 15_000);

  try {
    const unwrapped = await unwrapPlaylistIfNeeded(rawUrl);
    if (closed) return;
    const opened = await openValidatedStream(unwrapped, {
      "Icy-MetaData": "1",
    });
    if (closed) {
      opened.res.destroy();
      opened.req.destroy();
      return;
    }
    upstreamReq = opened.req;
    upstreamRes = opened.res;

    const metaInt = Number(upstreamRes.headers["icy-metaint"] || 0);
    const stationName = upstreamRes.headers["icy-name"]
      ? String(upstreamRes.headers["icy-name"])
      : null;
    const bitrate = upstreamRes.headers["icy-br"] ? String(upstreamRes.headers["icy-br"]) : null;
    const genre = upstreamRes.headers["icy-genre"] ? String(upstreamRes.headers["icy-genre"]) : null;

    if (!metaInt || metaInt <= 0 || metaInt > 131072) {
      sendEvent("unsupported", { stationName, bitrate, genre });
      cleanup();
      return;
    }

    sendEvent("ready", { stationName, bitrate, genre, metaInt });

    const parser = createIcyFrameParser(metaInt, (title) => {
      const sighting = recordTrackSighting(rawUrl, title, hintStationName || stationName);
      setCached(
        `icy:${rawUrl}`,
        {
          title,
          stationName,
          bitrate,
          genre,
          ageSec: sighting.ageSec,
          freshStart: sighting.freshStart,
        },
        12_000
      );
      sendEvent("track", {
        title,
        stationName,
        bitrate,
        genre,
        ageSec: sighting.ageSec,
        freshStart: sighting.freshStart,
        ts: Date.now(),
      });
    });

    upstreamRes.on("data", (chunk: Buffer) => {
      if (closed) return;
      parser.push(chunk);
    });
    upstreamRes.on("error", () => {
      sendEvent("stream_end", { reason: "error" });
      cleanup();
    });
    upstreamRes.on("end", () => {
      sendEvent("stream_end", { reason: "end" });
      cleanup();
    });
  } catch {
    sendEvent("unsupported", { reason: "connect_failed" });
    cleanup();
  }
});

// 6b. Parallel fast probe to catch stations at the beginning of a song (or with live track info)
app.post("/api/probe-stations", async (req: Request, res: Response) => {
  const rawUrls: unknown = req.body?.urls;
  const stationNamesRaw: unknown = req.body?.stationNames;
  if (!Array.isArray(rawUrls) || rawUrls.length === 0) {
    res.status(400).json({ error: "Λείπει λίστα URLs." });
    return;
  }

  const stationNames: Record<string, string> = {};
  if (stationNamesRaw && typeof stationNamesRaw === "object" && !Array.isArray(stationNamesRaw)) {
    for (const [k, v] of Object.entries(stationNamesRaw as Record<string, unknown>)) {
      if (typeof v === "string") stationNames[k] = v.slice(0, 120);
    }
  }

  const urls = Array.from(
    new Set(
      rawUrls
        .map((u) => String(u || "").trim())
        .filter((u) => u.length <= 1000 && (u.startsWith("http://") || u.startsWith("https://")))
    )
  ).slice(0, 10);

  if (urls.length === 0) {
    res.json({ results: [], bestUrl: null, bestTitle: null, bestFreshStart: false });
    return;
  }

  const results = await Promise.all(
    urls.map((url) =>
      readIcyNowPlaying(url, {
        timeoutMs: 2200,
        cacheTtlMs: 4000,
        skipCache: false,
        hintStationName: stationNames[url] || null,
      })
    )
  );

  const best = selectBestProbeCandidate(results);
  res.json({
    results,
    bestUrl: best?.url ?? null,
    bestTitle: best?.title ?? null,
    bestFreshStart: best?.freshStart ?? false,
    bestAgeSec: best?.ageSec ?? null,
  });
});

// 7. AI Natural-Language Station Search (Greek & English) via Gemini Interactions API
interface AiSearchPlan {
  countrycode?: string;
  tag?: string;
  state?: string;
  name?: string;
  language?: string;
  fallbackTags?: string[];
  summaryGreek: string;
  suggestedQueryLabel: string;
  autoPlay?: boolean;
  startProgram?: boolean;
  intervalMin?: number;
  switchMode?: "interval" | "track";
}

app.post("/api/ai-search", async (req: Request, res: Response) => {
  const query = String(req.body?.query || "").trim().slice(0, 260);
  if (!query) {
    res.status(400).json({ error: "Γράψε τι σταθμό θέλεις να βρω." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: "Το AI δεν είναι διαθέσιμο αυτή τη στιγμή. Έλεγξε το κλειδί στο Settings > Secrets.",
    });
    return;
  }

  const aiSearchCacheKey = `ai-search:${normalizeAiSearchCacheKey(query)}`;
  const cachedSearch = getCached<{ query: string; plan: Record<string, unknown>; stations: NormalizedStation[] }>(
    aiSearchCacheKey
  );
  if (cachedSearch) {
    res.json({ ...cachedSearch, query });
    return;
  }

  const clientKey = extractClientQuotaKey(req.headers["x-forwarded-for"], req.socket.remoteAddress);
  const quota = aiQuotaGuard.consume("aiSearch", clientKey);
  if (!quota.allowed) {
    if (quota.retryAfterSec) {
      res.setHeader("Retry-After", String(quota.retryAfterSec));
    }
    res.status(429).json({ error: formatAiQuotaErrorEl(quota.reason) });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      store: false,
      system_instruction:
        "You are the radio curator for Global Spirit 75, a retro online radio receiver. " +
        "Translate the user's natural-language radio request (usually in Greek, sometimes English) into exact Radio Browser API search parameters. " +
        "Important mappings:\n" +
        "- 'έντεχνο' -> tag 'greek' or 'entehno', fallbackTags ['greek', 'folk', 'acoustic']\n" +
        "- 'λαϊκά' / 'ρεμπέτικα' -> tag 'greek', fallbackTags ['laika', 'rebetiko', 'folk']\n" +
        "- 'ελληνικά' -> language 'greek', countrycode 'GR', tag 'greek'\n" +
        "- Countries use ISO 3166-1 alpha-2 codes (GR, CY, US, GB, FR, DE, IT, ES, JP, BR, JM, IS, PT, TR, NL, CA, AU, AR, etc.).\n" +
        "- Cities go into 'state' in English (e.g. 'Thessaloniki', 'Athens', 'Crete', 'Tokyo', 'London', 'Paris', 'Berlin', 'New York', 'Rome', 'Istanbul').\n" +
        "- Genres in 'tag' MUST be lowercase English Radio Browser tags (jazz, rock, pop, classical, ambient, chillout, reggae, blues, funk, soul, electronic, house, techno, indie, folk, latin, bossa nova, news, talk, 80s, 90s, 70s, greek, etc.).\n" +
        "- Set 'startProgram' to true if the listener asks to build/start an automatic playlist, program, schedule, or rotating radio flow (e.g. 'κάνε αυτόματα πρόγραμμα', 'φτιάξε ροή', 'create a playlist/program', 'auto-DJ').\n" +
        "- Set 'autoPlay' to true if the listener asks to start playing immediately (e.g. 'ξεκίνα να παίζεις', 'παίξε αμέσως', 'start playing', 'play now') OR if 'startProgram' is true.\n" +
        "- Set 'intervalMin' ONLY if the listener explicitly specifies how often to switch stations in minutes (e.g. 'κάθε 10 λεπτά', 'every 20 min').\n" +
        "- Set 'switchMode' to 'interval' ONLY if the listener explicitly specifies a fixed timer in minutes (e.g. 'κάθε 15 λεπτά', 'με χρονόμετρο'); otherwise ALWAYS set 'switchMode' to 'track' (switch station when each song ends).\n" +
        "- Write 'summaryGreek' in warm, concise Greek (1 short sentence, like a friendly radio producer).\n" +
        "- Write 'suggestedQueryLabel' as a very short Greek title (e.g. 'Jazz · Τόκιο, Ιαπωνία' or 'Έντεχνο · Θεσσαλονίκη').",
      input: `Αίτημα ακροατή: ${query}`,
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            countrycode: { type: "string", description: "Optional ISO-2 country code e.g. GR, JP, US, GB" },
            tag: { type: "string", description: "Optional primary lowercase English genre tag" },
            state: { type: "string", description: "Optional city or region name in English" },
            name: { type: "string", description: "Optional station name keyword" },
            language: { type: "string", description: "Optional lowercase English language name" },
            fallbackTags: {
              type: "array",
              items: { type: "string" },
              description: "2-3 related English tags to broaden results if needed",
            },
            autoPlay: { type: "boolean", description: "True if user wants playback to start immediately" },
            startProgram: { type: "boolean", description: "True if user wants an automatic rotating program/playlist created and started" },
            intervalMin: { type: "number", description: "Optional explicit station rotation interval in minutes (1-180) only when requested by the user" },
            switchMode: { type: "string", enum: ["interval", "track"], description: "Default to 'track' (switch when each song ends). Use 'interval' only when the user explicitly requests a minute timer." },
            summaryGreek: { type: "string", description: "Friendly 1-sentence Greek summary of the search" },
            suggestedQueryLabel: { type: "string", description: "Short Greek heading for the results" },
          },
          required: ["summaryGreek", "suggestedQueryLabel"],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Δεν ελήφθη απάντηση από το AI." });
      return;
    }

    const plan = JSON.parse(jsonText) as AiSearchPlan;

    // Build cascading Radio Browser queries to guarantee real, live stations
    const attempts: Array<Record<string, string>> = [];

    const cleanCountry = (plan.countrycode || "").trim().toUpperCase();
    const cleanTag = (plan.tag || "").trim().toLowerCase();
    const cleanState = (plan.state || "").trim();
    const cleanName = (plan.name || "").trim();
    const cleanLang = (plan.language || "").trim().toLowerCase();
    const fallbacks = (plan.fallbackTags || []).map((t) => t.trim().toLowerCase()).filter(Boolean);

    // Attempt 1: Most specific
    const strict: Record<string, string> = {};
    if (cleanCountry) strict.countrycode = cleanCountry;
    if (cleanState) strict.state = cleanState;
    if (cleanTag) strict.tag = cleanTag;
    if (cleanName) strict.name = cleanName;
    if (cleanLang && !cleanCountry) strict.language = cleanLang;
    if (Object.keys(strict).length > 0) attempts.push(strict);

    // Attempt 2: Drop state/city if too strict
    if (cleanState && (cleanCountry || cleanTag)) {
      const noState: Record<string, string> = {};
      if (cleanCountry) noState.countrycode = cleanCountry;
      if (cleanTag) noState.tag = cleanTag;
      if (cleanName) noState.name = cleanName;
      attempts.push(noState);
    }

    // Attempt 3: Country + fallback tags
    if (cleanCountry && fallbacks.length > 0) {
      for (const ft of fallbacks.slice(0, 2)) {
        attempts.push({ countrycode: cleanCountry, tag: ft });
      }
    }

    // Attempt 4: Name + country or just state
    if (cleanState && cleanCountry) {
      attempts.push({ countrycode: cleanCountry, state: cleanState });
    }
    if (cleanName) {
      attempts.push({ name: cleanName });
    }

    // Attempt 5: Just country or just tag
    if (cleanCountry) attempts.push({ countrycode: cleanCountry });
    if (cleanTag) attempts.push({ tag: cleanTag });
    if (fallbacks[0]) attempts.push({ tag: fallbacks[0] });

    const collected: NormalizedStation[] = [];
    const seenIds = new Set<string>();

    for (const attempt of attempts) {
      if (collected.length >= 24) break;
      const params = new URLSearchParams({
        hidebroken: "true",
        limit: "35",
        order: "votes",
        reverse: "true",
        ...attempt,
      });
      try {
        const raw = await fetchRadioBrowser<RawStation[]>(`/json/stations/search?${params.toString()}`);
        const normalized = normalizeStations(raw);
        for (const st of normalized) {
          if (!seenIds.has(st.id)) {
            seenIds.add(st.id);
            collected.push(st);
          }
          if (collected.length >= 30) break;
        }
      } catch {
        // try next fallback attempt
      }
    }

    const intent = detectAiPlaybackIntent(query, {
      autoPlay: plan.autoPlay,
      startProgram: plan.startProgram,
      intervalMin: plan.intervalMin,
      switchMode: plan.switchMode,
    });

    const responsePayload = {
      query,
      plan: {
        countryCode: cleanCountry || undefined,
        tag: cleanTag || undefined,
        state: cleanState || undefined,
        language: cleanLang || undefined,
        summaryGreek: plan.summaryGreek,
        suggestedQueryLabel: plan.suggestedQueryLabel,
        autoPlay: intent.autoPlay,
        startProgram: intent.startProgram,
        intervalMin: intent.intervalMin,
        switchMode: intent.switchMode,
      },
      stations: collected,
    };

    if (collected.length > 0) {
      setCached(aiSearchCacheKey, responsePayload, AI_SEARCH_CACHE_TTL_MS);
    }

    res.json(responsePayload);
  } catch (err: unknown) {
    console.error("ai-search error:", err);
    const status = (err as { status?: number })?.status;
    if (status === 429) {
      res.status(429).json({
        error: "Το όριο κλήσεων AI εξαντλήθηκε προσωρινά. Δοκίμασε ξανά σε λίγο.",
      });
      return;
    }
    if (status === 403 || status === 400) {
      res.status(status).json({
        error: "Έλεγξε το API key στο μενού Settings > Secrets.",
      });
      return;
    }
    res.status(500).json({ error: "Παρουσιάστηκε σφάλμα κατά την έξυπνη αναζήτηση." });
  }
});

// 8. Bilingual Voice Audio Transcription fallback (for mobile browsers without Web Speech API)
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
]);

app.post(
  "/api/voice-transcribe",
  express.json({ limit: "6mb" }),
  async (req: Request, res: Response) => {
    const rawData = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64.trim() : "";
    const rawMime = typeof req.body?.mimeType === "string" ? req.body.mimeType.toLowerCase().split(";")[0].trim() : "audio/webm";
    const langHint = req.body?.lang === "en-US" ? "English" : "Greek or English";

    if (!rawData || rawData.length < 100) {
      res.status(400).json({ error: "Δεν καταγράφηκε ήχος. Δοκίμασε ξανά." });
      return;
    }

    if (rawData.length > 5_500_000) {
      res.status(413).json({ error: "Η ηχογράφηση είναι πολύ μεγάλη. Μίλησε πιο σύντομα." });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "Η φωνητική μεταγραφή δεν είναι διαθέσιμη αυτή τη στιγμή.",
      });
      return;
    }

    const clientKey = extractClientQuotaKey(req.headers["x-forwarded-for"], req.socket.remoteAddress);
    const quota = aiQuotaGuard.consume("voiceTranscribe", clientKey);
    if (!quota.allowed) {
      if (quota.retryAfterSec) {
        res.setHeader("Retry-After", String(quota.retryAfterSec));
      }
      res.status(429).json({ error: formatAiQuotaErrorEl(quota.reason) });
      return;
    }

    const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : "audio/webm";

    try {
      const interaction = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: rawData,
            mime_type: mimeType,
          },
          {
            type: "text",
            text: `Transcribe this short radio voice command in ${langHint}. Return only the spoken words, with no quotes or commentary.`,
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text || "").trim().replace(/^["«]|["»]$/g, "");
      if (!transcript) {
        res.status(200).json({ transcript: "" });
        return;
      }

      res.json({ transcript });
    } catch (err: unknown) {
      console.error("voice-transcribe error:", err);
      const status = (err as { status?: number })?.status;
      if (status === 403 || status === 400) {
        res.status(status).json({
          error: "Έλεγξε το API key στο μενού Settings > Secrets.",
        });
        return;
      }
      res.status(500).json({ error: "Αποτυχία αναγνώρισης φωνής. Δοκίμασε ξανά." });
    }
  }
);

// 8b. Cached AI auto-translation for scrolling subtitle bar (supports 12 world languages)
const translationCache = new Map<string, { text: string; expiresAt: number }>();
const TRANSLATION_CACHE_MAX = 500;
const TRANSLATION_TTL_MS = 6 * 60 * 60 * 1000;

async function translateTextCached(
  rawText: string,
  targetLangCode: string,
  clientKey: string = "unknown"
): Promise<{ translated: string; cached: boolean; fallback?: boolean; quotaReached?: boolean }> {
  const clean = rawText.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!clean) return { translated: "", cached: true };

  const target = getSubtitleLanguage(targetLangCode);
  const cacheKey = `${target.code}::${clean.toLowerCase()}`;
  const now = Date.now();
  const hit = translationCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return { translated: hit.text, cached: true };
  }

  if (!process.env.GEMINI_API_KEY) {
    return { translated: clean, cached: false, fallback: true };
  }

  const quota = aiQuotaGuard.consume("translate", clientKey);
  if (!quota.allowed) {
    return { translated: clean, cached: false, fallback: true, quotaReached: true };
  }

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      store: false,
      system_instruction:
        `You are a concise real-time radio subtitle translator. ` +
        `Translate the provided radio song title, broadcast line, or spoken phrase naturally into ${target.englishName} (${target.label}). ` +
        `If it is already in ${target.englishName}, keep it clean and natural in ${target.englishName}. ` +
        `Return ONLY the translated subtitle text with no quotes, markdown, or extra commentary. Preserve artist/brand names properly.`,
      input: clean,
      generation_config: {
        thinking_level: "low",
      },
    });

    const out = (interaction.output_text || "")
      .trim()
      .replace(/^["«“]|["»”]$/g, "")
      .trim();

    if (!out) {
      return { translated: clean, cached: false, fallback: true };
    }

    if (translationCache.size >= TRANSLATION_CACHE_MAX) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, { text: out, expiresAt: now + TRANSLATION_TTL_MS });
    return { translated: out, cached: false };
  } catch (err) {
    console.error("translateTextCached error:", err);
    return { translated: clean, cached: false, fallback: true };
  }
}

app.post("/api/translate", async (req: Request, res: Response) => {
  const body = (req.body || {}) as { text?: unknown; targetLang?: unknown };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const rawLang = typeof body.targetLang === "string" ? body.targetLang.toLowerCase().trim() : "el";
  const targetLang = ALLOWED_SUBTITLE_LANG_CODES.has(rawLang) ? rawLang : "el";

  if (!text) {
    res.json({ translated: "", cached: true });
    return;
  }

  const clientKey = extractClientQuotaKey(req.headers["x-forwarded-for"], req.socket.remoteAddress);
  const result = await translateTextCached(text, targetLang, clientKey);
  res.json({ ...result, targetLang });
});

// 8c. Live radio speech-to-subtitle transcription + AI translation (opt-in rolling snippet)
app.post(
  "/api/live-subtitle",
  express.json({ limit: "3mb" }),
  async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      audioBase64?: unknown;
      mimeType?: unknown;
      targetLang?: unknown;
    };
    const rawData = typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
    const rawMime = typeof body.mimeType === "string" ? body.mimeType.split(";")[0].trim() : "audio/webm";
    const rawLang = typeof body.targetLang === "string" ? body.targetLang.toLowerCase().trim() : "el";
    const targetLang = ALLOWED_SUBTITLE_LANG_CODES.has(rawLang) ? rawLang : "el";

    if (!rawData || rawData.length < 400) {
      res.json({ original: "", translated: "", targetLang });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.json({ original: "", translated: "", targetLang, fallback: true });
      return;
    }

    const clientKey = extractClientQuotaKey(req.headers["x-forwarded-for"], req.socket.remoteAddress);
    const quota = aiQuotaGuard.consume("liveSubtitle", clientKey);
    if (!quota.allowed) {
      res.json({ original: "", translated: "", targetLang, fallback: true, quotaReached: true });
      return;
    }

    const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : "audio/webm";
    try {
      const interaction = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: rawData,
            mime_type: mimeType,
          },
          {
            type: "text",
            text: "Transcribe any clear spoken words or sung lyrics from this short live radio clip (any language). Return ONLY the concise spoken line with no timestamps or commentary. If there is only instrumental music, jingles, or silence, return an empty response.",
          },
        ],
        store: false,
      });

      const original = (interaction.output_text || "")
        .trim()
        .replace(/^["«“]|["»”]$/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!original || original.length < 4 || /^\[?(music|instrumental|silence|noise|μουσική)\]?$/i.test(original)) {
        res.json({ original: "", translated: "", targetLang });
        return;
      }

      const translatedRes = await translateTextCached(original, targetLang, clientKey);
      res.json({
        original,
        translated: translatedRes.translated || original,
        targetLang,
        fallback: translatedRes.fallback,
        quotaReached: translatedRes.quotaReached,
      });
    } catch (err) {
      console.error("live-subtitle error:", err);
      res.json({ original: "", translated: "", targetLang, fallback: true });
    }
  }
);

// 9. Lightweight visitor country detection (reads proxy headers or public IP, never logs/stores IP)
app.get("/api/visitor-geo", async (req: Request, res: Response) => {
  const isValidIso2 = (val: string) =>
    /^[A-Z]{2}$/.test(val) && val !== "ZZ" && val !== "XX" && val !== "T1";

  const headerCandidates = [
    req.headers["x-appengine-country"],
    req.headers["cf-ipcountry"],
    req.headers["x-vercel-ip-country"],
    req.headers["fastly-geo-country"],
    req.headers["x-country-code"],
  ];

  for (const raw of headerCandidates) {
    const val = String(Array.isArray(raw) ? raw[0] : raw || "").trim().toUpperCase();
    if (isValidIso2(val)) {
      res.json({ countryCode: val, countryName: val, needsClientGeo: false });
      return;
    }
  }

  const xff = String(req.headers["x-forwarded-for"] || "");
  const ipCandidates = xff
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (req.socket.remoteAddress) {
    ipCandidates.push(req.socket.remoteAddress.trim());
  }

  const publicIp = ipCandidates.find((ip) => {
    const cleaned = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;
    return net.isIP(cleaned) !== 0 && !isPrivateIp(cleaned);
  });

  if (!publicIp) {
    res.json({ countryCode: "XX", countryName: "Άγνωστη", needsClientGeo: true });
    return;
  }

  const cleanIp = publicIp.toLowerCase().startsWith("::ffff:") ? publicIp.slice(7) : publicIp;
  const cacheKey = `geo:${cleanIp}`;
  const cached = getCached<{ countryCode: string; countryName: string }>(cacheKey);
  if (cached) {
    res.json({ ...cached, needsClientGeo: false });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(`https://get.geojs.io/v1/ip/country/${encodeURIComponent(cleanIp)}.json`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (response.ok) {
      const data = (await response.json()) as { country?: string; name?: string };
      const code = String(data.country || "").trim().toUpperCase();
      if (isValidIso2(code)) {
        const result = {
          countryCode: code,
          countryName: String(data.name || code).trim().slice(0, 64) || code,
        };
        setCached(cacheKey, result, 60 * 60 * 1000);
        res.json({ ...result, needsClientGeo: false });
        return;
      }
    }
  } catch {
    clearTimeout(timer);
  }

  res.json({ countryCode: "XX", countryName: "Άγνωστη", needsClientGeo: true });
});

// 10. Built-in Free Visitor Stats & Live Presence (replaces Firebase/Firestore with 0 external dependencies)
interface PersistedVisitorStats {
  totalVisits: number;
  countries: Record<string, { countryCode: string; countryName: string; visits: number }>;
}

interface ServerPresenceEntry {
  sessionId: string;
  countryCode: string;
  countryName: string;
  lastSeenMs: number;
}

const VISITOR_STATS_FILE = path.resolve(
  process.cwd(),
  process.env.VISITOR_STATS_FILE || path.join("data", "visitor-stats.json")
);
const PRESENCE_ACTIVE_WINDOW_MS = 5 * 60 * 1000;
const presenceMap = new Map<string, ServerPresenceEntry>();
let persistedStats: PersistedVisitorStats = { totalVisits: 0, countries: {} };
let statsFlushTimer: ReturnType<typeof setTimeout> | null = null;

function loadPersistedVisitorStats(): void {
  try {
    if (!fs.existsSync(VISITOR_STATS_FILE)) return;
    const raw = fs.readFileSync(VISITOR_STATS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedVisitorStats>;
    const totalVisits = Number(parsed.totalVisits || 0);
    persistedStats = {
      totalVisits: Number.isFinite(totalVisits) && totalVisits >= 0 ? Math.floor(totalVisits) : 0,
      countries: parsed.countries && typeof parsed.countries === "object" ? parsed.countries : {},
    };
  } catch (err) {
    console.warn("Could not load visitor stats file, starting fresh:", err);
  }
}

function scheduleVisitorStatsFlush(): void {
  if (statsFlushTimer) return;
  statsFlushTimer = setTimeout(() => {
    statsFlushTimer = null;
    try {
      fs.mkdirSync(path.dirname(VISITOR_STATS_FILE), { recursive: true });
      fs.writeFileSync(VISITOR_STATS_FILE, JSON.stringify(persistedStats, null, 2), "utf8");
    } catch (err) {
      console.warn("Could not persist visitor stats:", err);
    }
  }, 1500);
}

function sanitizeStatsCountry(rawCode: unknown, rawName: unknown): { countryCode: string; countryName: string } {
  const codeRaw = String(rawCode || "").trim().toUpperCase();
  const countryCode = /^[A-Z]{2}$/.test(codeRaw) && codeRaw !== "ZZ" && codeRaw !== "T1" ? codeRaw : "XX";
  const nameRaw = String(rawName || "").trim().slice(0, 64);
  const countryName = nameRaw || (countryCode === "XX" ? "Άλλη / Άγνωστη" : countryCode);
  return { countryCode, countryName };
}

function sanitizeStatsSessionId(raw: unknown): string | null {
  const cleaned = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned.length >= 8 && cleaned.length <= 64 ? cleaned : null;
}

function pruneStalePresence(nowMs: number): ServerPresenceEntry[] {
  const active: ServerPresenceEntry[] = [];
  for (const [id, entry] of presenceMap.entries()) {
    if (nowMs - entry.lastSeenMs > PRESENCE_ACTIVE_WINDOW_MS) {
      presenceMap.delete(id);
    } else {
      active.push(entry);
    }
  }
  return active;
}

loadPersistedVisitorStats();

app.get("/api/visitor-stats", (_req: Request, res: Response) => {
  const nowMs = Date.now();
  const presenceEntries = pruneStalePresence(nowMs)
    .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
    .slice(0, 100);

  const countries = Object.values(persistedStats.countries)
    .filter((c) => c && c.visits >= 1)
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 30);

  res.json({
    totalVisits: persistedStats.totalVisits,
    countries,
    presenceEntries,
    serverNow: nowMs,
  });
});

app.post("/api/visitor-stats/visit", (req: Request, res: Response) => {
  const { countryCode, countryName } = sanitizeStatsCountry(req.body?.countryCode, req.body?.countryName);
  persistedStats.totalVisits += 1;

  const existing = persistedStats.countries[countryCode];
  if (existing) {
    existing.visits += 1;
    if (countryName && countryName !== countryCode) {
      existing.countryName = countryName;
    }
  } else {
    persistedStats.countries[countryCode] = {
      countryCode,
      countryName,
      visits: 1,
    };
  }

  scheduleVisitorStatsFlush();
  res.json({ ok: true, totalVisits: persistedStats.totalVisits });
});

app.post("/api/visitor-stats/heartbeat", (req: Request, res: Response) => {
  const sessionId = sanitizeStatsSessionId(req.body?.sessionId);
  if (!sessionId) {
    res.status(400).json({ ok: false });
    return;
  }
  const { countryCode, countryName } = sanitizeStatsCountry(req.body?.countryCode, req.body?.countryName);
  if (presenceMap.size >= 5000 && !presenceMap.has(sessionId)) {
    const oldestKey = presenceMap.keys().next().value;
    if (oldestKey) presenceMap.delete(oldestKey);
  }
  presenceMap.set(sessionId, {
    sessionId,
    countryCode,
    countryName,
    lastSeenMs: Date.now(),
  });
  res.json({ ok: true });
});

app.post("/api/visitor-stats/leave", express.text({ type: "*/*", limit: "8kb" }), (req: Request, res: Response) => {
  let rawSessionId: unknown = req.body?.sessionId;
  if (!rawSessionId && typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body) as { sessionId?: unknown };
      rawSessionId = parsed?.sessionId;
    } catch {
      rawSessionId = undefined;
    }
  }
  const sessionId = sanitizeStatsSessionId(rawSessionId);
  if (sessionId) {
    presenceMap.delete(sessionId);
  }
  res.json({ ok: true });
});

// Mount Vite in dev or static build in prod
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Global Spirit 75 server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

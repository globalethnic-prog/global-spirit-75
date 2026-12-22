export const MIN_TRACK_DWELL_MS = 12_000;
export const FRESH_START_WINDOW_SEC = 45;
export const DEFAULT_NO_META_FALLBACK_SEC = 240; // 4 minutes if a station provides no ICY track metadata
export const NO_META_GRACE_MS = 25_000; // Wait 25s before displaying fallback timer
export const PRELOAD_MAX_AGE_MS = 90_000; // Max freshness window for a pre-probed next station

const JUNK_TITLE_PATTERNS = [
  /^-+$/,
  /^n\/?a$/i,
  /^unknown(?:\s*-\s*unknown)?$/i,
  /^live(?:\s+stream|\s+radio|\s+broadcast)?$/i,
  /^on\s*air$/i,
  /^streaming$/i,
  /^auto\s*dj$/i,
  /^commercial(?:s)?$/i,
  /^advert(?:isement|s)?$/i,
  /^jingle$/i,
  /^promo$/i,
  /^spot$/i,
  /^station\s+id$/i,
  /^untitled$/i,
  /^διαφημισ/i,
  /^συνδεση$/i,
  /^ζωντανα$/i,
  /^https?:\/\//i,
];

export function normalizeTrackTitle(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw)
    .replace(/\0/g, "")
    .replace(/\s+(?:on|via|@)\s+[a-z0-9.-]+\.[a-z]{2,}\b.*$/i, "")
    .replace(/\s+[-–—|•·]\s*[^-–—|•·]*\b(?:walmradio|radio\.com|streamtheworld|zeno\.fm|shoutcast|icecast|live\s*365)\b.*$/i, "")
    .replace(/\s*\[(?:hd|hq|aac|mp3|live|promo)\]\s*/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—|•·:]+|[\s\-–—|•·:]+$/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Parse ICY metadata `StreamTitle='...';` safely, preserving internal apostrophes
 * such as "Isn't She Lovely" or "Don't Stop Believin'".
 */
export function parseIcyStreamTitle(metaText: string | null | undefined): string | null {
  if (!metaText) return null;
  const cleaned = String(metaText).replace(/\0/g, "").trim();
  if (!cleaned) return null;

  const match =
    cleaned.match(/StreamTitle='([\s\S]*?)';(?:\s*[A-Za-z][A-Za-z0-9]*=|$)/i) ||
    cleaned.match(/StreamTitle='([\s\S]*?)'\s*$/i) ||
    cleaned.match(/StreamTitle='([^']*)'/i);

  if (!match) return null;
  const rawTitle = match[1].trim();
  return rawTitle.length > 0 && rawTitle !== "-" ? rawTitle : null;
}

export function isMeaningfulTrackTitle(
  raw: string | null | undefined,
  stationName?: string | null
): boolean {
  const norm = normalizeTrackTitle(raw);
  if (norm.length < 3) return false;
  const normPlain = norm.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (JUNK_TITLE_PATTERNS.some((re) => re.test(normPlain))) return false;

  // Reject echo placeholders like "ANTENA 1 - ANTENA 1" or "Radio X | Radio X"
  const parts = normPlain.split(/\s*[-–—|]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => p === parts[0])) {
    return false;
  }

  if (stationName) {
    const normStation = normalizeTrackTitle(stationName)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (normStation.length >= 3) {
      if (normPlain === normStation) return false;
      // Reject titles where the unique text is just a prefix/brand of the station name
      // (e.g. "antena 1" or "antena 1 - antena 1" from "Antena 1 São Paulo, SP ...")
      const uniquePart = parts.length > 0 ? parts[0] : normPlain;
      if (
        uniquePart.length >= 3 &&
        (parts.length === 1 || parts.every((p) => p === uniquePart)) &&
        normStation.startsWith(uniquePart)
      ) {
        return false;
      }
      // Also catch "ANTENA 1 - ANTENA 1" when the station name starts with that brand
      if (parts.length === 2 && parts[0] === parts[1] && normStation.includes(parts[0])) {
        return false;
      }
    }
  }
  return true;
}

export interface TrackDetectorState {
  stationId: string;
  stationStartedAt: number;
  baselineNorm: string | null;
  baselineRaw: string | null;
  lastMeaningfulAt: number | null;
  triggered: boolean;
}

export function createTrackDetectorState(
  stationId: string,
  nowMs: number,
  initialTitle?: string | null,
  stationName?: string | null
): TrackDetectorState {
  const validInitial = isMeaningfulTrackTitle(initialTitle, stationName);
  return {
    stationId,
    stationStartedAt: nowMs,
    baselineNorm: validInitial ? normalizeTrackTitle(initialTitle) : null,
    baselineRaw: validInitial ? String(initialTitle).trim() : null,
    lastMeaningfulAt: validInitial ? nowMs : null,
    triggered: false,
  };
}

export interface TrackCheckResult {
  nextState: TrackDetectorState;
  shouldSwitch: boolean;
  previousTitle: string | null;
  newTitle: string | null;
}

/**
 * Pure state machine deciding whether the currently playing radio track has ended
 * and a new track has begun on the same station.
 */
export function evaluateTrackChange(
  state: TrackDetectorState,
  stationId: string,
  incomingTitle: string | null | undefined,
  nowMs: number,
  stationName?: string | null,
  minDwellMs = MIN_TRACK_DWELL_MS
): TrackCheckResult {
  // Reset cleanly if station changed
  if (state.stationId !== stationId) {
    const reset = createTrackDetectorState(stationId, nowMs, incomingTitle, stationName);
    return {
      nextState: reset,
      shouldSwitch: false,
      previousTitle: null,
      newTitle: reset.baselineRaw,
    };
  }

  if (state.triggered) {
    return { nextState: state, shouldSwitch: false, previousTitle: state.baselineRaw, newTitle: null };
  }

  if (!isMeaningfulTrackTitle(incomingTitle, stationName)) {
    return { nextState: state, shouldSwitch: false, previousTitle: state.baselineRaw, newTitle: null };
  }

  const norm = normalizeTrackTitle(incomingTitle);
  const raw = String(incomingTitle).trim();

  // First meaningful title captured for this station becomes the baseline
  if (!state.baselineNorm) {
    return {
      nextState: {
        ...state,
        baselineNorm: norm,
        baselineRaw: raw,
        lastMeaningfulAt: nowMs,
      },
      shouldSwitch: false,
      previousTitle: null,
      newTitle: raw,
    };
  }

  // Same track still playing
  if (norm === state.baselineNorm) {
    return {
      nextState: {
        ...state,
        lastMeaningfulAt: nowMs,
      },
      shouldSwitch: false,
      previousTitle: state.baselineRaw,
      newTitle: raw,
    };
  }

  // Different track arrived! Guard against stale metadata updates right after tuning in.
  if (nowMs - state.stationStartedAt < minDwellMs) {
    return {
      nextState: {
        ...state,
        baselineNorm: norm,
        baselineRaw: raw,
        lastMeaningfulAt: nowMs,
      },
      shouldSwitch: false,
      previousTitle: state.baselineRaw,
      newTitle: raw,
    };
  }

  // Real song end detected -> switch to next station!
  return {
    nextState: {
      ...state,
      triggered: true,
      lastMeaningfulAt: nowMs,
    },
    shouldSwitch: true,
    previousTitle: state.baselineRaw,
    newTitle: raw,
  };
}

export interface ProbeCandidateResult {
  url: string;
  title: string | null;
  stationName: string | null;
  bitrate: string | null;
  genre: string | null;
  hasTrackInfo: boolean;
  freshStart: boolean;
  ageSec: number | null;
  reachable: boolean;
  latencyMs: number;
}

/**
 * Ranks probed radio stations so Auto-DJ jumps first to a station where a song
 * JUST started, second to any station exposing live ICY track metadata,
 * and third to any reachable low-latency stream.
 */
export function selectBestProbeCandidate(
  results: ProbeCandidateResult[]
): ProbeCandidateResult | null {
  if (!results.length) return null;

  const sorted = [...results].sort((a, b) => {
    const tier = (x: ProbeCandidateResult): number => {
      if (x.freshStart && x.hasTrackInfo) return 3;
      if (x.hasTrackInfo) return 2;
      if (x.reachable) return 1;
      return 0;
    };

    const ta = tier(a);
    const tb = tier(b);
    if (ta !== tb) return tb - ta;

    if (ta === 3) {
      const aa = a.ageSec ?? Number.MAX_SAFE_INTEGER;
      const ab = b.ageSec ?? Number.MAX_SAFE_INTEGER;
      if (aa !== ab) return aa - ab;
    }

    return a.latencyMs - b.latencyMs;
  });

  const best = sorted[0];
  if (!best || (!best.hasTrackInfo && !best.reachable)) return null;
  return best;
}

/**
 * Pick up to `maxCount` upcoming candidates from `pool`, skipping current station
 * and recently played station IDs whenever enough alternatives exist.
 */
export function pickProbeUrls<T extends { id: string; urlResolved: string; hls?: boolean }>(
  pool: T[],
  startIndex: number,
  currentStationId: string | null,
  recentIds: string[],
  maxCount = 8
): T[] {
  if (pool.length === 0) return [];
  const recentSet = new Set(recentIds);
  const nonHls = pool.filter((s) => !s.hls);
  const source = nonHls.length > 0 ? nonHls : pool;

  const ordered: T[] = [];
  for (let i = 0; i < source.length; i++) {
    ordered.push(source[(startIndex + i) % source.length]);
  }

  const fresh = ordered.filter((s) => s.id !== currentStationId && !recentSet.has(s.id));
  if (fresh.length >= Math.min(3, source.length)) {
    return fresh.slice(0, maxCount);
  }

  const excludingCurrent = ordered.filter((s) => s.id !== currentStationId);
  return (excludingCurrent.length > 0 ? excludingCurrent : ordered).slice(0, maxCount);
}

/**
 * Pure constant-memory ICY metadata stream parser.
 * Feed arbitrary Uint8Array / Buffer chunks from an `Icy-MetaData: 1` response;
 * emits a cleaned title via `onTitle` the instant a new metadata block completes.
 */
export function createIcyFrameParser(
  metaInt: number,
  onTitle: (title: string) => void
): { push: (chunk: Uint8Array) => void } {
  let remainingAudio = metaInt;
  let waitingForLength = false;
  let metaRemaining = 0;
  let metaChunks: Uint8Array[] = [];
  let lastNorm = "";

  const decoder = new TextDecoder("utf-8");

  return {
    push(chunk: Uint8Array) {
      let offset = 0;
      while (offset < chunk.length) {
        if (remainingAudio > 0) {
          const skip = Math.min(remainingAudio, chunk.length - offset);
          remainingAudio -= skip;
          offset += skip;
          if (remainingAudio === 0) {
            waitingForLength = true;
          }
          continue;
        }

        if (waitingForLength) {
          const metaLenByte = chunk[offset++];
          waitingForLength = false;
          const metaLen = metaLenByte * 16;
          if (metaLen === 0) {
            remainingAudio = metaInt;
          } else {
            metaRemaining = metaLen;
            metaChunks = [];
          }
          continue;
        }

        if (metaRemaining > 0) {
          const take = Math.min(metaRemaining, chunk.length - offset);
          metaChunks.push(chunk.subarray(offset, offset + take));
          offset += take;
          metaRemaining -= take;

          if (metaRemaining === 0) {
            let total = 0;
            for (const c of metaChunks) total += c.length;
            const merged = new Uint8Array(total);
            let pos = 0;
            for (const c of metaChunks) {
              merged.set(c, pos);
              pos += c.length;
            }
            metaChunks = [];
            remainingAudio = metaInt;

            const rawMeta = decoder.decode(merged).replace(/\0/g, "").trim();
            const parsed = parseIcyStreamTitle(rawMeta);
            if (parsed) {
              const norm = normalizeTrackTitle(parsed);
              if (norm && norm !== lastNorm) {
                lastNorm = norm;
                onTitle(parsed);
              }
            }
          }
        }
      }
    },
  };
}

export function isPreloadCandidateValid(
  preloaded: {
    station: { id: string };
    probedAt: number;
    poolKey: string;
  } | null,
  expectedPoolKey: string,
  currentStationId: string | null,
  nowMs: number,
  maxAgeMs = PRELOAD_MAX_AGE_MS
): boolean {
  if (!preloaded) return false;
  if (preloaded.poolKey !== expectedPoolKey) return false;
  if (currentStationId && preloaded.station.id === currentStationId) return false;
  if (nowMs - preloaded.probedAt > maxAgeMs) return false;
  return true;
}


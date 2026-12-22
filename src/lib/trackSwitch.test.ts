import test from "node:test";
import assert from "node:assert/strict";
import {
  createIcyFrameParser,
  createTrackDetectorState,
  evaluateTrackChange,
  isMeaningfulTrackTitle,
  isPreloadCandidateValid,
  normalizeTrackTitle,
  parseIcyStreamTitle,
  pickProbeUrls,
  selectBestProbeCandidate,
  type ProbeCandidateResult,
} from "./trackSwitch";

test("normalizeTrackTitle trims punctuation, promo suffixes, and quality tags", () => {
  assert.equal(normalizeTrackTitle("  -  Pink Floyd - Time  | "), "pink floyd - time");
  assert.equal(
    normalizeTrackTitle("Isn't She Lovely - Stevie Wonder [HD] - Classic Vinyl on walmradio.com"),
    "isn't she lovely - stevie wonder - classic vinyl"
  );
  assert.equal(
    normalizeTrackTitle("Isn't She Lovely - Stevie Wonder"),
    normalizeTrackTitle("Isn't She Lovely - Stevie Wonder [HD]")
  );
});

test("parseIcyStreamTitle preserves apostrophes inside song titles", () => {
  assert.equal(
    parseIcyStreamTitle("StreamTitle='Isn't She Lovely - Stevie Wonder';StreamUrl='';"),
    "Isn't She Lovely - Stevie Wonder"
  );
  assert.equal(
    parseIcyStreamTitle("StreamTitle='Don't Stop Believin'';StreamUrl='https://example.com';"),
    "Don't Stop Believin'"
  );
  assert.equal(parseIcyStreamTitle("StreamTitle='I'm Yours - Jason Mraz';"), "I'm Yours - Jason Mraz");
  assert.equal(parseIcyStreamTitle("StreamTitle='Can't Help Falling';"), "Can't Help Falling");
  assert.equal(parseIcyStreamTitle("StreamTitle='Let's Groove'"), "Let's Groove");
  assert.equal(parseIcyStreamTitle("StreamTitle='';StreamUrl='';"), null);
  assert.equal(parseIcyStreamTitle("StreamTitle='-';"), null);
  assert.equal(parseIcyStreamTitle(""), null);
});

test("isMeaningfulTrackTitle rejects junk and station-name echoes", () => {
  assert.equal(isMeaningfulTrackTitle("", "Radio X"), false);
  assert.equal(isMeaningfulTrackTitle("ON AIR", "Radio X"), false);
  assert.equal(isMeaningfulTrackTitle("Commercials", "Radio X"), false);
  assert.equal(isMeaningfulTrackTitle("Radio X", "Radio X"), false);
  assert.equal(
    isMeaningfulTrackTitle("ANTENA 1 - ANTENA 1", "Antena 1 São Paulo, SP (ZYD823 94,7 MHz FM)"),
    false
  );
  assert.equal(isMeaningfulTrackTitle("Διαφημίσεις", "Best Radio"), false);
  assert.equal(isMeaningfulTrackTitle("Miles Davis - So What", "Jazz FM"), true);
});

test("evaluateTrackChange captures baseline then switches when a new track arrives after dwell", () => {
  const s0 = createTrackDetectorState("st1", 1000, null, "Jazz FM");

  // First meaningful title becomes baseline
  const r1 = evaluateTrackChange(s0, "st1", "Miles Davis - So What", 4000, "Jazz FM");
  assert.equal(r1.shouldSwitch, false);
  assert.equal(r1.nextState.baselineRaw, "Miles Davis - So What");

  // Same track still playing -> no switch
  const r2 = evaluateTrackChange(r1.nextState, "st1", "Miles Davis - So What", 30_000, "Jazz FM");
  assert.equal(r2.shouldSwitch, false);

  // Junk title -> ignored, baseline preserved
  const r3 = evaluateTrackChange(r2.nextState, "st1", "Live Stream", 40_000, "Jazz FM");
  assert.equal(r3.shouldSwitch, false);

  // New song after dwell window -> SWITCH!
  const r4 = evaluateTrackChange(
    r3.nextState,
    "st1",
    "John Coltrane - Blue Train",
    45_000,
    "Jazz FM"
  );
  assert.equal(r4.shouldSwitch, true);
  assert.equal(r4.previousTitle, "Miles Davis - So What");
  assert.equal(r4.newTitle, "John Coltrane - Blue Train");

  // Subsequent poll after trigger does not double-trigger
  const r5 = evaluateTrackChange(r4.nextState, "st1", "Bill Evans - Waltz", 50_000, "Jazz FM");
  assert.equal(r5.shouldSwitch, false);
});

test("evaluateTrackChange updates baseline instead of skipping during initial dwell window", () => {
  const s0 = createTrackDetectorState("st1", 1000, "Old Track", "Rock FM");
  const r1 = evaluateTrackChange(s0, "st1", "Fresh Track", 8000, "Rock FM");
  assert.equal(r1.shouldSwitch, false);
  assert.equal(r1.nextState.baselineRaw, "Fresh Track");
});

test("selectBestProbeCandidate prioritizes fresh-start songs with smallest ageSec", () => {
  const candidates: ProbeCandidateResult[] = [
    {
      url: "https://a.example/stream",
      title: "Track A",
      stationName: "A",
      bitrate: "128",
      genre: "rock",
      hasTrackInfo: true,
      freshStart: false,
      ageSec: 120,
      reachable: true,
      latencyMs: 100,
    },
    {
      url: "https://b.example/stream",
      title: "Track B",
      stationName: "B",
      bitrate: "128",
      genre: "rock",
      hasTrackInfo: true,
      freshStart: true,
      ageSec: 18,
      reachable: true,
      latencyMs: 320,
    },
    {
      url: "https://c.example/stream",
      title: "Track C",
      stationName: "C",
      bitrate: "128",
      genre: "rock",
      hasTrackInfo: true,
      freshStart: true,
      ageSec: 6,
      reachable: true,
      latencyMs: 410,
    },
    {
      url: "https://d.example/stream",
      title: null,
      stationName: "D",
      bitrate: "128",
      genre: "rock",
      hasTrackInfo: false,
      freshStart: false,
      ageSec: null,
      reachable: true,
      latencyMs: 50,
    },
  ];

  const best = selectBestProbeCandidate(candidates);
  assert.equal(best?.url, "https://c.example/stream");
});

test("pickProbeUrls skips current station and recently played stations", () => {
  const pool = [
    { id: "1", urlResolved: "https://1" },
    { id: "2", urlResolved: "https://2" },
    { id: "3", urlResolved: "https://3" },
    { id: "4", urlResolved: "https://4" },
    { id: "5", urlResolved: "https://5" },
  ];
  const picked = pickProbeUrls(pool, 0, "1", ["2"], 3);
  assert.deepEqual(
    picked.map((s) => s.id),
    ["3", "4", "5"]
  );
});

function buildIcyFrame(metaInt: number, streamTitle: string | null): Uint8Array {
  const audio = new Uint8Array(metaInt).fill(0x55);
  if (!streamTitle) {
    const out = new Uint8Array(metaInt + 1);
    out.set(audio, 0);
    out[metaInt] = 0;
    return out;
  }
  const encoded = new TextEncoder().encode(`StreamTitle='${streamTitle}';`);
  const blocks = Math.ceil(encoded.length / 16);
  const padded = new Uint8Array(blocks * 16);
  padded.set(encoded, 0);
  const out = new Uint8Array(metaInt + 1 + padded.length);
  out.set(audio, 0);
  out[metaInt] = blocks;
  out.set(padded, metaInt + 1);
  return out;
}

test("createIcyFrameParser handles split chunks, empty blocks, apostrophes, and dedupes consecutive frames", () => {
  const seen: string[] = [];
  const parser = createIcyFrameParser(8, (title) => seen.push(title));

  const f1 = buildIcyFrame(8, "Isn't She Lovely - Stevie Wonder");
  const f2 = buildIcyFrame(8, null); // empty meta frame
  const f3 = buildIcyFrame(8, "Isn't She Lovely - Stevie Wonder"); // duplicate
  const f4 = buildIcyFrame(8, "Miles Davis - So What"); // new track

  const stream = new Uint8Array(f1.length + f2.length + f3.length + f4.length);
  let pos = 0;
  for (const part of [f1, f2, f3, f4]) {
    stream.set(part, pos);
    pos += part.length;
  }

  // Feed in tiny 3-byte chunks to split across audio, length byte, and metadata
  for (let i = 0; i < stream.length; i += 3) {
    parser.push(stream.subarray(i, Math.min(i + 3, stream.length)));
  }

  assert.deepEqual(seen, [
    "Isn't She Lovely - Stevie Wonder",
    "Miles Davis - So What",
  ]);
});

test("isPreloadCandidateValid checks pool match, distinct station, and freshness", () => {
  const base = { station: { id: "st2" }, probedAt: 1000, poolKey: "tag:jazz|cc:ALL" };
  assert.equal(isPreloadCandidateValid(base, "tag:jazz|cc:ALL", "st1", 20_000, 90_000), true);
  assert.equal(isPreloadCandidateValid(base, "tag:rock|cc:ALL", "st1", 20_000, 90_000), false);
  assert.equal(isPreloadCandidateValid(base, "tag:jazz|cc:ALL", "st2", 20_000, 90_000), false);
  assert.equal(isPreloadCandidateValid(base, "tag:jazz|cc:ALL", "st1", 95_000, 90_000), false);
  assert.equal(isPreloadCandidateValid(null, "tag:jazz|cc:ALL", "st1", 20_000, 90_000), false);
});


import test from "node:test";
import assert from "node:assert/strict";
import { detectAiPlaybackIntent } from "./aiIntent";

test("detects user's exact Greek rock auto-program + immediate play request", () => {
  const res = detectAiPlaybackIntent(
    "κανε αυτοματα προγραμμα αναπαραγωγης με σταθμούς απο όλο τον κόσμο και βρες ροκ μουσική ξεκινα να παιζεις αμέσως"
  );
  assert.equal(res.startProgram, true);
  assert.equal(res.autoPlay, true);
  assert.equal(res.switchMode, "track");
});

test("detects explicit rotation interval in Greek and English", () => {
  const el = detectAiPlaybackIntent("φτιαξε προγραμμα jazz με αλλαγη καθε 10 λεπτα");
  assert.equal(el.startProgram, true);
  assert.equal(el.intervalMin, 10);
  assert.equal(el.switchMode, "interval");

  const en = detectAiPlaybackIntent("create a rock playlist rotating every 25 minutes and start playing");
  assert.equal(en.startProgram, true);
  assert.equal(en.autoPlay, true);
  assert.equal(en.intervalMin, 25);
  assert.equal(en.switchMode, "interval");
});

test("detects plain search without autoplay or program", () => {
  const res = detectAiPlaybackIntent("σταθμοί jazz από Τόκιο");
  assert.equal(res.startProgram, false);
  assert.equal(res.autoPlay, false);
});

test("respects model hints and defaults to track mode without explicit user timer", () => {
  const res = detectAiPlaybackIntent("ροκ βραδιά", {
    autoPlay: true,
    startProgram: true,
    intervalMin: 20,
  });
  assert.equal(res.startProgram, true);
  assert.equal(res.autoPlay, true);
  assert.equal(res.intervalMin, 20);
  assert.equal(res.switchMode, "track");
});

test("detects song-end track switching mode in Greek and English", () => {
  const el = detectAiPlaybackIntent("φτιαξε προγραμμα rock και αλλαζε σταθμο οταν τελειωσει το τραγουδι");
  assert.equal(el.startProgram, true);
  assert.equal(el.autoPlay, true);
  assert.equal(el.switchMode, "track");

  const en = detectAiPlaybackIntent("play jazz and switch station when the song ends");
  assert.equal(en.startProgram, true);
  assert.equal(en.autoPlay, true);
  assert.equal(en.switchMode, "track");
});

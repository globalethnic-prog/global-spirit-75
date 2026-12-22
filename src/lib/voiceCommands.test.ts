import test from "node:test";
import assert from "node:assert/strict";
import { detectLanguage, normalizeVoiceText, parseVoiceCommand } from "./voiceCommands";

test("normalizeVoiceText strips Greek tonos and punctuation", () => {
  assert.equal(normalizeVoiceText("Βάλε, τζάζ από την Ιαπωνία!"), "βαλε τζαζ απο την ιαπωνια");
  assert.equal(normalizeVoiceText("Play, Jazz from Tokyo?"), "play jazz from tokyo");
});

test("detectLanguage identifies Greek vs English commands", () => {
  assert.equal(detectLanguage("Βάλε jazz από Ιαπωνία"), "el");
  assert.equal(detectLanguage("Play Greek music from Athens"), "en");
  assert.equal(detectLanguage("123", "en-US"), "en");
});

test("parses Greek playback & volume commands", () => {
  assert.equal(parseVoiceCommand("παύση").action, "pause");
  assert.equal(parseVoiceCommand("σταμάτα").action, "pause");
  assert.equal(parseVoiceCommand("συνέχισε").action, "play");
  assert.equal(parseVoiceCommand("επόμενος σταθμός").action, "next");
  assert.equal(parseVoiceCommand("προηγούμενο").action, "prev");
  assert.equal(parseVoiceCommand("σίγαση").action, "mute");
  assert.equal(parseVoiceCommand("άρση σίγασης").action, "unmute");
  assert.equal(parseVoiceCommand("δυνάμωσε").action, "volume_up");
  assert.equal(parseVoiceCommand("χαμήλωσε").action, "volume_down");
  assert.equal(parseVoiceCommand("τυχαίος σταθμός").action, "random");

  const vol = parseVoiceCommand("ένταση στο 65%");
  assert.equal(vol.action, "set_volume");
  assert.equal(vol.volume, 0.65);
});

test("parses English playback & volume commands", () => {
  assert.equal(parseVoiceCommand("pause").action, "pause");
  assert.equal(parseVoiceCommand("play").action, "play");
  assert.equal(parseVoiceCommand("next station").action, "next");
  assert.equal(parseVoiceCommand("previous").action, "prev");
  assert.equal(parseVoiceCommand("mute").action, "mute");
  assert.equal(parseVoiceCommand("unmute").action, "unmute");
  assert.equal(parseVoiceCommand("volume up").action, "volume_up");
  assert.equal(parseVoiceCommand("turn it down").action, "volume_down");
  assert.equal(parseVoiceCommand("surprise me").action, "random");

  const vol = parseVoiceCommand("volume 30");
  assert.equal(vol.action, "set_volume");
  assert.equal(vol.volume, 0.3);
});

test("parses Greek & English genre + country station searches", () => {
  const gr = parseVoiceCommand("βάλε τζαζ από Ιαπωνία");
  assert.equal(gr.action, "search_stations");
  assert.equal(gr.genre, "jazz");
  assert.equal(gr.countryCode, "JP");

  const en = parseVoiceCommand("play rock from UK");
  assert.equal(en.action, "search_stations");
  assert.equal(en.genre, "rock");
  assert.equal(en.countryCode, "GB");

  const countryOnly = parseVoiceCommand("σταθμούς από Ιταλία");
  assert.equal(countryOnly.action, "search_stations");
  assert.equal(countryOnly.countryCode, "IT");
  assert.equal(countryOnly.genre, undefined);

  const genreOnly = parseVoiceCommand("find reggae");
  assert.equal(genreOnly.action, "search_stations");
  assert.equal(genreOnly.genre, "reggae");
  assert.equal(genreOnly.countryCode, undefined);
});

test("routes city-specific or Greek subgenre requests to AI search", () => {
  const thess = parseVoiceCommand("ελληνικά έντεχνα από Θεσσαλονίκη");
  assert.equal(thess.action, "ai_search");
  assert.equal(thess.countryCode, "GR");
  assert.equal(thess.cityQuery, "Thessaloniki");

  const tokyo = parseVoiceCommand("play jazz from Tokyo");
  assert.equal(tokyo.action, "ai_search");
  assert.equal(tokyo.genre, "jazz");
  assert.equal(tokyo.countryCode, "JP");
  assert.equal(tokyo.cityQuery, "Tokyo");
});

test("parses navigation commands", () => {
  const fav = parseVoiceCommand("άνοιξε αγαπημένα");
  assert.equal(fav.action, "navigate");
  assert.equal(fav.tab, "favorites");

  const rec = parseVoiceCommand("open recordings");
  assert.equal(rec.action, "navigate");
  assert.equal(rec.tab, "recordings");
});

test("handles single-word station name search", () => {
  const st = parseVoiceCommand("βαλε σκαι");
  assert.equal(st.action, "search_stations");
  assert.equal(st.searchQuery, "σκαι");
});

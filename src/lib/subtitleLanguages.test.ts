import test from "node:test";
import assert from "node:assert/strict";
import {
  SUBTITLE_LANGUAGES,
  buildLyricsSearchUrl,
  buildSubtitleDisplayText,
  getSubtitleLanguage,
  parseTrackQueryForLyrics,
} from "./subtitleLanguages";

test("subtitle dictionary contains 12 languages including Greek welcome message", () => {
  assert.ok(SUBTITLE_LANGUAGES.length >= 12);
  const el = getSubtitleLanguage("el");
  assert.equal(
    el.welcome,
    "Καλωσήρθατε στο Global Spirit 75 · Απολαύστε την αγαπημένη σας μουσική παγκοσμίως"
  );
  assert.equal(getSubtitleLanguage("ar").rtl, true);
  assert.equal(getSubtitleLanguage("unknown").code, "el");
});

test("buildSubtitleDisplayText prioritizes live speech, then translated track, then welcome", () => {
  const fallback = buildSubtitleDisplayText({ langCode: "el" });
  assert.equal(fallback.isWelcome, true);
  assert.equal(fallback.isLiveSpeech, false);
  assert.ok(fallback.text.includes("Global Spirit 75"));

  const track = buildSubtitleDisplayText({
    langCode: "el",
    translatedTrack: "Καλήνύχτα, Αγάπη μου",
    originalTrack: "Goodnight, My Love",
  });
  assert.equal(track.isWelcome, false);
  assert.equal(track.isLiveSpeech, false);
  assert.ok(track.text.includes("Καλήνύχτα, Αγάπη μου"));
  assert.ok(track.text.includes("Goodnight, My Love"));

  const speech = buildSubtitleDisplayText({
    langCode: "en",
    liveTranscript: "Coming up next on Tokyo FM, late night jazz.",
    translatedTrack: "Ignored while speaking",
  });
  assert.equal(speech.isLiveSpeech, true);
  assert.equal(speech.isWelcome, false);
  assert.equal(speech.text, "Coming up next on Tokyo FM, late night jazz.");
});

test("parseTrackQueryForLyrics strips station promo suffixes and builds safe search url", () => {
  assert.equal(
    parseTrackQueryForLyrics(
      "Isn't It Romantic by The Melachrino Strings - Classic Vinyl on walmradio.com"
    ),
    "Isn't It Romantic by The Melachrino Strings"
  );
  assert.equal(
    parseTrackQueryForLyrics("Stevie Wonder - Isn't She Lovely (Remastered 2000) [HD]"),
    "Stevie Wonder - Isn't She Lovely"
  );
  const url = buildLyricsSearchUrl("Queen - Bohemian Rhapsody");
  assert.ok(url && url.startsWith("https://www.google.com/search?q="));
  assert.equal(buildLyricsSearchUrl(""), null);
});

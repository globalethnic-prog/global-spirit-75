import test from "node:test";
import assert from "node:assert/strict";
import { buildRecordingFilename, getFileExtensionForMime } from "./recordingsDb";

test("getFileExtensionForMime maps browser audio codecs accurately", () => {
  assert.equal(getFileExtensionForMime("audio/webm;codecs=opus"), "webm");
  assert.equal(getFileExtensionForMime("audio/ogg;codecs=opus"), "ogg");
  assert.equal(getFileExtensionForMime("audio/mp4"), "m4a");
  assert.equal(getFileExtensionForMime("audio/aac"), "m4a");
  assert.equal(getFileExtensionForMime("audio/mpeg"), "mp3");
  assert.equal(getFileExtensionForMime(""), "webm");
});

test("buildRecordingFilename keeps Greek and Latin characters while sanitizing symbols", () => {
  assert.equal(
    buildRecordingFilename("Kosmos 93.6", "Νύχτα: Ακρόαση / Live!", "audio/webm;codecs=opus"),
    "Kosmos_936-Νύχτα_Ακρόαση_Live.webm"
  );
  assert.equal(
    buildRecordingFilename("Jazz FM", "Blue in Green?", "audio/mp4"),
    "Jazz_FM-Blue_in_Green.m4a"
  );
});

test("buildRecordingFilename falls back cleanly when inputs are empty", () => {
  assert.equal(buildRecordingFilename("", "", "audio/ogg"), "ekpompi.ogg");
  assert.equal(buildRecordingFilename("***", "///", "audio/mpeg"), "ekpompi.mp3");
});

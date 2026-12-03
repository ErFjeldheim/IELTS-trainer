import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  estimateMp3DurationSeconds,
  resolveTtsVoice,
  sanitizeTextForTts,
} from "./tts";

describe("TTS audio helpers", () => {
  it("sanitizes XML-sensitive characters safely", () => {
    assert.equal(
      sanitizeTextForTts("Q&A <15> minutes   total"),
      "Q and A 15 minutes total"
    );
  });

  it("estimates CBR 48kbps MP3 duration accurately", () => {
    assert.equal(estimateMp3DurationSeconds(0), 0);
    assert.equal(estimateMp3DurationSeconds(6000), 1);
    assert.equal(estimateMp3DurationSeconds(21744), 3.62);
  });

  it("resolves authentic British, Australian, and North American neural voices", () => {
    assert.equal(resolveTtsVoice("female", "gb"), "en-GB-SoniaNeural");
    assert.equal(resolveTtsVoice("male", "au"), "en-AU-WilliamNeural");
    assert.equal(resolveTtsVoice("female", "au"), "en-AU-NatashaNeural");
    assert.equal(resolveTtsVoice("male", "us"), "en-US-GuyNeural");
    assert.equal(resolveTtsVoice("lecturer", "us"), "en-US-ChristopherNeural");
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { estimateMp3DurationSeconds, sanitizeTextForTts } from "./tts";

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
});

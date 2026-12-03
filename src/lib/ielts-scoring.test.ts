import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  roundIeltsBand,
  calculateOverallBand,
  getSubtestStatus,
  rawScoreToAcademicReadingBand,
  rawScoreToListeningBand,
  countWords,
} from "./ielts-scoring";

describe("IELTS scoring rules", () => {
  it("rounds scores according to official IELTS 0.25/0.75 boundaries", () => {
    assert.equal(roundIeltsBand(6.1), 6.0);
    assert.equal(roundIeltsBand(6.24), 6.0);
    assert.equal(roundIeltsBand(6.25), 6.5);
    assert.equal(roundIeltsBand(6.5), 6.5);
    assert.equal(roundIeltsBand(6.74), 6.5);
    assert.equal(roundIeltsBand(6.75), 7.0);
    assert.equal(roundIeltsBand(9.5), 9.0);
    assert.equal(roundIeltsBand(-1), 0.0);
  });

  it("calculates overall band from available sub-tests", () => {
    // 6.5 + 6.5 + 6.0 + 6.0 = 25 / 4 = 6.25 -> 6.5
    assert.equal(calculateOverallBand([6.5, 6.5, 6.0, 6.0]), 6.5);
    // 6.0 + 6.0 + 6.5 + 6.0 = 24.5 / 4 = 6.125 -> 6.0
    assert.equal(calculateOverallBand([6.0, 6.0, 6.5, 6.0]), 6.0);
    // 7.0 + 6.5 + 6.5 + 7.0 = 27 / 4 = 6.75 -> 7.0
    assert.equal(calculateOverallBand([7.0, 6.5, 6.5, 7.0]), 7.0);
    assert.equal(calculateOverallBand([null, undefined]), null);
  });

  it("classifies sub-test status against 5.5 floor and 6.5 target", () => {
    assert.equal(getSubtestStatus(null), "none");
    assert.equal(getSubtestStatus(5.0), "below_floor");
    assert.equal(getSubtestStatus(5.5), "above_floor");
    assert.equal(getSubtestStatus(6.0), "above_floor");
    assert.equal(getSubtestStatus(6.5), "on_target");
    assert.equal(getSubtestStatus(7.5), "on_target");
  });

  it("maps Academic Reading and Listening raw scores accurately", () => {
    assert.equal(rawScoreToAcademicReadingBand(27, 40), 6.5);
    assert.equal(rawScoreToAcademicReadingBand(19, 40), 5.5);
    assert.equal(rawScoreToAcademicReadingBand(6, 8), 7.0); // 30/40 -> 7.0
    assert.equal(rawScoreToListeningBand(26, 40), 6.5);
    assert.equal(rawScoreToListeningBand(18, 40), 5.5);
  });

  it("counts words reliably", () => {
    assert.equal(countWords(""), 0);
    assert.equal(countWords("   "), 0);
    assert.equal(countWords("Hello   world\nfrom IELTS"), 4);
  });
});

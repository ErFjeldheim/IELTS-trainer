import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isIeltsAnswerMatch } from "./answer-matching";

describe("IELTS flexible answer matching", () => {
  it("accepts equivalent currency formats regardless of symbol placement", () => {
    assert.equal(isIeltsAnswerMatch("950$", ["$950"]), true);
    assert.equal(isIeltsAnswerMatch("$950.00", ["$950"]), true);
    assert.equal(isIeltsAnswerMatch("950 dollars", ["$950"]), true);
    assert.equal(isIeltsAnswerMatch("950", ["$950"]), true);
    assert.equal(isIeltsAnswerMatch("USD 950", ["$950"]), true);
    assert.equal(isIeltsAnswerMatch("1,200£", ["£1200"]), true);
    // Reject wrong amount or wrong currency
    assert.equal(isIeltsAnswerMatch("850$", ["$950"]), false);
    assert.equal(isIeltsAnswerMatch("£950", ["$950"]), false);
  });

  it("accepts equivalent IELTS and European date formats", () => {
    assert.equal(isIeltsAnswerMatch("16 May", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("May 16", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("May 16th", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("16. May", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("Friday, 16 May", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("16/05", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("16.05", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("05/16", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("16.", ["16th of May"]), true);
    assert.equal(isIeltsAnswerMatch("16th", ["16th of May"]), true);
    // Reject wrong day or wrong month
    assert.equal(isIeltsAnswerMatch("15.", ["16th of May"]), false);
    assert.equal(isIeltsAnswerMatch("16 June", ["16th of May"]), false);
    assert.equal(isIeltsAnswerMatch("15 May", ["16th of May"]), false);
  });

  it("accepts equivalent percentages, times, hyphenation, number words, and articles", () => {
    assert.equal(isIeltsAnswerMatch("40", ["40%"]), true);
    assert.equal(isIeltsAnswerMatch("40 percent", ["40%"]), true);
    assert.equal(isIeltsAnswerMatch("45%", ["40%"]), false);

    assert.equal(isIeltsAnswerMatch("9.30am", ["9:30 am"]), true);
    assert.equal(isIeltsAnswerMatch("09:30", ["9:30 am"]), true);
    assert.equal(isIeltsAnswerMatch("14:30", ["2:30 pm"]), true);
    assert.equal(isIeltsAnswerMatch("9:30 pm", ["9:30 am"]), false);

    assert.equal(isIeltsAnswerMatch("ICE CLASS", ["ice-class"]), true);
    assert.equal(isIeltsAnswerMatch("eight", ["8"]), true);
    assert.equal(isIeltsAnswerMatch("the library", ["library"]), true);
  });
});

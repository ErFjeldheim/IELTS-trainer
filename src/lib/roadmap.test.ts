import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getFollowingStepAfter,
  getNextRoadmapStep,
  getRoadmapStepById,
  groupRoadmapByDay,
  ROADMAP_STEPS,
} from "./roadmap";
import {
  LISTENING_EXERCISES,
  READING_PASSAGES,
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
} from "./ielts-content";

describe("10-Day IELTS Academic Roadmap", () => {
  it("contains unique step IDs ordered chronologically across days 1..10", () => {
    const ids = new Set<string>();
    let prevDay = 1;
    for (let i = 0; i < ROADMAP_STEPS.length; i++) {
      const step = ROADMAP_STEPS[i];
      assert.equal(ids.has(step.id), false, `Duplicate step ID: ${step.id}`);
      ids.add(step.id);
      assert.equal(step.order, i + 1);
      assert.ok(step.day >= prevDay, `Out-of-order day on step ${step.id}`);
      prevDay = step.day;
      assert.ok(step.href.includes(`roadmapStep=${step.id}`));
    }

    const groups = groupRoadmapByDay();
    assert.equal(groups.length, 10);
    assert.equal(groups[0].day, 1);
    assert.equal(groups[9].day, 10);
  });

  it("references valid built-in prompts, passages, and listening exercises", () => {
    const writingIds = new Set(WRITING_PROMPTS.map((p) => p.id));
    const speakingIds = new Set(SPEAKING_PROMPTS.map((p) => p.id));
    const readingIds = new Set(READING_PASSAGES.map((p) => p.id));
    const listeningIds = new Set(LISTENING_EXERCISES.map((p) => p.id));

    for (const step of ROADMAP_STEPS) {
      const url = new URL(`https://ielts.fjelldata.com${step.href}`);
      const promptId = url.searchParams.get("prompt");
      const passageId = url.searchParams.get("passage");
      const exerciseId = url.searchParams.get("exercise");

      if (step.module === "writing" && promptId) {
        assert.ok(writingIds.has(promptId), `Missing writing prompt: ${promptId}`);
      }
      if (step.module === "speaking" && promptId) {
        assert.ok(speakingIds.has(promptId), `Missing speaking prompt: ${promptId}`);
      }
      if (step.module === "reading" && passageId) {
        assert.ok(readingIds.has(passageId), `Missing reading passage: ${passageId}`);
      }
      if (step.module === "listening" && exerciseId) {
        assert.ok(listeningIds.has(exerciseId), `Missing listening exercise: ${exerciseId}`);
      }
    }
  });

  it("advances chronologically to the next incomplete step", () => {
    const first = getNextRoadmapStep(new Set());
    assert.equal(first?.id, ROADMAP_STEPS[0].id);

    const second = getNextRoadmapStep(new Set([ROADMAP_STEPS[0].id]));
    assert.equal(second?.id, ROADMAP_STEPS[1].id);

    const allDone = getNextRoadmapStep(new Set(ROADMAP_STEPS.map((s) => s.id)));
    assert.equal(allDone, null);

    assert.equal(getFollowingStepAfter(ROADMAP_STEPS[0].id)?.id, ROADMAP_STEPS[1].id);
    assert.equal(
      getFollowingStepAfter(ROADMAP_STEPS[ROADMAP_STEPS.length - 1].id),
      null
    );
    assert.equal(getRoadmapStepById("nonexistent"), null);
  });
});

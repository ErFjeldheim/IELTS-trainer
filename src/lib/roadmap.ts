export type RoadmapModule =
  | "writing"
  | "speaking"
  | "reading"
  | "listening"
  | "vocab"
  | "history";

export interface RoadmapStep {
  id: string;
  day: number;
  dateLabel: string;
  dayTheme: string;
  order: number;
  title: string;
  description: string;
  module: RoadmapModule;
  estimatedMinutes: number;
  autoCompleteOnSubmit: boolean;
  href: string;
}

export interface RoadmapDayGroup {
  day: number;
  dateLabel: string;
  theme: string;
  steps: RoadmapStep[];
}

const RAW_STEPS: Array<Omit<RoadmapStep, "order">> = [
  // Day 1 — Dec 3: Diagnostic Baseline
  {
    id: "d1-reading",
    day: 1,
    dateLabel: "Dec 3",
    dayTheme: "Diagnostic Baseline — Protect the 5.5 Floor",
    title: "Academic Reading Baseline (Urban Forests)",
    description:
      "Take a timed 15-minute Academic Reading passage to check your baseline TFNG, MCQ, and Short Answer accuracy.",
    module: "reading",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: true,
    href: "/reading?passage=rd-urban-heat&roadmapStep=d1-reading",
  },
  {
    id: "d1-listening",
    day: 1,
    dateLabel: "Dec 3",
    dayTheme: "Diagnostic Baseline — Protect the 5.5 Floor",
    title: "Listening Section 3 Baseline (Microgrid Study)",
    description:
      "Listen once in Strict Exam Mode and catch IELTS distractors and self-corrections.",
    module: "listening",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/listening?exercise=ls-sec3-research-project&roadmapStep=d1-listening",
  },
  {
    id: "d1-writing",
    day: 1,
    dateLabel: "Dec 3",
    dayTheme: "Diagnostic Baseline — Protect the 5.5 Floor",
    title: "Writing Task 2 Baseline (AI in Universities)",
    description:
      "Write a full 250+ word opinion essay under the 40-minute timer and inspect your 4 criterion bands.",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&prompt=t2-ai-education&roadmapStep=d1-writing",
  },
  {
    id: "d1-speaking",
    day: 1,
    dateLabel: "Dec 3",
    dayTheme: "Diagnostic Baseline — Protect the 5.5 Floor",
    title: "Speaking Part 1 Baseline (Studies & Routine)",
    description:
      "Record a 60–90s spoken response via microphone so Groq Whisper and the examiner establish your Speaking baseline.",
    module: "speaking",
    estimatedMinutes: 5,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part1&prompt=sp-p1-study-routine&roadmapStep=d1-speaking",
  },

  // Day 2 — Dec 4: Academic Writing Task 1 Mastery
  {
    id: "d2-vocab",
    day: 2,
    dateLabel: "Dec 4",
    dayTheme: "Academic Writing Task 1 & Speaking Cue Cards",
    title: "Task 1 Trend & Data Vocabulary Drill",
    description:
      "Run flashcards for Band 7+ trend verbs ('experienced a sharp surge', 'accounted for the largest proportion').",
    module: "vocab",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: false,
    href: "/vocab?category=writing_task1&quiz=1&roadmapStep=d2-vocab",
  },
  {
    id: "d2-task1",
    day: 2,
    dateLabel: "Dec 4",
    dayTheme: "Academic Writing Task 1 & Speaking Cue Cards",
    title: "Writing Task 1 — Bar Chart (Nordic Renewables)",
    description:
      "Write a 150+ word report with a crisp Overview paragraph and accurate comparisons in 20 minutes.",
    module: "writing",
    estimatedMinutes: 20,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task1&prompt=t1-nordic-renewables&roadmapStep=d2-task1",
  },
  {
    id: "d2-speaking",
    day: 2,
    dateLabel: "Dec 4",
    dayTheme: "Academic Writing Task 1 & Speaking Cue Cards",
    title: "Speaking Part 2 Cue Card (A Useful Skill)",
    description:
      "Use the 1-minute prep scratchpad, then speak continuously for 90–120 seconds covering all 4 bullets.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part2&prompt=sp-p2-useful-skill&roadmapStep=d2-speaking",
  },

  // Day 3 — Dec 5: Reading Precision & Academic Lecture Listening
  {
    id: "d3-reading",
    day: 3,
    dateLabel: "Dec 5",
    dayTheme: "Reading Precision, Lectures & Essay Balance",
    title: "Academic Reading — Sleep & Memory Consolidation",
    description:
      "Practice distinguishing FALSE from NOT GIVEN under time pressure (aim for ≥75% accuracy = Band 7.0).",
    module: "reading",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: true,
    href: "/reading?passage=rd-sleep-memory&roadmapStep=d3-reading",
  },
  {
    id: "d3-listening",
    day: 3,
    dateLabel: "Dec 5",
    dayTheme: "Reading Precision, Lectures & Essay Balance",
    title: "Listening Section 4 — University Lecture (Arctic Shipping)",
    description:
      "Train note-completion on an Academic monologue with numbers, percentages, and technical terms.",
    module: "listening",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/listening?exercise=ls-sec4-arctic-shipping&roadmapStep=d3-listening",
  },
  {
    id: "d3-task2",
    day: 3,
    dateLabel: "Dec 5",
    dayTheme: "Reading Precision, Lectures & Essay Balance",
    title: "Writing Task 2 — Advantages/Disadvantages (Remote Work)",
    description:
      "Take a clear 'outweigh' stance in the intro and develop balanced body paragraphs (260–300 words).",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&prompt=t2-remote-work-cities&roadmapStep=d3-task2",
  },

  // Day 4 — Dec 6: Speaking Depth & Task 1 Tables
  {
    id: "d4-vocab",
    day: 4,
    dateLabel: "Dec 6",
    dayTheme: "Speaking Fluency, Part 3 Logic & Task 1 Tables",
    title: "Speaking Discourse Markers & Idioms Drill",
    description:
      "Memorize 5 natural Band 7 spoken linkers so you never stall mid-sentence.",
    module: "vocab",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: false,
    href: "/vocab?category=speaking&quiz=1&roadmapStep=d4-vocab",
  },
  {
    id: "d4-sp2",
    day: 4,
    dateLabel: "Dec 6",
    dayTheme: "Speaking Fluency, Part 3 Logic & Task 1 Tables",
    title: "Speaking Part 2 Cue Card (A Quiet Place)",
    description:
      "Focus on descriptive vocabulary and steady pacing (120–150 WPM) for a full 2-minute answer.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part2&prompt=sp-p2-memorable-place&roadmapStep=d4-sp2",
  },
  {
    id: "d4-sp3",
    day: 4,
    dateLabel: "Dec 6",
    dayTheme: "Speaking Fluency, Part 3 Logic & Task 1 Tables",
    title: "Speaking Part 3 — Abstract Discussion (Automation)",
    description:
      "Answer analytically about society using Point → Explanation → Example → Contrast.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part3&prompt=sp-p3-tech-society&roadmapStep=d4-sp3",
  },
  {
    id: "d4-task1",
    day: 4,
    dateLabel: "Dec 6",
    dayTheme: "Speaking Fluency, Part 3 Logic & Task 1 Tables",
    title: "Writing Task 1 — Table Comparison (University Budget)",
    description:
      "Report percentage shifts cleanly without speculating about causes (170+ words).",
    module: "writing",
    estimatedMinutes: 20,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task1&prompt=t1-university-spending&roadmapStep=d4-task1",
  },

  // Day 5 — Dec 7: Mid-Sprint Mixed Academic Drill
  {
    id: "d5-reading",
    day: 5,
    dateLabel: "Dec 7",
    dayTheme: "Mid-Sprint Mixed Academic Drill (Fresh AI Sets)",
    title: "Fresh AI Academic Reading Passage",
    description:
      "Generate a brand-new exam-style Academic Reading passage and complete it inside 15 minutes.",
    module: "reading",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: true,
    href: "/reading?autogen=1&roadmapStep=d5-reading",
  },
  {
    id: "d5-task2",
    day: 5,
    dateLabel: "Dec 7",
    dayTheme: "Mid-Sprint Mixed Academic Drill (Fresh AI Sets)",
    title: "Writing Task 2 — Discussion Essay (Public Transport)",
    description:
      "Discuss both views fairly and give an unmistakable personal verdict (260+ words).",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&prompt=t2-public-transport-funding&roadmapStep=d5-task2",
  },
  {
    id: "d5-listening",
    day: 5,
    dateLabel: "Dec 7",
    dayTheme: "Mid-Sprint Mixed Academic Drill (Fresh AI Sets)",
    title: "Fresh AI Listening Section 3 Dialogue",
    description:
      "Generate a fresh university seminar dialogue and complete it in Strict Exam Mode.",
    module: "listening",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/listening?autogen=section3&roadmapStep=d5-listening",
  },

  // Day 6 — Dec 8: Fixing Weakest Criteria
  {
    id: "d6-vocab",
    day: 6,
    dateLabel: "Dec 8",
    dayTheme: "Error Correction & Band 6.5 → 7.0 Upgrades",
    title: "Task 2 Academic Collocations Flashcards",
    description:
      "Review formal linking and high-value collocations saved from your earlier evaluations.",
    module: "vocab",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: false,
    href: "/vocab?category=writing_task2&quiz=1&roadmapStep=d6-vocab",
  },
  {
    id: "d6-review",
    day: 6,
    dateLabel: "Dec 8",
    dayTheme: "Error Correction & Band 6.5 → 7.0 Upgrades",
    title: "Audit Past Writing Mistakes in History",
    description:
      "Open your past Writing evaluations and note your top 3 recurring grammar or coherence slips.",
    module: "history",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: false,
    href: "/history?module=writing&roadmapStep=d6-review",
  },
  {
    id: "d6-task1",
    day: 6,
    dateLabel: "Dec 8",
    dayTheme: "Error Correction & Band 6.5 → 7.0 Upgrades",
    title: "Writing Task 1 — Multi-City Chart (Commuting Modes)",
    description:
      "Apply your mistake audit to nail clean comparative structures ('whereas', 'twice as high as').",
    module: "writing",
    estimatedMinutes: 20,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task1&prompt=t1-commuting-modes&roadmapStep=d6-task1",
  },
  {
    id: "d6-speaking",
    day: 6,
    dateLabel: "Dec 8",
    dayTheme: "Error Correction & Band 6.5 → 7.0 Upgrades",
    title: "Fresh AI Speaking Part 2 Cue Card",
    description:
      "Generate an unseen cue card to test spontaneous organization under the real 1-min / 2-min clock.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part2&autogen=1&roadmapStep=d6-speaking",
  },

  // Day 7 — Dec 9: Problem-Solution Essay + Hard Comprehension
  {
    id: "d7-reading",
    day: 7,
    dateLabel: "Dec 9",
    dayTheme: "High-Intensity Comprehension & Problem-Solution",
    title: "Fresh AI Academic Reading Drill #2",
    description:
      "Target Band 6.5+ (≥70% score) on a brand-new Academic passage without running over 15 minutes.",
    module: "reading",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: true,
    href: "/reading?autogen=1&roadmapStep=d7-reading",
  },
  {
    id: "d7-listening",
    day: 7,
    dateLabel: "Dec 9",
    dayTheme: "High-Intensity Comprehension & Problem-Solution",
    title: "Fresh AI Listening Section 4 Lecture",
    description:
      "Practice sustained focus through an unseen university mini-lecture in Strict Exam Mode.",
    module: "listening",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/listening?autogen=section4&roadmapStep=d7-listening",
  },
  {
    id: "d7-task2",
    day: 7,
    dateLabel: "Dec 9",
    dayTheme: "High-Intensity Comprehension & Problem-Solution",
    title: "Writing Task 2 — Problem & Solution (Urban Housing)",
    description:
      "Pair 2 clear causes with 2 concrete policy solutions and proofread the last 3 minutes.",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&prompt=t2-youth-housing&roadmapStep=d7-task2",
  },

  // Day 8 — Dec 10: Full Timed Dress-Rehearsal Mock
  {
    id: "d8-listening",
    day: 8,
    dateLabel: "Dec 10",
    dayTheme: "Full Timed Mock Exam (Exam Order: L → R → W → S)",
    title: "Mock Listening — Unseen AI Section 4",
    description:
      "Start the dress rehearsal in real IELTS order: Listening first, Strict Exam Mode on.",
    module: "listening",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/listening?autogen=section4&roadmapStep=d8-listening",
  },
  {
    id: "d8-reading",
    day: 8,
    dateLabel: "Dec 10",
    dayTheme: "Full Timed Mock Exam (Exam Order: L → R → W → S)",
    title: "Mock Reading — Unseen AI Academic Passage",
    description:
      "Move straight into Academic Reading under strict timing—leave zero blank answers.",
    module: "reading",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: true,
    href: "/reading?autogen=1&roadmapStep=d8-reading",
  },
  {
    id: "d8-task1",
    day: 8,
    dateLabel: "Dec 10",
    dayTheme: "Full Timed Mock Exam (Exam Order: L → R → W → S)",
    title: "Mock Writing Task 1 — Unseen AI Chart/Table",
    description:
      "Complete Task 1 strictly inside 20 minutes so Task 2 gets its full 40 minutes.",
    module: "writing",
    estimatedMinutes: 20,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task1&autogen=1&roadmapStep=d8-task1",
  },
  {
    id: "d8-task2",
    day: 8,
    dateLabel: "Dec 10",
    dayTheme: "Full Timed Mock Exam (Exam Order: L → R → W → S)",
    title: "Mock Writing Task 2 — Unseen AI Essay",
    description:
      "Complete your timed 40-minute mock essay and verify every criterion is safely ≥6.0–6.5.",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&autogen=1&roadmapStep=d8-task2",
  },
  {
    id: "d8-speaking",
    day: 8,
    dateLabel: "Dec 10",
    dayTheme: "Full Timed Mock Exam (Exam Order: L → R → W → S)",
    title: "Mock Speaking Part 3 — Unseen AI Discussion",
    description:
      "Finish the mock with an analytical Part 3 recording under exam pressure.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part3&autogen=1&roadmapStep=d8-speaking",
  },

  // Day 9 — Dec 11: Final Polish & Rest Early
  {
    id: "d9-vocab",
    day: 9,
    dateLabel: "Dec 11",
    dayTheme: "Final Polish & Confidence Lock-In",
    title: "Full Academic Vocab Flashcard Sweep",
    description:
      "Lock in your remaining unmastered Task 1, Task 2, and Speaking expressions.",
    module: "vocab",
    estimatedMinutes: 15,
    autoCompleteOnSubmit: false,
    href: "/vocab?quiz=1&roadmapStep=d9-vocab",
  },
  {
    id: "d9-speaking",
    day: 9,
    dateLabel: "Dec 11",
    dayTheme: "Final Polish & Confidence Lock-In",
    title: "Speaking Part 2 Final Confidence Run (AI)",
    description:
      "One smooth, relaxed 2-minute cue card focusing on clear pacing and natural linkers.",
    module: "speaking",
    estimatedMinutes: 10,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part2&autogen=1&roadmapStep=d9-speaking",
  },
  {
    id: "d9-writing",
    day: 9,
    dateLabel: "Dec 11",
    dayTheme: "Final Polish & Confidence Lock-In",
    title: "Final Writing Task 2 Polish (AI)",
    description:
      "One clean essay to confirm your structure and proofreading routine—then stop studying early and sleep 8 hours!",
    module: "writing",
    estimatedMinutes: 40,
    autoCompleteOnSubmit: true,
    href: "/writing?task=task2&autogen=1&roadmapStep=d9-writing",
  },

  // Day 10 — Dec 12: Exam Day Light Warm-up
  {
    id: "d10-warmup",
    day: 10,
    dateLabel: "Dec 12",
    dayTheme: "Exam Day — Light 10-Minute Warm-Up",
    title: "5-Minute Spoken English Warm-Up",
    description:
      "Switch your brain into English mode before the test with an easy Part 1 warm-up (no stress!).",
    module: "speaking",
    estimatedMinutes: 5,
    autoCompleteOnSubmit: true,
    href: "/speaking?part=part1&prompt=sp-p1-study-routine&roadmapStep=d10-warmup",
  },
  {
    id: "d10-vocab",
    day: 10,
    dateLabel: "Dec 12",
    dayTheme: "Exam Day — Light 10-Minute Warm-Up",
    title: "5-Minute Key Academic Phrases Glance",
    description:
      "Quickly skim your favorite Task 1 trend verbs and Task 2 linkers—you are ready for Band 6.5+!",
    module: "vocab",
    estimatedMinutes: 5,
    autoCompleteOnSubmit: false,
    href: "/vocab?roadmapStep=d10-vocab",
  },
];

export const ROADMAP_STEPS: RoadmapStep[] = RAW_STEPS.map((step, index) => ({
  ...step,
  order: index + 1,
}));

export function getRoadmapStepById(stepId: string | null | undefined): RoadmapStep | null {
  if (!stepId) return null;
  return ROADMAP_STEPS.find((s) => s.id === stepId) ?? null;
}

export function getNextRoadmapStep(
  completedStepIds: Set<string>
): RoadmapStep | null {
  return ROADMAP_STEPS.find((s) => !completedStepIds.has(s.id)) ?? null;
}

export function getFollowingStepAfter(stepId: string): RoadmapStep | null {
  const idx = ROADMAP_STEPS.findIndex((s) => s.id === stepId);
  if (idx === -1 || idx + 1 >= ROADMAP_STEPS.length) return null;
  return ROADMAP_STEPS[idx + 1];
}

export function groupRoadmapByDay(steps: RoadmapStep[] = ROADMAP_STEPS): RoadmapDayGroup[] {
  const map = new Map<number, RoadmapDayGroup>();
  for (const step of steps) {
    const existing = map.get(step.day);
    if (existing) {
      existing.steps.push(step);
    } else {
      map.set(step.day, {
        day: step.day,
        dateLabel: step.dateLabel,
        theme: step.dayTheme,
        steps: [step],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.day - b.day);
}

import {
  pgTable,
  serial,
  text,
  integer,
  real,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

export type IeltsModule = "writing" | "speaking" | "reading" | "listening";

export const practiceSessions = pgTable("practice_sessions", {
  id: serial("id").primaryKey(),
  module: text("module").$type<IeltsModule>().notNull(),
  subType: text("sub_type").notNull(),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  userInput: text("user_input").notNull(),
  wordCount: integer("word_count").default(0).notNull(),
  durationSeconds: integer("duration_seconds").default(0).notNull(),
  overallBand: real("overall_band").notNull(),
  criteriaScores: jsonb("criteria_scores").$type<Record<string, number>>().notNull(),
  feedback: jsonb("feedback").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const vocabItems = pgTable("vocab_items", {
  id: serial("id").primaryKey(),
  term: text("term").notNull(),
  partOfSpeech: text("part_of_speech").default("phrase").notNull(),
  definition: text("definition").notNull(),
  example: text("example").notNull(),
  upgradeFrom: text("upgrade_from"),
  category: text("category").default("general").notNull(),
  mastered: boolean("mastered").default(false).notNull(),
  reviewCount: integer("review_count").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const roadmapProgress = pgTable("roadmap_progress", {
  stepId: text("step_id").primaryKey(),
  completed: boolean("completed").default(true).notNull(),
  sessionId: integer("session_id"),
  bandScore: real("band_score"),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type RoadmapProgress = typeof roadmapProgress.$inferSelect;
export type PracticeSession = typeof practiceSessions.$inferSelect;
export type NewPracticeSession = typeof practiceSessions.$inferInsert;
export type VocabItem = typeof vocabItems.$inferSelect;
export type NewVocabItem = typeof vocabItems.$inferInsert;

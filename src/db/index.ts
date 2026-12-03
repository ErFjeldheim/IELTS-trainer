import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  db?: NodePgDatabase<typeof schema>;
  schemaReadyPromise?: Promise<void>;
};

const SEED_VOCAB: Array<{
  term: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  upgradeFrom: string;
  category: string;
}> = [
  {
    term: "experienced a sharp surge",
    partOfSpeech: "verb phrase",
    definition: "increased rapidly and significantly over a short period",
    example: "Renewable energy production experienced a sharp surge between 2015 and 2022.",
    upgradeFrom: "went up a lot",
    category: "writing_task1",
  },
  {
    term: "remained relatively plateaued",
    partOfSpeech: "verb phrase",
    definition: "stayed almost flat with little change after earlier movement",
    example: "Coal consumption remained relatively plateaued at approximately 22% until 2020.",
    upgradeFrom: "stayed the same",
    category: "writing_task1",
  },
  {
    term: "accounted for the largest proportion",
    partOfSpeech: "verb phrase",
    definition: "represented the biggest share of a total",
    example: "Housing expenditure accounted for the largest proportion of household income.",
    upgradeFrom: "was the biggest part",
    category: "writing_task1",
  },
  {
    term: "a marginal decline",
    partOfSpeech: "noun phrase",
    definition: "a very small decrease",
    example: "There was a marginal decline of 1.5 percentage points in rail commuting.",
    upgradeFrom: "a small drop",
    category: "writing_task1",
  },
  {
    term: "outweighed by",
    partOfSpeech: "verb phrase",
    definition: "less significant or impactful than an opposing factor",
    example: "The short-term financial costs are clearly outweighed by the long-term public health gains.",
    upgradeFrom: "smaller than",
    category: "writing_task2",
  },
  {
    term: "exacerbate existing inequalities",
    partOfSpeech: "collocation",
    definition: "make current unfair differences even worse",
    example: "Unregulated tuition hikes may exacerbate existing inequalities in higher education.",
    upgradeFrom: "make unfairness worse",
    category: "writing_task2",
  },
  {
    term: "mitigate the adverse effects",
    partOfSpeech: "collocation",
    definition: "reduce the severity of harmful consequences",
    example: "Targeted urban green spaces can mitigate the adverse effects of rising summer temperatures.",
    upgradeFrom: "make bad results less bad",
    category: "writing_task2",
  },
  {
    term: "a compelling argument can be made",
    partOfSpeech: "discourse marker",
    definition: "introduces a strong, persuasive viewpoint formally",
    example: "A compelling argument can be made that preventive healthcare saves governments billions.",
    upgradeFrom: "there is a good reason",
    category: "writing_task2",
  },
  {
    term: "nevertheless / nonetheless",
    partOfSpeech: "adverb",
    definition: "in spite of what was just stated (formal contrast)",
    example: "Remote work boosts flexibility; nevertheless, it can weaken spontaneous team collaboration.",
    upgradeFrom: "but / anyway",
    category: "writing_task2",
  },
  {
    term: "viable alternative",
    partOfSpeech: "collocation",
    definition: "a practical, workable substitute option",
    example: "High-speed rail offers a viable alternative to short-haul domestic flights.",
    upgradeFrom: "good other choice",
    category: "writing_task2",
  },
  {
    term: "to be completely honest",
    partOfSpeech: "speaking discourse marker",
    definition: "natural spoken opening that adds authenticity and buys thinking time",
    example: "To be completely honest, I hadn't considered how much noise affects concentration until university.",
    upgradeFrom: "actually",
    category: "speaking",
  },
  {
    term: "what stands out most is",
    partOfSpeech: "speaking phrase",
    definition: "highlights the most memorable feature in Part 2 cue cards",
    example: "What stands out most about that trip is how welcoming the local community was.",
    upgradeFrom: "the most important thing is",
    category: "speaking",
  },
  {
    term: "strike a healthy balance between",
    partOfSpeech: "idiomatic collocation",
    definition: "find a sensible middle ground between two competing demands",
    example: "Young professionals often struggle to strike a healthy balance between ambition and rest.",
    upgradeFrom: "balance well",
    category: "speaking",
  },
  {
    term: "it's a double-edged sword",
    partOfSpeech: "idiom",
    definition: "something that brings both clear benefits and clear drawbacks",
    example: "Social media is a double-edged sword: it connects people globally yet fuels comparison.",
    upgradeFrom: "has good and bad sides",
    category: "speaking",
  },
  {
    term: "broaden one's perspective",
    partOfSpeech: "collocation",
    definition: "expand how someone understands the world",
    example: "Studying abroad tends to broaden one's perspective far more than reading textbooks alone.",
    upgradeFrom: "open your mind",
    category: "speaking",
  },
  {
    term: "corroborate",
    partOfSpeech: "verb",
    definition: "confirm or give supporting evidence to a claim or finding",
    example: "Ice-core samples corroborate earlier climate models regarding atmospheric carbon.",
    upgradeFrom: "prove / agree with",
    category: "reading",
  },
];

function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    globalForDb.pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalForDb.pgPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.db) {
    globalForDb.db = drizzle(getPool(), { schema });
  }
  return globalForDb.db;
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForDb.schemaReadyPromise) {
    globalForDb.schemaReadyPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS practice_sessions (
          id SERIAL PRIMARY KEY,
          module TEXT NOT NULL,
          sub_type TEXT NOT NULL,
          title TEXT NOT NULL,
          prompt TEXT NOT NULL,
          user_input TEXT NOT NULL,
          word_count INTEGER NOT NULL DEFAULT 0,
          duration_seconds INTEGER NOT NULL DEFAULT 0,
          overall_band REAL NOT NULL,
          criteria_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
          feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_practice_sessions_module_created
          ON practice_sessions (module, created_at DESC);

        CREATE TABLE IF NOT EXISTS vocab_items (
          id SERIAL PRIMARY KEY,
          term TEXT NOT NULL,
          part_of_speech TEXT NOT NULL DEFAULT 'phrase',
          definition TEXT NOT NULL,
          example TEXT NOT NULL,
          upgrade_from TEXT,
          category TEXT NOT NULL DEFAULT 'general',
          mastered BOOLEAN NOT NULL DEFAULT FALSE,
          review_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS roadmap_progress (
          step_id TEXT PRIMARY KEY,
          completed BOOLEAN NOT NULL DEFAULT TRUE,
          session_id INTEGER,
          band_score REAL,
          completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      const { rows } = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM vocab_items"
      );
      if (Number(rows[0]?.count ?? 0) === 0) {
        const db = getDb();
        await db.insert(schema.vocabItems).values(SEED_VOCAB);
      }
    })().catch((err) => {
      globalForDb.schemaReadyPromise = undefined;
      throw err;
    });
  }
  await globalForDb.schemaReadyPromise;
}

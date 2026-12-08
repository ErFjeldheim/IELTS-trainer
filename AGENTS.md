# AGENTS.md — Repository Guide for Coding Agents

This file documents the architecture, conventions, infrastructure, and verification rules for AI coding agents working on **IELTS Academic Trainer**.

---

## Project Goal & Domain Context

- **Purpose:** Personal **IELTS Academic** exam preparation web application hosted at `https://ielts.fjelldata.com`.
- **Exam Constraints:**
  - Exam date: `2026-12-12` (`NEXT_PUBLIC_EXAM_DATE`)
  - Target overall Band: **6.5** (`NEXT_PUBLIC_TARGET_BAND`)
  - Hard floor per sub-test: **5.5** (`NEXT_PUBLIC_MIN_SUBTEST_BAND`) — UI and prompts must flag any sub-test below `5.5`.
- **Scoring Rules:** Always use helpers in `src/lib/ielts-scoring.ts` (`roundIeltsBand`, `calculateOverallBand`, `rawScoreToAcademicReadingBand`, `rawScoreToListeningBand`). Official IELTS rounding rounds `< 0.25` down to `.0`, `0.25..0.74` to `.5`, and `>= 0.75` up to the next whole band.

---

## Architecture & Directory Map

```text
src/
├── app/
│   ├── layout.tsx, globals.css        # Root layout & Tailwind v4 theme
│   ├── login/page.tsx                 # Single-user sign-in page
│   ├── page.tsx                       # Readiness dashboard (countdown, Practice/Exam mode cards, Start Training CTA)
│   ├── roadmap/page.tsx               # 10-day chronological training roadmap (Dec 3 -> Dec 12)
│   ├── exam/page.tsx                  # Full automated proctored IELTS Academic Exam Simulator (L->R->W1->W2->S)
│   ├── writing/page.tsx               # Academic Writing Task 1 (charts/tables) & Task 2
│   ├── speaking/page.tsx              # Speaking Parts 1–3, MediaRecorder + Whisper STT
│   ├── reading/page.tsx               # Split-pane timed Academic Reading exam
│   ├── listening/page.tsx             # Web Speech API multi-speaker Listening simulator
│   ├── vocab/page.tsx                 # Academic Vocab & Collocation Bank + Flashcards
│   ├── history/page.tsx               # Session history & expandable examiner reports
│   └── api/
│       ├── auth/{login,logout}/route.ts # HMAC session login (rate-limited) & logout
│       ├── health/route.ts            # DB + LLM health check (public for Docker HEALTHCHECK)
│       ├── dashboard/route.ts         # Aggregated scores & floor/target status
│       ├── roadmap/route.ts & roadmap/complete/route.ts # 10-day roadmap & step completion
│       ├── writing/{evaluate,generate}/route.ts
│       ├── speaking/{evaluate,generate}/route.ts
│       ├── reading/{submit,generate}/route.ts
│       ├── listening/{submit,generate,audio}/route.ts # Grading, AI scripts, & Edge Neural MP3 TTS
│       ├── sessions/route.ts & sessions/[id]/route.ts
│       └── vocab/route.ts & vocab/[id]/route.ts
├── proxy.ts                           # Next.js 16 route gate enforcing signed session cookies
├── components/
│   ├── Navbar.tsx                     # Top navigation, Practice/Exam switcher, countdown, Sign out
│   ├── TrainingModeContext.tsx        # Global Practice vs Exam mode context persisted in localStorage
│   ├── BandBadge.tsx                  # Band badge & 5.5 floor / 6.5 target status pills
│   ├── RoadmapStepBanner.tsx          # Guided banner & next-step handoff inside modules
│   ├── HighlightablePassage.tsx       # Click-to-highlight Academic Reading passage component
│   └── Task1Visual.tsx                # Bar, Line, Pie chart & Table renderer for Writing Task 1
├── db/
│   ├── schema.ts                      # Drizzle ORM tables: users, practice_sessions, vocab_items, roadmap_progress
│   └── index.ts                       # Singleton pg Pool + idempotent ensureDatabaseReady()
└── lib/
    ├── auth.ts & auth.test.ts         # scrypt password check, HMAC-SHA256 cookies, redirect guard
    ├── roadmap.ts & roadmap.test.ts   # 10-day chronological plan & next-step progression
    ├── ielts-scoring.ts               # Official band math, floor checks, 40-Q conversions
    ├── ielts-scoring.test.ts          # Unit tests (run via `npm test`)
    ├── ielts-content.ts               # Built-in curated Academic prompts, passages, scripts
    ├── tts.ts & tts.test.ts           # Server-side multi-speaker British neural MP3 synthesis (msedge-tts)
    └── llm.ts                         # OpenAI-compatible multi-provider client + Groq Whisper
```

---

## Database Conventions

- **Engine:** PostgreSQL 16 via `pg` + `drizzle-orm`.
- **Schema Bootstrapping:** `ensureDatabaseReady()` in `src/db/index.ts` runs idempotent `CREATE TABLE IF NOT EXISTS` statements and seeds initial academic vocabulary when `vocab_items` is empty. Keep any new tables/columns reflected in **both** `src/db/schema.ts` AND `ensureDatabaseReady()` so Dokploy containers boot cleanly without manual migration steps.
- Never assume `DATABASE_URL` is set during `next build`—database connections must remain lazy at runtime (`export const dynamic = "force-dynamic"` on DB-backed routes).

---

## AI / LLM Conventions

- All LLM calls go through `generateStructuredJson()` / `generateStructuredJsonWithAudio()` in `src/lib/llm.ts` and **must** validate model outputs with a `zod` schema.
- Hybrid routing (benchmarked via Artificial Analysis Intelligence Index v5):
  - **Writing Examiner (`tier: "evaluate"`):** OpenRouter `openai/gpt-6.2-sol` (`reasoning_effort: "high"`, AA Index 55) → `google/gemini-4-hydrogen` (AA Index 51–54) → `meta/muse-ember-1.1:free` (`reasoning_effort: "high"`, AA Index 41, $0.00) → free Groq fallback.
  - **Speaking Native-Audio Examiner:** OpenRouter `google/gemini-4-hydrogen` (`input_audio`, AA Index 51–54) → `meta/muse-ember-1.1:free` (`input_audio`, AA Index 41, $0.00) → `google/gemini-3.8-flash` (AA Index 31) → transcript fallback, paired with free Groq `whisper-large-v3-turbo` verbatim transcription.
  - **Content Generators (`tier: "generate"`):** OpenRouter `meta/muse-ember-1.1:free` (`reasoning_effort: "low"`, AA Index 41, 547 tok/s, $0.00) → free Groq (`llama-3.3-70b-versatile`, `openai/gpt-oss-120b`) → paid OpenRouter `meta/muse-ember` (AA Index 36) fallback.
- Never expose `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, or `DATABASE_URL` to client components (`NEXT_PUBLIC_*` must never hold secrets).
- Keep IELTS evaluator prompts strict and calibrated (do not inflate band scores; enforce word-count minimums for Task 1 ≥150 words and Task 2 ≥250 words).

---

## Infrastructure & Deployment Rules

- **Production Host:** `ssh debian-server` running **Dokploy** + Traefik.
- **Dokploy Project:** `IELTS Trainer` (`production` environment)
  - `ielts-trainer-db` (Compose, `postgres:16-alpine`, internal `dokploy-network` alias `ielts-trainer-db`, persistent volume `ielts-pgdata`).
  - `ielts-trainer-web` (Application, GitHub `ErFjeldheim/IELTS-trainer` branch `main`, `Dockerfile`, port `3000`, domain `https://ielts.fjelldata.com`).
- **Git Workflow:** Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `refactor:`, `test:`).

---

## Verification Checklist Before Pushing

Always run all four checks locally before committing/pushing to `main`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

After pushing to `main`, verify CI passes on GitHub and confirm `https://ielts.fjelldata.com/api/health` returns `{"status":"ok",...}` with both `database.connected: true` and `llm.configured: true`.

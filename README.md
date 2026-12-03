# IELTS Academic Trainer

A self-hosted **IELTS Academic** preparation web application built for a focused exam countdown (**Target: Band 6.5 overall · Minimum floor: Band 5.5 on every sub-test**).

Live deployment: **https://ielts.fjelldata.com**

---

## Features

- **Practice Mode vs. Exam Mode (`/exam` + global switcher)**:
  - **Practice Mode**: Relaxed study mode with manual Start/Pause/Reset timers, Band 6.5+ tips checklists, replayable/seekable Listening audio, and unlimited Speaking retakes.
  - **Exam Mode**: Enforces real IELTS test conditions across every module (auto-starting timers, hidden hints, no pausing, auto-submit at `00:00` even if unfinished), plus a dedicated **Full 4-Part Proctored Exam Simulator (`/exam`)** that pushes you automatically through **Listening → Academic Reading → Writing Task 1 → Writing Task 2 → Speaking → Official Test Report Form** (with official 1/3 Task 1 + 2/3 Task 2 Writing weighting).
- **10-Day Guided Training Roadmap (`/roadmap`)**:
  - Structured chronological study schedule from **Day 1 (Dec 3)** through **Day 10 (Dec 12)** with a single **"Start Training"** / **"Continue Training"** button on both the Dashboard and Roadmap page
  - Deep-links straight into each module (including auto-generated AI practice sets on later days), auto-completes graded steps upon submission, saves progress in PostgreSQL, and hands off immediately to the next chronological step
- **Readiness Dashboard (`/`)**:
  - Exam countdown to **December 12, 2026**
  - Official IELTS overall Band rounding (`0.25 → 0.5`, `0.75 → next whole band`)
  - Per-module readiness meters with explicit **5.5 minimum floor** warnings and **6.5 target** markers
  - Weakest IELTS criteria tracker and recent practice history
- **Academic Writing Lab (`/writing`)**:
  - Timed **Task 1** (20 min · 150+ words) with rendered bar charts & tables and **Task 2** (40 min · 250+ words)
  - AI prompt generator + custom prompt mode
  - Strict IELTS Academic examiner evaluation across all 4 official criteria (Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy), inline grammar corrections, Band 7.0+ paragraph rewrite, and one-click saving of vocabulary upgrades
- **Speaking Studio (`/speaking`)**:
  - **Part 1** interview, **Part 2** Cue Card (with 1-minute prep timer & scratchpad), and **Part 3** abstract discussion
  - In-browser microphone recording (`MediaRecorder`) transcribed via **Groq Whisper (`whisper-large-v3-turbo`)** + optional manual transcript fallback
  - Browser examiner voice playback (`speechSynthesis`), WPM pacing metrics, and full 4-criterion Band feedback
- **Academic Reading Exam (`/reading`)**:
  - Split-pane timed Academic passages with **True/False/Not Given**, **Multiple Choice**, and **Short Answer** questions
  - AI passage generator + instant scoring scaled to the official 40-question IELTS Academic Reading Band table
- **Listening Exam Simulator (`/listening`)**:
  - Multi-speaker Section 3 dialogues & Section 4 academic lectures via Web Speech API
  - **Strict Exam Mode** (1 play only) vs. Study Mode, playback speed control, AI exercise generator, and post-submission transcript review
- **Academic Vocab & Collocation Bank (`/vocab`)** & **History (`/history`)**:
  - Pre-seeded Band 6.5–7.5 academic expressions, flashcard quiz mode, mastery tracking, and full expandable history of past evaluations

---

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **Database:** PostgreSQL 16 + Drizzle ORM (auto-bootstrapping schema on startup)
- **AI / LLM & Speech-to-Text:** OpenAI-compatible SDK targeting **Groq** (`llama-3.3-70b-versatile`, fallback `openai/gpt-oss-120b`, and `whisper-large-v3-turbo` for Speaking audio), with optional **OpenRouter** / **Gemini** fallbacks
- **Hosting & CI/CD:** Docker standalone build on **Dokploy** (`debian-server`, Traefik + Let's Encrypt HTTPS) + GitHub Actions CI/CD

---

## Local Development

### Prerequisites

- Node.js 22+
- PostgreSQL 16 (or Docker)
- Free Groq API key from [console.groq.com](https://console.groq.com)

### Setup

```bash
cp .env.example .env.local
# Fill in DATABASE_URL and GROQ_API_KEY in .env.local

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The database tables (`practice_sessions`, `vocab_items`) and initial academic vocabulary items are created automatically on first request.

### Useful Commands

```bash
npm run lint        # Run ESLint
npm run typecheck   # Run TypeScript type checks
npm test            # Run unit tests (IELTS scoring & rounding rules)
npm run build       # Build production standalone Next.js bundle
```

---

## Environment Variables

See [`.env.example`](.env.example) for the complete reference:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | *(required)* |
| `LLM_PROVIDER` | Primary provider (`groq`, `openrouter`, `gemini`) | `groq` |
| `GROQ_API_KEY` | Free Groq API key (LLM + Whisper STT) | *(required for AI)* |
| `GROQ_MODEL` | Primary Groq LLM model ID | `llama-3.3-70b-versatile` |
| `GROQ_FALLBACK_MODEL` | Secondary Groq LLM fallback | `openai/gpt-oss-120b` |
| `GROQ_WHISPER_MODEL` | Groq Whisper speech-to-text model | `whisper-large-v3-turbo` |
| `OPENROUTER_API_KEY` | Optional OpenRouter fallback key | *(optional)* |
| `GEMINI_API_KEY` | Optional Google Gemini fallback key | *(optional)* |
| `NEXT_PUBLIC_EXAM_DATE` | Exam date (`YYYY-MM-DD`) | `2026-12-12` |
| `NEXT_PUBLIC_TARGET_BAND` | Target overall Band score | `6.5` |
| `NEXT_PUBLIC_MIN_SUBTEST_BAND` | Minimum Band floor per sub-test | `5.5` |
| `AUTH_USERNAME` | Single-user login username | *(required)* |
| `AUTH_PASSWORD_HASH` | Salted `scrypt` password hash (`scrypt:<salt>:<hash>`) | *(required in prod)* |
| `AUTH_PASSWORD` | Plaintext password fallback (local dev only) | *(optional)* |
| `AUTH_SECRET` | Secret key (≥16 chars) used to sign `HttpOnly` HMAC session cookies | *(required)* |

---

## Deployment (Dokploy)

Production runs on `debian-server` inside Dokploy project **`IELTS Trainer`**:

1. **`ielts-trainer-db`**: `postgres:16-alpine` (Compose service) on `dokploy-network` with DNS alias `ielts-trainer-db` and persistent volume `ielts-pgdata`.
2. **`ielts-trainer-web`**: Multi-stage `Dockerfile` build from `ErFjeldheim/IELTS-trainer` (`main` branch), routed via Traefik with Let's Encrypt TLS to `https://ielts.fjelldata.com`.
3. **CI/CD**: GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, Next.js build, and Docker image verification on every push/PR to `main`. Dokploy auto-deploys on push to `main` (and supports an optional `DOKPLOY_DEPLOY_WEBHOOK` repository secret).

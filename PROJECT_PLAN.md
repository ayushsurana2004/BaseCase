# Project Plan — BaseCase

## Goal
Build ONE unified DSA practice & analytics platform combining:
1. **A to Z** (`striver-a2z`, 356 problems)
2. **Master Plan** (`striver-180`, 179 pattern-based problems)
3. **LeetCode Problem Bank** (`leetcode-bank`, 3,348 unlocked problems)

## Milestones
1. **Database & Domain Architecture**: Normalized PostgreSQL/H2 schema via Flyway (`V1`–`V3`), separating `Question` from `SheetQuestion`, `UserQuestionProgress`, and `QuestionAttempt`.
2. **Verified Sheet Datasets**: Curated `a2z_questions.json` (356), `striver_180_questions.json` (179), and `leetcode_bank.json` (3,348) with direct LeetCode/GFG problem URLs, detailed descriptions, parameterized starter code, and `functionMeta`.
3. **Authentication & Isolation**: JWT authentication (`AuthService`, `JwtAuthFilter`) with a pre-seeded demo account (`ayush@strivertracker.dev`) and strict per-user data isolation.
4. **In-App Compiler & Editor**: Multi-language runner (`CodeExecutionService` with local `g++`/`javac`/`python3`/`node` + Wandbox fallback), `ErrorHintService`, auto-closing brackets/quotes, smart indentation, and question-specific `TEST_BASE_CASES`.
5. **Attempt & Accuracy Engine**: Audit-friendly append-only `QuestionAttempt` history, automatic `SOLVED` transition on first `ACCEPTED`, and sheet/topic/difficulty/language accuracy metrics.
6. **Unified Dashboard & Questions UI**: React + Tailwind CSS UI (light & gradient dark mode) with overall stats, sheet cards, difficulty distribution, pattern analysis, weak areas, recent activity, full filtering/sorting, and direct LeetCode/GFG links.
7. **Testing & Cloud Hosting Readiness**: Integration tests (`DsaTrackerIntegrationTest`), multi-stage `backend/Dockerfile`, `render.yaml`, `frontend/vercel.json`, and Neon PostgreSQL support.

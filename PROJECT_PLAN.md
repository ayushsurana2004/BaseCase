# Project Plan — Dual Striver Sheets DSA Tracker

## Goal
Build ONE unified DSA tracking platform containing TWO independent Striver sheets:
1. **Striver's A2Z DSA Sheet** (356 problems across 18 steps)
2. **Striver's 180 – Master DSA Patterns** (182 problems across 28 pattern-based days)

## Milestones
1. **Database & Domain Architecture**: Normalized PostgreSQL/H2 schema via Flyway (`V1__init_schema.sql`), separating `Question` from `SheetQuestion`, `UserQuestionProgress`, and `QuestionAttempt`.
2. **Verified Sheet Datasets**: Curated `a2z_questions.json` and `striver_180_questions.json` with 374 unique questions and 164 shared overlaps.
3. **Authentication & Isolation**: JWT authentication (`AuthService`, `JwtAuthFilter`) with a pre-seeded demo account (`ayush@strivertracker.dev`) and strict per-user data isolation.
4. **Attempt & Accuracy Engine**: Audit-friendly append-only `QuestionAttempt` history, automatic `SOLVED` transition on first `ACCEPTED`, and accurate sheet/topic/difficulty/language accuracy metrics.
5. **Unified Dashboard & Questions UI**: React + Tailwind CSS dashboard featuring overall stats, independent sheet cards, difficulty distribution, pattern analysis, weak areas, recent activity, full filtering/sorting, and submission history.
6. **Testing & Hosting Readiness**: Integration tests (`DsaTrackerIntegrationTest`), multi-stage `Dockerfile`, `docker-compose.yml`, and `render.yaml` for free cloud hosting.

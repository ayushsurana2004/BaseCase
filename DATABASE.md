# Database Schema — Striver DSA Tracker

Managed via Flyway migrations in `backend/src/main/resources/db/migration/V1__init_schema.sql`.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `users` | Authenticated user accounts | `email` UNIQUE |
| `sheets` | DSA sheet catalogues (`striver-a2z`, `striver-180`) | `slug` UNIQUE |
| `topics` | Canonical DSA topics (`Arrays`, `Dynamic Programming`, etc.) | `slug` UNIQUE |
| `questions` | Canonical unique problems (deduplicated across sheets) | `slug` UNIQUE |
| `sheet_questions` | Joins `sheets` and `questions` with sheet-specific chapter, section, pattern, and order | `UNIQUE(sheet_id, question_id)` |
| `user_question_progress` | Per-user, per-sheet-question status, favourite, revision, notes, and timestamps | `UNIQUE(user_id, sheet_question_id)` |
| `question_attempts` | Append-only submission history (language, result, timestamp, notes, code) | `UNIQUE(user_id, sheet_question_id, attempt_number)` |

## Metric Formulas
- **Completion %**: `solved_questions / total_questions * 100`
- **Submission Accuracy %**: `accepted_submissions / total_submissions * 100` (returns `null` -> `N/A` when `total_submissions == 0`)
- **Average Attempts to Solve**: `AVG(first_accepted_attempt_number)` across solved sheet-questions with attempts.

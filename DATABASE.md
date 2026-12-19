# Database Schema — BaseCase

Managed via Flyway migrations in `backend/src/main/resources/db/migration/`:
- `V1__init_schema.sql`: Core normalized tables and indexes.
- `V2__add_sample_testcases.sql`: Sample input/output and starter code columns on `questions`.
- `V3__add_function_metadata.sql`: Structured `function_meta` column on `questions` for driver generation.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `users` | Authenticated user accounts | `email` UNIQUE |
| `sheets` | DSA tracks (`striver-a2z`, `striver-180`, `leetcode-bank`) | `slug` UNIQUE |
| `topics` | Canonical DSA topics (`Arrays`, `Dynamic Programming`, etc.) | `slug` UNIQUE |
| `questions` | Canonical unique problems (deduplicated across sheets, with descriptions, URLs, sample I/O, starter code, and function metadata) | `slug` UNIQUE |
| `sheet_questions` | Joins `sheets` and `questions` with sheet-specific chapter, section, pattern, and order | `UNIQUE(sheet_id, question_id)` |
| `user_question_progress` | Per-user, per-sheet-question status, favourite, revision, notes, and timestamps | `UNIQUE(user_id, sheet_question_id)` |
| `question_attempts` | Append-only submission history (language, result, timestamp, notes, code) | `UNIQUE(user_id, sheet_question_id, attempt_number)` |

## Metric Formulas
- **Completion %**: `solved_questions / total_questions * 100`
- **Submission Accuracy %**: `accepted_submissions / total_submissions * 100` (returns `null` → `N/A` when `total_submissions == 0`)
- **Average Attempts to Solve**: `AVG(first_accepted_attempt_number)` across solved sheet-questions with attempts.

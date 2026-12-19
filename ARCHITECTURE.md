# Architecture — BaseCase

## Overview
A decoupled full-stack architecture optimized for local development and free cloud hosting (**Vercel** frontend + **Render/Koyeb** Docker backend + **Neon** PostgreSQL):
- **Backend**: Spring Boot 3.4.3 (Java 22, Spring Web, Spring Data JPA, Spring Security + JJWT, Flyway).
- **Frontend**: React 18 + Vite + Tailwind CSS + Lucide Icons (`frontend/vercel.json` for SPA routing, `VITE_API_URL` for production API calls).
- **Database**: PostgreSQL (Neon in production via `DATABASE_URL` / `DATABASE_DRIVER=org.postgresql.Driver`), H2 in PostgreSQL compatibility mode (`./data/dsa_tracker`) for zero-setup local dev & tests.

## Backend Layers (`backend/src/main/java/com/striver/dsatracker/`)
- `config/`: `SecurityConfig`, `JwtService`, `JwtAuthFilter`, `DataSeeder` (seeds `striver-a2z`, `striver-180`, `leetcode-bank`, demo user, and syncs metadata on startup).
- `entity/`: `User`, `Sheet`, `Topic`, `Question`, `SheetQuestion`, `UserQuestionProgress`, `QuestionAttempt`.
- `repository/`: `JOIN FETCH` queries in `SheetQuestionRepository`, `UserQuestionProgressRepository`, and `QuestionAttemptRepository` to prevent N+1 queries.
- `service/`: `AuthService`, `SheetService`, `ProgressService`, `AttemptService`, `DashboardService`, `CodeExecutionService`, `ErrorHintService`, `EditorialService`, `LeetCodeSyncService`.
- `controller/`: `AuthController`, `SheetController`, `ProgressController`, `AttemptController`, `DashboardController`, `CodeExecutionController`, `HealthController` (`/api/health` with `SELECT 1` DB check), `SpaController`.

## Key Design Decisions
- **Unique vs Sheet Entries**: `Question` stores canonical problem metadata (`slug` unique, descriptions, sample I/O, `functionMeta`, `starterCode`, `leetcodeUrl`, `gfgUrl`). `SheetQuestion` maps a question into a specific sheet (`(sheet_id, question_id)` unique).
- **Independent Progress & Attempts**: `UserQuestionProgress` and `QuestionAttempt` reference `sheet_question_id`, ensuring solving a problem in one sheet never mutates progress in another.
- **In-App Code Execution**: `CodeExecutionService` wraps `Solution` methods with a stdin/stdout driver using `functionMeta`, runs locally via `g++ -std=c++17`, `javac`/`java`, `python3`, or `node` (both on macOS dev and inside `backend/Dockerfile`), and falls back to Wandbox if a local binary is unavailable.
- **Transactional Integrity**: `AttemptService.recordAttempt` runs in `@Transactional`, atomically appending the attempt and updating `UserQuestionProgress`.

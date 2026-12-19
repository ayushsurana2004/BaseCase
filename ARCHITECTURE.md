# Architecture — Striver DSA Tracker

## Overview
A monolithic full-stack architecture optimized for both local development and single-container free cloud hosting:
- **Backend**: Spring Boot 3.4.3 (Java 22, Spring Web, Spring Data JPA, Spring Security + JJWT, Flyway).
- **Frontend**: React 18 + Vite + Tailwind CSS + Lucide Icons.
- **Database**: PostgreSQL 16+ in production (`prod` profile), H2 (PostgreSQL compatibility mode) for zero-setup local dev & tests.

## Backend Layers
- `config/`: `SecurityConfig`, `JwtService`, `JwtAuthFilter`, `DataSeeder`.
- `entity/`: `User`, `Sheet`, `Topic`, `Question`, `SheetQuestion`, `UserQuestionProgress`, `QuestionAttempt`.
- `repository/`: `JOIN FETCH` queries in `SheetQuestionRepository`, `UserQuestionProgressRepository`, and `QuestionAttemptRepository` to prevent N+1 queries.
- `service/`: `AuthService`, `SheetService`, `ProgressService`, `AttemptService`, `DashboardService`.
- `controller/`: REST endpoints under `/api/**` + `SpaController` forwarding React Router routes to `index.html`.

## Key Design Decisions
- **Unique vs Sheet Entries**: `Question` stores canonical problem metadata (`slug` unique). `SheetQuestion` maps a question into a specific sheet (`(sheet_id, question_id)` unique).
- **Independent Progress & Attempts**: `UserQuestionProgress` and `QuestionAttempt` reference `sheet_question_id`, ensuring solving a problem in A2Z never mutates Striver's 180 progress.
- **Transactional Integrity**: `AttemptService.recordAttempt` runs in `@Transactional`, atomically appending the attempt and updating `UserQuestionProgress`.

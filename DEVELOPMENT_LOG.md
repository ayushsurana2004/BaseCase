# Development Log

## 2026-12-19
- Initialized workspace and designed normalized Flyway schema (`V1__init_schema.sql`).
- Generated verified datasets: `a2z_questions.json` (356 questions) and `striver_180_questions.json` (182 questions), with 164 overlapping problems and 374 unique problems.
- Implemented Spring Boot entities, repositories (`JOIN FETCH`), JWT auth, `DataSeeder` (including demo user `Ayush`), `AttemptService`, `ProgressService`, `SheetService`, and `DashboardService`.
- Built React + Tailwind CSS frontend (`DashboardPage`, `QuestionsPage`, `QuestionDetailPage`, `AnalyticsPage`, `NotesPage`, `SettingsPage`, `LoginPage`, `RegisterPage`).
- Verified backend integration tests (`DsaTrackerIntegrationTest`: 2/2 passing) and frontend production build (`vite build`).
- Added `Dockerfile`, `docker-compose.yml`, and `render.yaml` for free hosting.

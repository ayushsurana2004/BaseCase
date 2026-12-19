# Development Log

## 2026-12-19
- Built normalized Flyway schema (`V1__init_schema.sql`, `V2__add_sample_testcases.sql`, `V3__add_function_metadata.sql`) supporting H2 (dev) and PostgreSQL (prod).
- Curated and synced datasets: `a2z_questions.json` (356), `striver_180_questions.json` (179), and `leetcode_bank.json` (3,348) with direct LeetCode `/problems/.../` and GeeksforGeeks `/problems/.../1` URLs.
- Rebranded platform to **BaseCase** (`A to Z`, `Master Plan`, `LeetCode Problem Bank`) with light/dark theme support and unified dashboard analytics.
- Added in-app code editor & compiler (`CodeExecutionService` using local `g++`/`javac`/`python3`/`node` + Wandbox fallback, `ErrorHintService`), auto-closing brackets/quotes, Enter auto-indentation, and question-specific `TEST_BASE_CASES` (`frontend/src/utils/baseCases.js`).
- Replaced per-question Favourite actions with direct **LeetCode** / **GFG** practice links on `QuestionsPage` and `QuestionDetailPage`.
- Verified backend tests (`DsaTrackerIntegrationTest`: 3/3 passing) and frontend production build (`vite build`).
- Added `backend/Dockerfile`, `backend/.dockerignore`, `frontend/vercel.json`, `VITE_API_URL` support, `/api/health` DB check, and `render.yaml` for **Neon + Render + Vercel** hosting, and pushed to `https://github.com/ayushsurana2004/BaseCase.git`.

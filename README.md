# BaseCase

A unified full-stack DSA practice platform combining **A to Z** (356 problems), **Master Plan** (179 pattern-based problems), and the **LeetCode Problem Bank** (3,348 unlocked problems) inside one workspace—with independent sheet progress, an in-app multi-language compiler, smart error hints, direct LeetCode/GFG practice links, submission attempt history, and pattern/accuracy analytics.

## Live Links
- **Frontend (Vercel)**: https://basecase-frontend-two.vercel.app
- **Backend API (Render)**: https://basecase-w2iy.onrender.com
- **Health Check**: https://basecase-w2iy.onrender.com/api/health

## Features
- **Three Curated Tracks**:
  - **A to Z** (`striver-a2z`, 356 problems) — step-by-step DSA curriculum.
  - **Master Plan** (`striver-180`, 179 problems) — topic & pattern-based mastery track.
  - **LeetCode Problem Bank** (`leetcode-bank`, 3,348 problems) — unlocked LeetCode problems organized by topic & difficulty.
- **In-App Code Editor & Compiler**:
  - Supports **C++ (GCC)**, **Java**, **Python 3**, and **JavaScript (Node)** with pre-populated parameterized `Solution` templates.
  - Local compiler execution (`g++ -std=c++17`, `javac`/`java`, `python3`, `node`) with timeouts and automatic Wandbox API fallback.
  - Auto-closing brackets/quotes (`{}`, `()`, `[]`, `<>`, `""`, `''`), Enter auto-indentation, question-specific `TEST_BASE_CASES`, and `ErrorHintService` debugging hints.
- **Direct Practice Links**: Direct links to each problem's **LeetCode** or **GeeksforGeeks** page alongside built-in editorial solutions and personal notes.
- **Unified Analytics & Attempt History**: Track every submission (`ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `RUNTIME_ERROR`, `COMPILATION_ERROR`), accuracy by sheet/topic/difficulty/language, weak areas, and recent activity.

## Run Locally

```bash
# Terminal 1: Backend (http://localhost:8080, zero-setup H2 database)
cd backend && mvn spring-boot:run

# Terminal 2: Frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

Use the **"Instant Demo Login as Ayush"** button on `/login` (or `ayush@strivertracker.dev` / `demo1234`), or register a new account.

## Free Cloud Hosting (Neon + Render + Vercel)
1. **Database ([Neon](https://neon.tech))**: Create a PostgreSQL project and configure `DATABASE_URL` (`jdbc:postgresql://<host>/<db>?sslmode=require`), `DATABASE_USERNAME`, and `DATABASE_PASSWORD`.
2. **Backend ([Render](https://render.com))**: Deploy `backend/Dockerfile` (or use `render.yaml` Blueprint) with `PORT=8080`, `DATABASE_DRIVER=org.postgresql.Driver`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, and Health Check Path `/api/health`.
3. **Frontend ([Vercel](https://vercel.com))**: Import `frontend/` (Vite + `frontend/vercel.json` SPA rewrites) and set `VITE_API_URL` to your Render backend URL.

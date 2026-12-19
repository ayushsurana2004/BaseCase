# Striver DSA Tracker (A2Z + Striver's 180)

A unified full-stack DSA tracking platform supporting **Striver's A2Z DSA Sheet** (356 problems) and **Striver's 180 – Master DSA Patterns** (182 problems) with independent progress, audit-friendly submission attempt tracking, and pattern/accuracy analytics.

## Run Locally

### Option 1: Local Dev (Zero-setup H2 database)
```bash
# Terminal 1: Backend (runs on http://localhost:8080)
cd backend && mvn spring-boot:run

# Terminal 2: Frontend (runs on http://localhost:5173)
cd frontend && npm install && npm run dev
```
Use the **"Instant Demo Login as Ayush"** button on `/login` (or `ayush@strivertracker.dev` / `demo1234`), or register a new account.

### Option 2: Docker Compose (PostgreSQL + App)
```bash
docker compose up --build
```
Open `http://localhost:8080`.

## Free Cloud Hosting (Render)
1. Push this repository to GitHub.
2. On [Render](https://render.com), click **New → Blueprint** and select this repo (`render.yaml` configures a free PostgreSQL database and free Docker web service automatically).
3. Or deploy the `Dockerfile` to **Koyeb**, **Railway**, or **Fly.io** with `SPRING_PROFILES_ACTIVE=prod`, `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, and `JWT_SECRET`.

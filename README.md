# RythuVani AI (రైతు వాణి)

**Your Voice. Your Farm. Your Prosperity.**

A multilingual, voice-first AI-powered agriculture and rural prosperity platform built for small and marginal Indian farmers.

---

## Supported Languages
- **Telugu** (`te` — తెలుగు)
- **Hindi** (`hi` — हिन्दी)
- **Tamil** (`ta` — தமிழ்)
- **Kannada** (`kn` — ಕನ್ನಡ)
- **English** (`en`)

---

## Seven Core Modules
1. **VoiceKrishi** — Multilingual agricultural assistant (`@google/genai` + BHASHINI adapter with browser speech fallback)
2. **JalAdvisor** — Transparent, weather-aware irrigation and water conservation advisor
3. **CropDoctor** — Camera/photo crop symptom triage with safety guardrails and KVK referral
4. **WeatherMitra** — Hyperlocal 7-day forecasts & geocoding via Open-Meteo (with `WeatherProvider` abstraction for IMD)
5. **MarketMitra** — Mandi prices and market comparisons via `data.gov.in` / AGMARKNET (with clearly labeled sample fallback)
6. **SchemeMitra** — Curated official government welfare scheme catalogue (`gov.in` portals)
7. **GramUdyam** — Rural livelihood ideas + deterministic cost/revenue/margin calculator

---

## Tech Stack
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, React Router, Lucide React, PWA Manifest & Service Worker
- **Backend:** Node.js, Express, TypeScript, Zod, Helmet, CORS, Express Rate Limit, Multer
- **Database:** MongoDB Atlas with Mongoose ODM (falls back to Demo In-Memory Persistence Adapter when unconfigured)
- **AI & Speech:** Google Gemini (`@google/genai`), BHASHINI ULCA Pipeline Adapter

---

## Local Installation & Running

### Prerequisites
- Node.js `>= 20.0.0` (verified on Node `v24.20.0`)
- npm `>= 10.0.0`

### Setup Steps
1. **Install dependencies once from the project root:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional — runs in clearly labelled Demo Mode without keys):**
   - Copy the backend template to `server/.env` (only if `server/.env` does not already exist — never overwrite an existing `.env` file):
     ```bash
     cp server/.env.example server/.env
     ```
   - Or copy the root template `.env.example` to `.env` for shared local config (`server/.env` takes precedence when both exist).
   - **Security:** All API secrets (`MONGODB_URI`, `GEMINI_API_KEY`, `BHASHINI_USER_ID`, `BHASHINI_ULCA_API_KEY`, `BHASHINI_INFERENCE_API_KEY`, `DATA_GOV_IN_API_KEY`) are loaded server-side via `dotenv` and accessed strictly through backend `process.env` — never exposed to React or Vite (`VITE_*` variables are public client configuration only).
   - **Startup Warnings & Demo Mode:** Missing optional credentials emit explicit `[Env Warning]` messages at server startup and automatically enable clearly labelled **Demo Mode** fallbacks.

3. **Run both Frontend and Backend in development:**
   ```bash
   npm run dev
   ```
   Or run each workspace individually:
   ```bash
   npm run dev:server   # Express API on http://localhost:5000
   npm run dev:client   # React + Vite app on http://localhost:5173
   ```
   - Health & capability endpoint: `http://localhost:5000/api/health`

4. **Run tests, typechecks, and production builds:**
   ```bash
   npm test --workspace=server
   npm run typecheck
   npm run build
   npm start            # Start compiled server (server/dist/index.js)
   ```

---

## Documentation
- [Project Specification](docs/PROJECT_SPEC.md)
- [Implementation Progress](docs/PROGRESS.md)
- [External Data Sources & Verification](docs/DATA_SOURCES.md)
- [Deployment Guide (Vercel + Render + MongoDB Atlas)](docs/DEPLOYMENT.md)
- [Integration Test Report](docs/TEST_REPORT.md)
- [3-Minute Hackathon Demo Guide](docs/DEMO_GUIDE.md)

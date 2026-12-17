# RythuVani AI — GitHub & Public Deployment Guide

This guide provides the exact build settings, start commands, CORS configuration, security checklist, and environment variables for deploying **RythuVani AI**:
- **Frontend (`client/`):** Vercel (`React` + `Vite` + `TypeScript` + `Tailwind CSS`)
- **Backend (`server/`):** Render (`Node.js` + `Express` + `TypeScript`)
- **Database:** MongoDB Atlas (optional — automatically falls back to Demo In-Memory Persistence Adapter when `MONGODB_URI` is unset)

---

## 1. Repository Layout & Local Scripts

```text
rythuvani-ai/
├── client/                  # Frontend (Vercel Root Directory: client)
│   ├── src/
│   ├── package.json         # @rythuvani/client
│   ├── vercel.json          # SPA rewrite rule (/(.*) -> /index.html)
│   └── .env.example         # Safe Vite public env template
├── server/                  # Backend (Render Root Directory: server or .)
│   ├── src/
│   ├── package.json         # @rythuvani/server
│   └── .env.example         # Server env template (never commit server/.env)
├── docs/
├── .env.example             # Root env template
├── .gitignore               # Excludes .env*, node_modules/, dist/, uploads/, keys
├── DEPLOYMENT.md            # This guide (synced with docs/DEPLOYMENT.md)
└── package.json             # npm workspace monorepo root
```

Root workspace commands:
- Development (both client + server): `npm run dev`
- Typecheck (both workspaces): `npm run typecheck`
- Production build (server + client): `npm run build`
- Backend unit/API tests: `npm test --workspace=server`

---

## 2. GitHub Pre-Push Safety Checklist

Before running `git init` / `git push`:

1. Confirm `.gitignore` excludes:
   - `.env`, `.env.*`, `.env.local`, `.env.*.local`
   - `client/.env`, `client/.env.*`, `server/.env`, `server/.env.*`
   - `*.pem`, `*.key`
   - `node_modules/`, `client/node_modules/`, `server/node_modules/`
   - `dist/`, `client/dist/`, `server/dist/`, `*.tsbuildinfo`
   - `uploads/`, `server/uploads/`, `tmp/`, `logs/`, `*.log`
2. Confirm safe example templates remain tracked:
   - `.env.example`
   - `client/.env.example`
   - `server/.env.example`
3. Run `git status` after `git init` and `git add` (before `git commit`) to verify `server/.env` and any local secrets are NOT staged.

---

## 3. MongoDB Atlas Setup (Database)

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster in an India region (e.g., Mumbai `ap-south-1`).
2. Under **Database Access**, create a database user with `readWriteAnyDatabase` or scoped `readWrite` permissions on the `rythuvani` database.
3. Under **Network Access**, allow your Render outbound IP addresses (or `0.0.0.0/0` for initial public demo deployment, tightening later).
4. Copy the Mongoose connection string (`MONGODB_URI`):
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/rythuvani?retryWrites=true&w=majority
   ```
   > If `MONGODB_URI` is omitted, the backend automatically starts with the Demo In-Memory Persistence Adapter (`persisted: false`) and labels all records as Demo Mode.

---

## 4. Backend Deployment on Render (`server/`)

1. Push the repository to GitHub.
2. In Render, click **New +** → **Web Service** and connect the GitHub repository.
3. Choose either configuration below:

### Option A — Monorepo Root (`.`) *(Recommended)*
- **Root Directory:** `.` *(leave blank)*
- **Runtime:** `Node` (Node `>=20.0.0`)
- **Build Command:** `npm install && npm run build --workspace=server`
- **Start Command:** `npm run start --workspace=server`
- **Health Check Path:** `/api/health`

### Option B — Server Directory (`server`)
- **Root Directory:** `server`
- **Runtime:** `Node` (Node `>=20.0.0`)
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

4. Add the Backend Environment Variables in Render (Section 6).
5. Verify the live backend:
   ```text
   https://<your-render-service>.onrender.com/api/health
   ```
   Confirm HTTP `200` and check `database.statusLabel` and `capabilities`.

---

## 5. Frontend Deployment on Vercel (`client/`)

`client/vercel.json` is configured so React Router deep links rewrite cleanly to `/index.html`.

1. In Vercel, click **Add New Project** and import the GitHub repository.
2. Configure the Vercel project settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `client`
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build` *(executes `tsc -b && vite build`)*
   - **Output Directory:** `dist`
3. Set Vercel Environment Variables:
   - `VITE_API_BASE_URL`: `https://<your-render-service>.onrender.com/api`
   - `VITE_APP_NAME`: `RythuVani AI`
4. Deploy and copy your Vercel URL (e.g., `https://rythuvani-ai.vercel.app`).
5. Update `CLIENT_ORIGIN` in Render to include your Vercel production URL (and optionally preview wildcard), then redeploy/restart Render:
   ```text
   https://rythuvani-ai.vercel.app,https://*.vercel.app,http://localhost:5173
   ```

> **CORS Behavior (`server/src/app.ts`):** The backend strips trailing slashes from `CLIENT_ORIGIN` entries and incoming `Origin` headers, sets `trust proxy` to `1` for Render/Vercel proxies, enables `credentials: true`, and supports wildcard host patterns (such as `https://*.vercel.app`) for Vercel preview deployments.

---

## 6. Deployment Environment Variables

### Backend (`server` / Render)
*Keep all secrets server-side in Render Environment Variables — never in `client/`.*

| Variable | Required? | Purpose | Default / Fallback |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes (prod) | Runtime mode (`production`) | `development` |
| `PORT` | Auto on Render | HTTP listen port | `5000` |
| `CLIENT_ORIGIN` | Yes (prod) | Comma-separated allowed CORS origins (supports `https://*.vercel.app`) | `http://localhost:5173` |
| `DEMO_MODE` | Optional | `auto` \| `true` \| `false` | `auto` |
| `MONGODB_URI` | Recommended | MongoDB Atlas connection string | Demo In-Memory Adapter |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key (`@google/genai`) | Demo Mode notice |
| `GEMINI_MODEL` | Optional | Gemini model ID | `gemini-2.5-flash` |
| `BHASHINI_USER_ID` | Optional | BHASHINI ULCA user ID | Browser speech fallback |
| `BHASHINI_ULCA_API_KEY` | Optional | BHASHINI ULCA API key | Browser speech fallback |
| `BHASHINI_INFERENCE_API_KEY` | Optional | Optional Dhruva inference override key | Retrieved via Pipeline Config |
| `BHASHINI_PIPELINE_ID` | Optional | Specific BHASHINI pipeline ID | Discovered via Pipeline Search |
| `BHASHINI_PIPELINE_URL` | Optional | ULCA search/config endpoint | `https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline` |
| `DATA_GOV_IN_API_KEY` | Optional | `data.gov.in` AGMARKNET API key | Clearly labelled sample mandi data |
| `DATA_GOV_IN_RESOURCE_ID` | Optional | `data.gov.in` resource UUID | `9ef84268-d588-465a-a308-a864a43d0070` |
| `OPEN_METEO_BASE_URL` | Optional | Open-Meteo Forecast base URL | `https://api.open-meteo.com/v1` |
| `RATE_LIMIT_WINDOW_MS` | Optional | Rate limit window in ms | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Optional | Max requests per IP per window | `100` |
| `MAX_UPLOAD_SIZE_MB` | Optional | Max Multer image upload size in MB | `5` |

### Frontend (`client` / Vercel)
*Only public `VITE_*` variables belong here.*

| Variable | Required? | Purpose | Default |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes (prod) | Full Render backend `/api` base URL | `/api` (local Vite proxy) |
| `VITE_APP_NAME` | Optional | Public application display name | `RythuVani AI` |

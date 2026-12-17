# RythuVani AI — Deployment Guide

This guide covers deploying **RythuVani AI** with:
- **Frontend (`client/`):** Vercel
- **Backend (`server/`):** Render
- **Database:** MongoDB Atlas

---

## 1. MongoDB Atlas Setup (Database)

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster in an India region (e.g., Mumbai `ap-south-1`).
2. Under **Database Access**, create a database user with `readWriteAnyDatabase` or scoped `readWrite` permissions on the `rythuvani` database.
3. Under **Network Access**, allow your Render outbound IP addresses (or `0.0.0.0/0` for initial hackathon deployment, tightening later).
4. Copy the Mongoose connection string (`MONGODB_URI`), e.g.:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/rythuvani?retryWrites=true&w=majority
   ```
   > If `MONGODB_URI` is omitted, the backend automatically starts with the Demo In-Memory Persistence Adapter (`persisted: false`) and labels all records as Demo Mode.

---

## 2. Backend Deployment on Render (`server/`)

1. Push the repository to GitHub/GitLab.
2. In Render, click **New +** → **Web Service** and connect the repository.
3. Configure the Render service settings (either option works):
   - **Option A — Monorepo Root (Recommended):**
     - **Root Directory:** `.` *(blank)*
     - **Runtime:** `Node` (`>=20.0.0`)
     - **Build Command:** `npm install && npm run build --workspace=server`
     - **Start Command:** `npm run start --workspace=server`
     - **Health Check Path:** `/api/health`
   - **Option B — Server Directory:**
     - **Root Directory:** `server`
     - **Runtime:** `Node` (`>=20.0.0`)
     - **Build Command:** `npm install && npm run build`
     - **Start Command:** `npm start`
     - **Health Check Path:** `/api/health`
4. Add Environment Variables in Render (see Section 4 below).
5. Verify deployment by opening:
   ```text
   https://<your-render-service>.onrender.com/api/health
   ```
   Confirm HTTP `200` and inspect `database.statusLabel` and `capabilities`.

---

## 3. Frontend Deployment on Vercel (`client/`)

`client/vercel.json` is included so React Router deep links rewrite cleanly to `/index.html`.

1. In Vercel, click **Add New Project** and import the repository.
2. Configure the Vercel project settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `client`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Set Vercel Environment Variables:
   - `VITE_API_BASE_URL`: `https://<your-render-service>.onrender.com/api`
   - `VITE_APP_NAME`: `RythuVani AI`
4. Deploy and copy your Vercel production URL (e.g., `https://rythuvani-ai.vercel.app`).
5. Update `CLIENT_ORIGIN` on Render to include your Vercel URL (e.g., `https://rythuvani-ai.vercel.app,https://*.vercel.app,http://localhost:5173`). Trailing slashes are stripped automatically and wildcard host patterns such as `https://*.vercel.app` are supported for preview deployments.

---

## 4. Environment Variable Checklist

### Backend (`server` / Render)
| Variable | Required? | Purpose | Default / Fallback |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes (prod) | Runtime mode (`production`) | `development` |
| `PORT` | Auto on Render | HTTP listen port | `5000` |
| `CLIENT_ORIGIN` | Yes (prod) | Comma-separated allowed CORS origins | `http://localhost:5173` |
| `DEMO_MODE` | Optional | `auto` \| `true` \| `false` | `auto` |
| `MONGODB_URI` | Recommended | MongoDB Atlas URI | Demo In-Memory Adapter |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key (`@google/genai`) | Demo Mode notice |
| `GEMINI_MODEL` | Optional | Gemini model ID | `gemini-2.5-flash` |
| `BHASHINI_USER_ID` | Optional | BHASHINI ULCA user ID | Browser speech fallback |
| `BHASHINI_ULCA_API_KEY` | Optional | BHASHINI ULCA API key | Browser speech fallback |
| `BHASHINI_INFERENCE_API_KEY` | Optional | Optional Dhruva inference override key | Retrieved via Pipeline Config |
| `BHASHINI_PIPELINE_ID` | Optional | Specific BHASHINI pipeline ID | Discovered via Pipeline Search |
| `BHASHINI_PIPELINE_URL` | Optional | ULCA search/config endpoint | Official MeitY ULCA URL |
| `DATA_GOV_IN_API_KEY` | Optional | `data.gov.in` AGMARKNET key | Clearly labeled sample mandi data |
| `DATA_GOV_IN_RESOURCE_ID` | Optional | `data.gov.in` resource UUID | `9ef84268-d588-465a-a308-a864a43d0070` |
| `OPEN_METEO_BASE_URL` | Optional | Open-Meteo Forecast base URL | `https://api.open-meteo.com/v1` |
| `RATE_LIMIT_WINDOW_MS` | Optional | Rate limit window in ms | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Optional | Max requests per IP per window | `100` |
| `MAX_UPLOAD_SIZE_MB` | Optional | Max Multer upload size in MB | `5` |

### Frontend (`client` / Vercel)
| Variable | Required? | Purpose | Default |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes (prod) | Backend `/api` base URL | `/api` (Vite dev proxy) |
| `VITE_APP_NAME` | Optional | App display name | `RythuVani AI` |

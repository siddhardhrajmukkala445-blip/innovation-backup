# RythuVani AI — Project Specification

> **Tagline:** *Your Voice. Your Farm. Your Prosperity.*

---

## 1. Project Overview

**RythuVani AI** is a multilingual, voice-first, AI-powered agriculture and rural prosperity platform built specifically for **small and marginal Indian farmers**. It bridges the digital, linguistic, and informational divide by delivering accessible advisory across crop health, irrigation, weather, mandi prices, government welfare schemes, and rural micro-enterprises in five languages:

- **Telugu** (`te`)
- **Hindi** (`hi`)
- **Tamil** (`ta`)
- **Kannada** (`kn`)
- **English** (`en`)

The platform prioritizes low-friction mobile-first UX, clear data provenance (live vs. demo mode), agricultural safety guardrails, and graceful degradation when external APIs or database connections are unavailable.

---

## 2. Target Users & User Roles

### 2.1 Primary Target Audience
Small and marginal Indian farmers (typically operating < 2 hectares) who frequently rely on mobile smartphones, prefer regional voice interaction over dense text, and need actionable, trustworthy local guidance.

### 2.2 User Roles
1. **Farmer (Standard User)**
   - Interacts via voice or text in `te`, `hi`, `ta`, `kn`, or `en`.
   - Manages farm profile (state, district, block/village, soil type, irrigation source, primary crops, landholding size).
   - Uses all 7 core advisory modules (`VoiceKrishi`, `JalAdvisor`, `CropDoctor`, `WeatherMitra`, `MarketMitra`, `SchemeMitra`, `GramUdyam`).
   - Views saved advisories, alerts, and query history (persisted in MongoDB when connected, or in-memory/local fallback in Demo Mode).

2. **Krishi Mitra / Extension Worker (Advisor Role — Scoped)**
   - Assists multiple farmers in a cluster/panchayat with onboarding, crop triage logs, and scheme awareness.
   - Reviews localized advisories and verified scheme/mandi references.

3. **Guest / Demo User**
   - Immediate access to the full UI and interactive workflows in **Demo Mode** without mandatory login or live API keys.
   - Clearly sees `DEMO DATA` / `SAMPLE` indicators on all simulated datasets.

4. **System Administrator (Operational / Config Scope)**
   - Monitors health endpoints, integration readiness (DB, Gemini, BHASHINI, Weather, Market APIs), and verified static reference datasets (schemes, approved agronomy disclaimers).

---

## 3. System Architecture

### 3.1 High-Level Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS (deployed on **Vercel**)
- **Backend:** Node.js + Express + TypeScript (deployed on **Render**)
- **Database:** MongoDB with Mongoose ODM (optional graceful fallback to Demo Mode if `MONGODB_URI` is missing or unreachable)
- **AI Engine:** Google Gemini via the current official JS SDK (`@google/genai`), executed strictly server-side
- **Speech Pipeline:** BHASHINI (ULCA) server-side integration for Automatic Speech Recognition (ASR), Neural Machine Translation (NMT), and Text-to-Speech (TTS), with graceful browser/demo fallback messaging when credentials are absent
- **Weather Feeds:** Open-Meteo API & IMD (India Meteorological Department) references
- **Market Feeds:** data.gov.in / AGMARKNET mandi price APIs

### 3.2 Architectural Principles
- **Strict Server-Side Secrets:** All API keys (`GEMINI_API_KEY`, `BHASHINI_*`, `DATA_GOV_API_KEY`, `MONGODB_URI`) reside exclusively on the backend.
- **Unified Response Envelope & Provenance Metadata:** Every API response returns structured metadata indicating:
  - `mode`: `"live" | "demo"`
  - `source`: string (e.g., `"Open-Meteo"`, `"data.gov.in / AGMARKNET"`, `"Demo Sample Dataset"`)
  - `fetchedAt`: ISO-8601 timestamp
  - `disclaimer` (when applicable for agronomy, medical/chemical safety, or scheme eligibility)
- **Validation & Error Boundaries:** All Express endpoints validate inputs with strict schema validation; the React frontend handles loading, empty, error, and offline/demo states consistently.
- **Mobile-First Green Agricultural Design System:** High-contrast, touch-friendly controls, clear regional typography, accessible voice CTA buttons, and consistent status badges (`Live` with timestamp vs. `Demo Mode`).

### 3.3 Directory Structure (Target)
```text
rythuvani-ai/
├── AGENTS.md
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── PROGRESS.md
│   └── DATA_SOURCES.md
├── client/                 # React + Vite + Tailwind + TypeScript (Vercel)
│   ├── src/
│   │   ├── components/     # Shared UI & design system components
│   │   ├── modules/        # Feature views for the 7 modules
│   │   ├── i18n/           # Language packs (te, hi, ta, kn, en)
│   │   ├── services/       # Typed backend API client
│   │   ├── context/        # App state (language, farm profile, demo/live status)
│   │   └── types/          # Shared frontend TS types
└── server/                 # Node.js + Express + TypeScript (Render)
    ├── src/
    │   ├── config/         # Env validation, capability flags, DB connection
    │   ├── middleware/      # Request validation, error handler, rate/safety guards
    │   ├── models/         # Mongoose schemas
    │   ├── routes/         # Modular Express routers per module
    │   ├── services/       # Gemini, BHASHINI, Weather, Market, Demo data services
    │   └── data/           # Clearly labeled verified reference & demo datasets
```

---

## 4. Core Modules & Feature Scope

### 1. VoiceKrishi (Multilingual Voice-First Assistant)
- **Purpose:** Central conversational interface enabling farmers to ask questions by voice or text in `te`, `hi`, `ta`, `kn`, or `en`.
- **Features:**
  - Server-side audio transcription (BHASHINI ASR) and speech synthesis (BHASHINI TTS) with graceful fallback when BHASHINI credentials are unconfigured.
  - Context-aware agricultural Q&A powered by Gemini (`@google/genai`), enriched with the user's farm profile (crop, location, season).
  - Quick-prompt chips for common seasonal queries.
  - Explicit safety guardrails against unsupported chemical dosage prescriptions.

### 2. JalAdvisor (Smart Irrigation & Water Advisor)
- **Purpose:** Helps smallholders optimize water usage based on crop stage, soil type, and local rainfall/evapotranspiration.
- **Features:**
  - Farm irrigation calculator (crop type, growth stage, soil texture, irrigation method: drip/sprinkler/flood).
  - Integration with WeatherMitra rainfall forecast to recommend skip/reduce/schedule irrigation windows.
  - Water-saving tips (mulching, alternate wetting and drying for paddy, micro-irrigation subsidy pointer to SchemeMitra).

### 3. CropDoctor (Crop Health & Symptom Triage)
- **Purpose:** Assists farmers in identifying potential crop stresses, pests, or nutrient deficiencies from leaf/plant photos and structured symptom descriptions.
- **Features:**
  - Image upload + structured symptom checklist (crop, affected part, discoloration, spots, wilting, weather context).
  - Multimodal Gemini analysis (when live) or clearly labeled demo triage examples.
  - **Strict Safety Guardrail:** Never prescribes specific chemical pesticide/fungicide dosages using unsupported AI output; provides IPM (Integrated Pest Management) cultural/preventive guidance and directs farmers to local Krishi Vigyan Kendra (KVK) / licensed agri-extension officers for chemical prescriptions.

### 4. WeatherMitra (Hyperlocal Weather & Farm Advisories)
- **Purpose:** Delivers actionable 7-day forecasts and farm-specific weather alerts.
- **Features:**
  - Location lookup (district/coordinates) backed by Open-Meteo (and IMD advisory links/references).
  - Key agricultural metrics: min/max temperature, precipitation probability & mm, humidity, wind speed, spraying-window suitability.
  - Mandatory display of data source name and fetch timestamp on all live forecasts (or `Demo Data` badge in Demo Mode).

### 5. MarketMitra (Mandi Prices & Market Intelligence)
- **Purpose:** Empowers farmers with transparent mandi price discovery to make informed selling decisions.
- **Features:**
  - Commodity, state, and mandi filtering powered by data.gov.in / AGMARKNET datasets.
  - Displays min, max, and modal prices (₹/Quintal), arrival date, and market name with mandatory source and timestamp provenance.
  - Simple price trend comparison across nearby mandis and storage/selling considerations.

### 6. SchemeMitra (Government Scheme Discovery & Guidance)
- **Purpose:** Simplifies discovery of central and state agricultural welfare schemes (e.g., PM-KISAN, PMFBY, KCC, PMKSY, Soil Health Card).
- **Features:**
  - Filterable directory of curated, verified scheme summaries with official portal links and required document checklists.
  - Multilingual explanation of scheme benefits and application steps.
  - **Strict Guardrail:** Never invents or guarantees government scheme eligibility; displays official criteria as reference only and directs users to verify eligibility on official government portals or CSC/agriculture offices.

### 7. GramUdyam (Rural Micro-Enterprise & Value Addition)
- **Purpose:** Supports income diversification beyond raw crop sales through allied activities, FPO participation, and value-added processing.
- **Features:**
  - Curated guides for rural enterprises (dairy, poultry, beekeeping, mushroom cultivation, dal/oil/millet processing, vermicomposting).
  - Cost/resource checklist templates and FPO (Farmer Producer Organization) linkage information.
  - AI-assisted business plan brainstorming clearly labeled as advisory guidance.

---

## 5. Cross-Cutting Requirements

- **Demo Mode & Graceful Degradation:** Full app usability without MongoDB or external API keys; visible status banner/pill showing `Demo Mode` vs. `Live` per service capability.
- **Data Integrity & Provenance:** Every live weather or market dataset displays its exact source and timestamp; sample datasets are explicitly badged as `Sample / Demo Data`.
- **Localization:** All UI navigation, labels, empty/error states, and disclaimers localized across `te`, `hi`, `ta`, `kn`, and `en`.
- **Accessibility & Performance:** Mobile-first responsive layouts, low-bandwidth-friendly payloads, clear visual hierarchy using the green agricultural design system.

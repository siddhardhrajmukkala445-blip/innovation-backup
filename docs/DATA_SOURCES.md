# RythuVani AI — External Data Sources & API Registry

This document tracks all external APIs, datasets, and integrations used by RythuVani AI, including their official documentation URLs, integration status, and data verification status.

> **Policy:**
> - Never fabricate external API responses.
> - Every live dataset displayed in the UI must show its **source** and **timestamp**.
> - Clearly label **Demo / Sample Data** whenever live credentials or endpoints are unavailable.

---

## 1. API & Data Source Inventory

| Service / Module | Provider / API Name | Documentation URL | Purpose in RythuVani AI | Integration Status | Data Verification Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AI Reasoning & Multimodal Triage** (`VoiceKrishi`, `CropDoctor`, `JalAdvisor`, `GramUdyam`) | Google Gemini API (`@google/genai` JS SDK) | https://ai.google.dev/gemini-api/docs | Multilingual agricultural advisory, crop symptom image triage, enterprise brainstorming | Integrated (`VoiceKrishi`, `CropDoctor`) | Pending Live Key Verification |
| **Speech & Translation** (`VoiceKrishi`) | BHASHINI (ULCA / Bhashini APIs — Government of India) | https://bhashini.gov.in/ | Server-side ASR (speech-to-text), NMT (translation), and TTS (text-to-speech) for `te`, `hi`, `ta`, `kn`, `en` | Integrated (Adapter + Browser Fallback) | Pending Live Credential Verification |
| **Weather Forecast** (`WeatherMitra`, `JalAdvisor`) | Open-Meteo Forecast & Geocoding APIs | https://open-meteo.com/en/docs | Hyperlocal current weather and 7-day forecasts (temperature, rainfall, humidity, wind) by coordinates or village/district | Integrated | Verified Live (2026-12-09) |
| **Weather Advisories (India)** (`WeatherMitra`) | India Meteorological Department (IMD) / Agromet | https://mausam.imd.gov.in/ | Official Indian meteorological alerts and agromet advisory references (`ImdWeatherProvider` placeholder ready) | Provider Interface Ready | Pending IMD API Integration |
| **Mandi Prices & Arrivals** (`MarketMitra`) | data.gov.in (OGD Platform India) / AGMARKNET | https://data.gov.in/ & https://agmarknet.gov.in/ | Daily commodity mandi prices (min, max, modal ₹/quintal) across Indian markets | Integrated (Sample Fallback When Unconfigured) | Pending Live Key Verification |
| **Government Schemes** (`SchemeMitra`) | Official Central & State Agriculture Portals (PM-KISAN, PMFBY, KCC, PMKSY, SHC) | https://www.myscheme.gov.in/ | Curated verified reference metadata and official links for farmer welfare schemes | Integrated | Verified Official Portals (2026-12-09) |
| **Database Persistence** (Platform Core) | MongoDB Atlas / Mongoose ODM | https://www.mongodb.com/docs/ | Persisting farmer profiles, advisory history, and saved market/weather preferences | Not Integrated | Pending Verification |

---

## 2. Demo / Sample Fallback Datasets

When external API credentials or MongoDB connections are unavailable, the backend serves clearly labeled static/deterministic **Demo Mode** datasets (`mode: "demo"`):

| Dataset | Module(s) | Status | Verification & Labeling Requirement |
| :--- | :--- | :--- | :--- |
| Sample Weather Forecasts | `WeatherMitra`, `JalAdvisor` | Created (`buildDemoSampleWeather`) | Displays `[DEMO DATA]` prefix and `DEMO MODE` warning banner |
| Sample Mandi Prices | `MarketMitra` | Created (`SAMPLE_DEMO_MANDI_RECORDS`) | Displays `[DEMO DATA]` prefix, `credentials_unavailable` status, and sample warning |
| Curated Government Scheme Reference List | `SchemeMitra` | Created (`VERIFIED_SCHEMES_CATALOGUE`) | Cites official `gov.in` URLs, `lastVerifiedDate`, and indicative eligibility disclaimer |
| Sample Crop Triage Cases | `CropDoctor` | Created (`analyzeCropHealth` Demo Notice) | Displays `DEMO MODE` notice, `confidenceLevel: unavailable`, and never prescribes dosages |
| Sample Rural Micro-Enterprise Guides | `GramUdyam` | Created (`SAMPLE_PROSPERITY_IDEAS` + `calculateProsperityEstimate`) | Displays `[DEMO DATA]` / `ESTIMATE ONLY` badge and never guarantees profit or employment |

---

## 3. Verification Log

| Date | Integration / Dataset | Verified By | Notes |
| :--- | :--- | :--- | :--- |
| 2026-12-09 | Initial Registry Created | Setup | Phase 0 initialization; no external APIs integrated yet. |
| 2026-12-09 | Open-Meteo Forecast & Geocoding | Automated Check | Verified live `GET /api/weather` for coordinates (`demo-farmer-1`) and geocoded location (`Guntur`). |
| 2026-12-09 | CropDoctor, MarketMitra, SchemeMitra | Automated Check | Verified `POST /api/crop/analyze` (temp file cleanup + MIME guard), `GET /api/market/prices` (sample fallback), and `GET /api/schemes` / `:id` (official gov.in portals). |
| 2026-12-09 | GramUdyam & Full Integration | Automated Check | Verified `POST /api/prosperity/ideas`, `POST /api/prosperity/estimate` (deterministic arithmetic), PWA manifest/SW, 6/6 unit tests, and full root `typecheck` + `build`. |

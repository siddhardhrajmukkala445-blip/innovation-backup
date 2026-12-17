# RythuVani AI — 3-Minute Hackathon Demo Guide

> **Tagline:** *Your Voice. Your Farm. Your Prosperity.*

---

## Pre-Demo Checklist (30 Seconds Before Presenting)
1. Start the full stack from project root:
   ```bash
   npm run dev
   ```
2. Open `http://localhost:5173` in Chrome/Edge (desktop or mobile device emulator).
3. Check the top status banner:
   - **If `GEMINI_API_KEY` / `MONGODB_URI` are configured:** Banner shows `LIVE MODE` for connected services.
   - **If running offline / without keys:** Banner clearly shows `DEMO MODE` — **never claim simulated data is live**; highlight how RythuVani AI gracefully degrades and labels Demo/Sample data transparently.

---

## 3-Minute Live Demo Script

### 0:00 – 0:35 | Landing, Multilingual Choice & Zero-Friction Onboarding
- **Screen:** `/` (Landing Page) → `/language` → `/onboarding`
- **Action:**
  1. Show the bilingual brand (**RythuVani AI · రైతు వాణి**) and tap **Choose Language** → select **Telugu (`తెలుగు`)** (or Hindi/Tamil/Kannada) to show instant UI translation across navigation and labels.
  2. Switch back to English (or keep Telugu) and open **Start Farm Setup** (`/onboarding`).
  3. Point out **no phone OTP or fake login wall**. Enter sample details (e.g., *Ramesh*, *Kothapalli*, *Guntur*, *Andhra Pradesh*, *2.5 acres*, *Paddy*, *Alluvial*, *Drip Irrigation*) and finish to open `/dashboard`.

### 0:35 – 1:15 | Unified Dashboard & Live WeatherMitra + JalAdvisor
- **Screen:** `/dashboard` → `/weather-mitra` → `/jal-advisor`
- **Action:**
  1. On `/dashboard`, highlight the **Farmer Overview**, **Weather Summary** (fetching live **Open-Meteo** temperature & rain probability for Guntur), and the prominent **Microphone button**.
  2. Open **WeatherMitra** (`/weather-mitra`) to show **live Open-Meteo 7-day forecast**, geocoding provider, and exact **last updated timestamp**.
  3. Open **JalAdvisor** (`/jal-advisor`), leave Soil Moisture % blank, check *Water Scarcity*, and submit:
     - Point out that **JalAdvisor never invents soil moisture** (asks the farmer to check root-zone soil manually), shows the **exact weather & crop factors**, and explains practical water conservation without claiming fake savings percentages.

### 1:15 – 2:00 | VoiceKrishi & CropDoctor (AI + Safety Guardrails)
- **Screen:** `/voice-krishi` → `/crop-doctor`
- **Action:**
  1. On **VoiceKrishi**, show the **Microphone button** (uses BHASHINI when configured, or clearly labeled browser speech fallback) and submit a question in the text input.
     - Note whether `Gemini AI` is `LIVE` or showing the honest `DEMO NOTICE` (no fabricated AI answers!).
  2. On **CropDoctor**, show camera capture + photo upload validation, select a symptom (e.g., *Yellowing leaves*), and emphasize the **safety guardrail**: AI never guarantees a diagnosis and never prescribes chemical pesticide dosages — it directs farmers to their local **KVK**.

### 2:00 – 2:40 | MarketMitra, SchemeMitra & GramUdyam
- **Screen:** `/market-mitra` → `/scheme-mitra` → `/gram-udyam`
- **Action:**
  1. **MarketMitra:** Show commodity/state filtering (`Paddy`) and explicit provider attribution (`Live data.gov.in` if keyed, or clearly badged `Sample / Preview` when keys are absent).
  2. **SchemeMitra:** Search `PM-KISAN` / `PMFBY`, open the detail view showing official `gov.in` portal links, required documents, `lastVerifiedDate`, and the **indicative eligibility disclaimer**.
  3. **GramUdyam:** Select *Paddy Straw* + *₹35,000 budget* → generate ideas → click **Load Into Estimator** and run the **deterministic profitability calculator** (clearly badged `ESTIMATE ONLY`, never guaranteeing profit).

### 2:40 – 3:00 | Closing Summary
- Show the **PWA installable mobile view** (responsive bottom navigation bar) and conclude:
  *"RythuVani AI brings voice-first multilingual guidance, live weather, transparent irrigation, safe crop triage, verified schemes, and rural enterprise math together — built with strict honesty between live data and Demo Mode."*

# AGENTS.md — Permanent Project Instructions

## PROJECT
**RythuVani AI** – *Your Voice. Your Farm. Your Prosperity.*
A multilingual AI-powered agriculture and rural prosperity platform.

## TARGET USERS
Small and marginal Indian farmers.

## LANGUAGES
- Telugu (`te`)
- Hindi (`hi`)
- Tamil (`ta`)
- Kannada (`kn`)
- English (`en`)

## TECH STACK
- **Frontend:** React + Vite + TypeScript
- **Styling:** Tailwind CSS
- **Backend:** Node.js + Express + TypeScript
- **Database:** MongoDB with Mongoose
- **AI:** Google Gemini using the current official JS SDK (`@google/genai`)
- **Speech:** BHASHINI server-side integration (ASR / NMT / TTS)
- **Weather:** Open-Meteo / IMD
- **Market data:** data.gov.in / AGMARKNET
- **Deployment:** Vercel (Frontend) + Render (Backend)

## MODULES
1. **VoiceKrishi** — Multilingual voice-first agricultural assistant
2. **JalAdvisor** — Smart irrigation & water conservation advisor
3. **CropDoctor** — Crop pest/disease symptom & image triage assistant
4. **WeatherMitra** — Hyperlocal weather forecasts & farm advisories
5. **MarketMitra** — Mandi prices, trends & market intelligence
6. **SchemeMitra** — Government scheme discovery & eligibility guidance
7. **GramUdyam** — Rural micro-enterprise, FPO & value-addition guidance

## DEMO MODE REQUIREMENT
- The system MUST support **DEMO MODE** when external API credentials (Gemini, BHASHINI, data.gov.in, etc.) or MongoDB database connections are unavailable.
- In Demo Mode, all sample/mock responses and datasets MUST be clearly labeled as Demo / Sample data in both API responses and UI badges.
- Never pretend unavailable integrations or fallback demo responses are live data.

## PERMANENT CODING RULES
- Follow modular architecture.
- Reuse existing components and services.
- Never unnecessarily rewrite working files.
- Never duplicate functionality.
- Use TypeScript and proper types.
- Keep API credentials server-side.
- Validate all backend requests.
- Handle loading, empty and error states.
- Follow mobile-first responsive design.
- Use a consistent green agricultural design system.
- Never fabricate external API responses.
- Clearly label demo and sample data.
- Every live dataset must show source and timestamp.
- Never invent government scheme eligibility.
- Never prescribe chemical dosages using unsupported AI output.
- Handle unavailable API credentials gracefully.
- Do not pretend unavailable integrations are live.
- Avoid installing unnecessary dependencies.
- Do not spawn subagents or parallel agents.
- Do not conduct unnecessary web research.
- Do not regenerate the entire project for a small change.

## DEVELOPMENT WORKFLOW
1. Read this `AGENTS.md` before implementation.
2. Inspect only the files relevant to the requested phase.
3. Implement the requested phase completely.
4. Run relevant checks and fix errors.
5. Update `docs/PROGRESS.md`.
6. Give only a short completion report.
7. Do not repeat the entire project explanation.

## REFERENCE DOCUMENTS
- `docs/PROJECT_SPEC.md` — Complete project specification, modules, architecture, user roles, and feature scope
- `docs/PROGRESS.md` — Phased implementation checklist and current status
- `docs/DATA_SOURCES.md` — External API inventory, integration status, and verification status

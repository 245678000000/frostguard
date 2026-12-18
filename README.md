# FrostGuard

**Winter Emergency Operations, Live Cold-Injury Telemetry, Community Relief Mapping & First Responder Dispatch**

Built for **Hackstead: Winterfest** (Theme: *Winter Emergency Services*).

---

## Overview & Problem Context

Severe winter emergencies kill through rapid compounding failures: polar vortex wind chills cause frostbite on exposed skin in under 10 minutes, freezing rain glazes highways in invisible black ice while downing power lines, and cellular outages isolate stranded motorists and elderly residents right when they need help most.

Existing tools split these needs across disconnected weather apps, static PDF advisories, and closed municipal portals. **FrostGuard** unifies citizens, community volunteers, and first responders into a single zero-API-key, offline-resilient web platform designed with an Arctic tactical telemetry UI and a one-click **High-Contrast Snow Glare / Outdoor Mode** (WCAG AAA legibility in bright snow conditions).

---

## Live Demo & Visual Walkthrough

- **Live Production App:** [https://frostguard.pages.dev](https://frostguard.pages.dev) (deployed permanently on Cloudflare Pages — no login or API keys required)
- **Demo Video (3m57s Walkthrough):** [Watch on YouTube — FrostGuard Winter Emergency Services Demo](https://youtu.be/MFlJq1i_cvk) (`https://www.youtube.com/watch?v=MFlJq1i_cvk`)

### Screenshots

#### 1. Polar Command Dark — Live Winter Hazard Radar & Wind Chill Engine
Real-time Open-Meteo telemetry, official NWS Wind Chill & frostbite onset countdown, black ice & grid outage risk meters, and 24-hour trajectory graph.

![FrostGuard Polar Command Dark Radar](./docs/screenshots/01-polar-command-radar.png)

#### 2. Interactive Community Emergency Map
Leaflet + OpenStreetMap situational awareness with live warming center bed availability, backup power/ADA badges, crowdsourced hazards, and Click-to-Pin reporting.

![FrostGuard Community Emergency Map](./docs/screenshots/02-community-emergency-map.png)

#### 3. Offline Survival Triage & SOS Beacon
100% client-side hypothermia/frostbite/stranded-vehicle/CO triage trees, native Web Audio 3 kHz SOS Morse whistle, fullscreen optical strobe, GPS + Wind Chill SMS builder, and persistent 72-hour winter kit checklist.

![FrostGuard Offline Survival Triage and SOS Beacon](./docs/screenshots/03-survival-triage-sos.png)

#### 4. First Responder Dispatch Console
Bidirectionally synchronized incident queue (`Reported -> Dispatched -> En Route -> Resolved`), rescue fleet assignment with auto-release, capacity-validated warming center bed reservation, and audit log.

![FrostGuard First Responder Dispatch Console](./docs/screenshots/04-first-responder-dispatch.png)

#### 5. High-Contrast Snow Glare Outdoor Mode
One-click WCAG AAA daylight readability theme built specifically for bright snowfields and outdoor emergency use.

![FrostGuard High-Contrast Snow Glare Outdoor Mode](./docs/screenshots/05-snow-glare-outdoor-mode.png)

---

## Core Modules

### 1. Live Winter Hazard Radar & Wind Chill Engine
- **Zero-Key Real-Time Weather & Global Search:** Connects directly to the free **Open-Meteo Weather & Geocoding API** to query any global city, use browser GPS coordinates, or switch immediately between five cold-weather benchmark cities (*Minneapolis, Buffalo, Anchorage, Reykjavik, Toronto*).
- **Official NWS Wind Chill & Frostbite Engine:** Implements the U.S. National Weather Service Wind Chill formula with automatic boundary validation (`T <= 50°F`, `V >= 3 mph`), frostbite onset window classification (`< 5 min`, `10 min`, `30 min`, `30-60 min`, `60+ min`), and `°F/mph` vs `°C/km/h` unit switching.
- **Composite Road Black Ice & Power Outage Risk Scoring:** Evaluates WMO precipitation/freezing-rain codes, melt-refreeze thermal bands, peak wind gusts, wet snow load, and humidity to output actionable 0-100 risk meters and safety advisories.
- **24-Hour Trajectory & Offline Resilience:** Renders an interactive 24-hour SVG wind chill + snowfall forecast graph, caches live observations in `localStorage`, and degrades cleanly to calibrated polar offline snapshots (with a built-in **Offline Sim** toggle for live testing).

### 2. Interactive Community Emergency Map
- **Leaflet + OpenStreetMap (No API Keys):** Displays warming centers and emergency shelters with live occupancy, open bed counts, backup generator status, ADA wheelchair accessibility, hot meals, phone charging, and contact details.
- **Crowdsourced Hazard Pins:** Visualizes four high-priority winter hazard categories (*Black Ice*, *Power Outage*, *Stranded Vehicle*, *Heat / Medical Need*) color-coded by urgency (*Critical*, *High*, *Moderate*) and lifecycle status.
- **Click-to-Pin Reporting & Persistence:** Residents can activate **Click Map to Pin Hazard**, click any coordinate on the map, submit structured field details, and persist incidents immediately to `localStorage` with instant synchronization to the First Responder Dispatch Console.

### 3. Offline Survival Triage & SOS Beacon
- **Interactive Step-by-Step Clinical & Field Decision Trees:** 100% client-side offline guidance for *Hypothermia*, *Frostbite*, *Stranded in Vehicle*, and *Power Outage & Carbon Monoxide (CO) Safety*, including urgent action checklists and critical Do-Not-Do warnings.
- **Real Web Audio API SOS Rescue Whistle:** Synthesizes a piercing 3,000 Hz dual-tone rescue whistle in ITU International Morse Code (`... --- ...`) or continuous whistle mode with live visual Morse indicators and gain control.
- **Fullscreen High-Luminance SOS Strobe:** Turns any phone or laptop display into an optical SOS beacon (white SOS Morse strobe, red/white rescue flash, or steady high-luminance mode respecting `prefers-reduced-motion`).
- **GPS + Wind Chill SOS SMS Builder:** Auto-populates exact coordinates, OpenStreetMap link, air temperature, NWS wind chill, frostbite window, headcount, and phone battery into a compact distress message with one-click Copy and `sms:` launch.
- **72-Hour Winter Emergency Kit Checklist:** Categorized, persistent preparedness tracker with custom item support.

### 4. First Responder Dispatch Console
- **Real-Time Incident Queue & KPI Bar:** Tracks active critical incidents, open queue, deployed rescue fleet, open warming beds, and average active unit ETA.
- **Stateful Dispatch Lifecycle:** Supports structured transitions (`Reported -> Dispatched -> En Route -> Resolved`, plus reopen) with timestamped audit trails per incident.
- **Fleet & Warming Bed Allocation:** Assigns available cold-weather units (*ALS Ambulance, Tracked Snowcat, Mobile Grid Crew, ADA Heated Outreach Van, Salt & Winch Tow*) and reserves capacity-validated warming center beds that immediately update occupancy on the Community Map.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite (`base: './'` for root or GitHub Pages subpath compatibility)
- **Styling & Typography:** Tailwind CSS v4, custom CSS variable dual-theme system (*Polar Command Dark* + *Snow Glare High-Contrast Outdoor*), self-hosted `@fontsource/space-grotesk`, `@fontsource/ibm-plex-sans`, and `@fontsource/ibm-plex-mono`
- **Mapping & Icons:** Leaflet + OpenStreetMap tiles, Lucide React icons
- **Audio Synthesis:** Native browser Web Audio API (zero external audio files required)
- **Testing:** Vitest unit test suite covering NWS wind chill accuracy, frostbite thresholds, black ice & grid risk scoring, dispatch state machine, shelter bed capacity validation, and SOS Morse/SMS formatting

---

## Local Development & Verification

### Prerequisites
- Node.js 20+ and npm 10+

### Commands
```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Run unit tests (NWS formulas, hazard scoring, dispatch state machine, SOS utilities)
npm test

# 4. Run TypeScript type check
npm run typecheck

# 5. Build production static bundle (outputs to dist/)
npm run build

# 6. Preview production build locally
npm run preview
```

---

## Transparency & Tools Used

In accordance with **Hackstead: Winterfest** judging guidelines:

- **Built During the Hackathon:** All FrostGuard application architecture, TypeScript risk engines, Leaflet map integration, interactive triage trees, Web Audio SOS synthesizer, dispatch state machine, dual-theme CSS token system, and unit tests were created from scratch specifically for Hackstead: Winterfest.
- **Open-Source Libraries & Free APIs:**
  - [React](https://react.dev/), [Vite](https://vite.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), [Vitest](https://vitest.dev/)
  - [Leaflet](https://leafletjs.com/) + [OpenStreetMap](https://www.openstreetmap.org/) public map tiles
  - [Lucide React](https://lucide.dev/) iconography & [Fontsource](https://fontsource.org/) self-hosted fonts
  - [Open-Meteo Weather & Geocoding APIs](https://open-meteo.com/) (free, no API key required)
- **AI Coding Assistance:** An AI coding assistant was used during the hackathon to accelerate component scaffolding, design-system token drafting, clinical triage tree structuring, and unit test generation. All meteorological formulas (NOAA/NWS Wind Chill reference values), hazard scoring bounds, dispatch state transitions, Leaflet lifecycle cleanups, and production builds were independently verified with automated Vitest suites and TypeScript strict compilation.
- **Key Engineering Takeaways:**
  1. Designing for real winter emergencies requires **dual-environment visibility** (dark polar telemetry indoors/at night vs. high-contrast Snow Glare mode outdoors in daylight snow) and **graceful offline degradation** when cellular infrastructure fails.
  2. Coupling Leaflet directly through clean `useEffect` layer groups with custom inline SVG `L.divIcon` pins avoids static asset path failures under relative subpath deployments (`base: './'`).
  3. Pure TypeScript domain engines (`winterEngine.ts`, `dispatchLogic.ts`, `morseAudio.ts`) allow fast, deterministic testing of life-safety calculations independently of UI state.

---

## License

Released under the [MIT License](./LICENSE).

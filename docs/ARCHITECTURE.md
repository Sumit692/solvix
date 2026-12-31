# Solvix Architecture

## Overview

Solvix is a Next.js 16 (App Router) web application for location-aware renewable energy planning, paired with an optional Expo/React Native voice companion app inside `mobile/`.

```mermaid
flowchart LR
  User["Browser Client"] --> Pages["Next.js App Router (app/)"]
  Pages --> Stores["Zustand Stores (stores/)"]
  Pages --> Map["Leaflet Map + Draw"]
  Pages --> ThreeD["React Three Fiber 3D Terrain"]
  Pages --> API["Route Handlers (app/api/)"]
  API --> Lib["Domain Logic (lib/)"]
  API --> OpenMeteo["Open-Meteo Forecast & Elevation"]
  API --> Nominatim["OpenStreetMap Nominatim"]
  API --> Auth["Supabase Auth / Auth0 OAuth"]
  API --> Mapbox["Mapbox Static Imagery (optional)"]
```

## Directory Layout

| Directory | Responsibility |
| --- | --- |
| `app/` | Pages (`/`, `/login`, `/register`, `/forgot-password`, `/home`, `/area-select`, `/overview/[id]`, `/privacy`, `/terms`) and REST API route handlers (`app/api/`). |
| `components/` | Feature-grouped React components: `3d/`, `agent/`, `analytics/`, `auth/`, `constraints/`, `home/`, `landing/`, `layout/`, `map/`, `overview/`, and shared `ui/` primitives. |
| `hooks/` | Reusable client hooks (`use-constraints-validation.ts`, `use-mobile.ts`). |
| `lib/` | Core domain logic: geodesic terrain math (`geo.ts`), live site analysis client (`site-analysis.ts`), regional tariff lookup (`utility-tariff.ts`), HMAC session signing (`session.ts`), Auth0 helpers, and INR formatting (`utils.ts`). |
| `stores/` | Persisted Zustand stores for plans (`plan-store.ts`) and dashboard UI state (`ui-store.ts`). |
| `types/` | Shared TypeScript interfaces (`plan.ts`). |
| `tests/` | Vitest unit tests covering geospatial math, tariff detection, and session token security. |
| `docs/` | Product spec (`PRD.md`), architecture notes (`ARCHITECTURE.md`), engineering learnings, and task tracker. |
| `mobile/` | Standalone Expo React Native companion app (isolated dependencies, excluded from web lint/build). |

## Authentication & Session Flow

- **Email/password**: `/api/auth/login` and `/api/auth/signup` delegate to Supabase Auth REST endpoints; `/api/auth/forgot-password` triggers Supabase password recovery.
- **Google OAuth**: `/api/auth/google` generates a CSRF `state` cookie and redirects to Auth0; `/api/auth/callback` verifies `state` with constant-time comparison, exchanges the code, and retrieves `/userinfo`.
- **Sessions**: Both providers issue an HMAC-SHA256 signed, HTTP-only `Solvix_auth` cookie via `lib/session.ts` (`AUTH_SESSION_SECRET`). Unsigned or tampered cookies are rejected everywhere (`/api/auth/session`, `/home`, `/login`, `/register`, `/`).
- **Agent optimization**: `/api/agent/optimize` checks Auth0 M2M RS256 JWTs when `AUTH0_DOMAIN` is configured, and enforces the `read:finance` scope (`403` when missing).

## Site Analysis Pipeline

1. User draws a polygon in `/area-select`.
2. `POST /api/site-analysis` computes exact geodesic area and centroid (`lib/geo.ts`).
3. In parallel, it fetches 3-day hourly weather/irradiance from Open-Meteo (`global_tilted_irradiance`, `direct_normal_irradiance`, `wind_speed_10m`, `temperature_2m`, `cloud_cover`) and reverse-geocodes via Nominatim.
4. Daily insolation (peak sun hours, kWh/m²/day) is derived as `mean(W/m²) × 24 / 1000`.
5. `lib/utility-tariff.ts` detects country and currency (prioritizing ISO country code, address text, 6-digit Indian PIN codes, then geographic bounding boxes) and converts rates to INR for financial modeling.
6. `POST /api/terrain/elevation` fetches a 20×20 elevation grid from Open-Meteo Elevation API to power the Three.js terrain mesh and suitability overlays.

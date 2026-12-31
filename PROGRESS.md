# AEGIS — Development Progress Checklist

Legend: [x] done · [~] partial · [ ] not started

## Build phases
- [x] Phase 0 — Repo inspection & planning
- [x] Phase 1 — Foundation (FastAPI, DB, frontend scaffold, health, CORS)
- [x] Phase 2 — Emergency app (form, GPS, submit, status tracking)
- [x] Phase 3 — Driver app (auth, availability, assignment, GPS updates)
- [x] Phase 4 — Route & mapping engine (OSRM + fallback, intersections, ETA, scoring)
- [x] Phase 5 — AI corridor engine (prepare, geofence, progression, priority, restore)
- [x] Phase 6 — Signal simulator (visual lights, safe state machine, override, logging)
- [x] Phase 7 — Command dashboard (stats, live map, monitoring, controls)
- [x] Phase 8 — Security & reliability (RBAC, validation, reconnection, stale GPS, audit, fail-safe)
- [x] Phase 9 — Testing (26 backend tests pass; frontend component tests)
- [x] Phase 10 — Deployment (Docker, .env.example, seed, docs)

## Definition of Done
- [x] Phone 1 can submit an emergency
- [x] Backend receives and stores the request
- [x] Phone 2 can receive and accept an assignment
- [x] Phone 2 can send GPS updates (real + simulated)
- [x] Dashboard displays the ambulance
- [x] Map displays the route
- [x] Route engine identifies intersections
- [x] ETA engine calculates arrival estimates
- [x] AI engine prepares upcoming intersections
- [x] Corridor progresses as the ambulance moves
- [x] Signal simulator handles priority safely
- [x] Signal simulator restores normal states
- [x] Administrator can disable AI
- [x] Authorized manual override works
- [x] Multiple emergency scenarios tested
- [x] Authentication and permissions work
- [x] Database records are persistent
- [x] WebSocket communication works
- [x] Automated tests pass (backend 26/26)
- [x] Documentation complete (9 docs)
- [~] Full demonstration on two phones + one laptop — verified on localhost end-to-end;
      LAN/phone run needs the operator's IP + (for live GPS) HTTPS. Simulation mode
      makes the full demo reproducible without phones.

## Redesign programme — AEGIS neo-brutalist UI

Verified baseline before any redesign work (recorded so regressions are detectable):

| Check | Command | Baseline result |
|-------|---------|-----------------|
| Frontend type-check + build | `cd apps/web && npm run build` | pass |
| Frontend unit tests | `cd apps/web && npm test` | 4/4 pass |
| Backend tests | `cd backend && .venv/Scripts/python -m pytest -q` | 26/26 pass |

Note: the backend test suite must be run inside `backend/.venv`, which pins
`bcrypt==4.2.1`. A global Python with `bcrypt>=5` breaks `passlib 1.7.4` hashing.

Redesign phases:
- [x] Phase 0 — Repository audit and verified baseline
- [x] Phase 1 — Branding standardised to AEGIS
- [x] Phase 2 — Neo-brutalist design tokens and UI primitives
- [x] Phase 3 — Core application UI (shell, navigation, dashboard, auth)
- [x] Phase 4 — Remaining pages, forms, tables, dialogs, map styling
- [x] Phase 5 — Responsive layouts and accessibility
- [x] Phase 6 — Final QA and documentation (frontend 41/41, backend 26/26)

## Notable decisions
- Three interfaces delivered as one Vite app with route-isolated modules (see docs/architecture.md).
- Rule-based engine (not ML) — stated honestly.
- Simulated GPS/traffic/routing fallbacks are clearly labelled everywhere.
- No emoji in the application UI or in project documentation; icons are drawn
  with lucide-react or inline SVG so they inherit theme colours and scale.

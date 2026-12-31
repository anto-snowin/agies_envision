# AEGIS — Testing Guide

## Backend (Pytest) — 44 tests

```bash
cd backend
.venv\Scripts\activate         # or source .venv/bin/activate
pytest -q
```

Activate the project virtualenv first. It pins `bcrypt==4.2.1`; a global Python
with `bcrypt>=5` raises `ValueError: password cannot be longer than 72 bytes`
from `passlib 1.7.4`, and every auth-dependent test then errors in setup.

Tests use an **isolated temporary SQLite database** and neutralise the engine
background loop (large tick interval) so corridor logic is exercised
deterministically via direct calls.

| File | Covers |
|------|--------|
| `test_signal_engine.py` | Safe state machine: prepare, no-jump-to-green, clearance intervals, min-green, restore sequence, SAFE_MODE, manual freeze, illegal transitions. |
| `test_engines.py` | Geo distance/interpolation/projection, ETA (distance + traffic), traffic factors, route-switch threshold (anti-flapping). |
| `test_api.py` | Scenarios 1–3, 8, 9: emergency creation, assignment & accept, GPS tracking, cancellation, manual-override RBAC, illegal manual transition, AI toggle. |
| `test_drivers.py` | Admin-only driver registration: login, profile and ambulance created together or not at all, duplicate usernames, input validation. |
| `test_config.py` | Production refuses to start on default or short credentials. |
| `test_corridor.py` | Scenarios 4–7: preparation, priority→active, passage & corridor progression, stale-GPS SAFE_MODE, AI-off suppresses priority. |

## Frontend (Vitest) — 44 tests

```bash
cd apps/web
npm test          # unit tests
npm run build     # type-check + production build
```

| File | Covers |
|------|--------|
| `src/test/ui.test.tsx` | Design-system primitives: rendering, click and disabled behaviour, and the accessibility contract each one promises — `Toggle` as a `role="switch"` with `aria-checked`, `Field` label and `aria-invalid` wiring, `Alert` choosing `alert` vs `status`, `ChoiceTile` reporting `aria-pressed`, `Modal` as a labelled dialog that closes on Escape, `ConnDot` stating connection in text. Also the constants mapping. |
| `src/test/addDriver.test.tsx` | Add driver form: validation, submitted details, success and server-error states. |
| `src/test/contrast.test.ts` | Palette contrast guard: 19 text pairings at 4.5:1, both focus-ring surfaces at 3:1, the signal-state fill/foreground maps, and the traffic-light bulbs. |

Adding a signal state means adding it to **both** `SIGNAL_STATE_COLORS` and
`SIGNAL_STATE_ON_COLORS`; the contrast suite fails otherwise.

## Required scenario coverage

| # | Scenario | Where verified |
|---|----------|----------------|
| 1 | Normal emergency | `test_api.test_scenario_1_and_2...` |
| 2 | Ambulance assignment | `test_api.test_scenario_1_and_2...` |
| 3 | GPS tracking | `test_api.test_scenario_3_gps_tracking` |
| 4 | Corridor preparation | `test_corridor.test_scenario_4_preparation` |
| 5 | Signal priority (safe grant) | `test_corridor.test_scenario_5_and_6...` + `test_signal_engine` |
| 6 | Intersection passage & progression | `test_corridor.test_scenario_5_and_6...` |
| 7 | GPS failure (safe handling) | `test_corridor.test_scenario_7_stale_gps...` |
| 8 | Emergency cancellation | `test_api.test_scenario_8...` |
| 9 | Manual override (authorized, logged) | `test_api.test_scenario_9...` |
| 10 | Multiple emergencies (no double-assign) | Dispatch logic: one assignment row per emergency; ambulances marked ASSIGNED on offer (see `services/dispatch.py`). |

## Manual end-to-end smoke

A full HTTP walkthrough (login → emergency → accept → simulate → corridor
transitions → AI off → override → cancel) is the fastest sanity check; see the
demo guide for the equivalent UI steps. Run the backend, then exercise the flow
via the UI or `curl`/Swagger at `/docs`.

## Known non-failing warnings

- `passlib` prints a harmless "error reading bcrypt version" line with bcrypt
  4.x — hashing works correctly.
- Deprecation warnings from `python-jose` (`utcnow`) and Starlette's testclient
  are upstream and do not affect behaviour.

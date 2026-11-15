# AEGIS FLOW — Testing Guide

## Backend (Pytest)

```bash
cd backend
.venv\Scripts\activate         # or source .venv/bin/activate
pytest -q
```

Tests use an **isolated temporary SQLite database** and neutralise the engine
background loop (large tick interval) so corridor logic is exercised
deterministically via direct calls.

| File | Covers |
|------|--------|
| `test_signal_engine.py` | Safe state machine: prepare, no-jump-to-green, clearance intervals, min-green, restore sequence, SAFE_MODE, manual freeze, illegal transitions. |
| `test_engines.py` | Geo distance/interpolation/projection, ETA (distance + traffic), traffic factors, route-switch threshold (anti-flapping). |
| `test_api.py` | Scenarios 1–3, 8, 9: emergency creation, assignment & accept, GPS tracking, cancellation, manual-override RBAC, illegal manual transition, AI toggle. |
| `test_corridor.py` | Scenarios 4–7: preparation, priority→active, passage & corridor progression, stale-GPS SAFE_MODE, AI-off suppresses priority. |

## Frontend (Vitest)

```bash
cd apps/web
npm test
```

Covers shared UI components and the constants mapping (every signal state has a
colour; status labels exist).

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

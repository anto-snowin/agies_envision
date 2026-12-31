# AEGIS — API Documentation

Base URL: `http://<host>:8000`. Interactive docs: `GET /docs` (Swagger).
Auth: `Authorization: Bearer <JWT>` where required. Roles: `PUBLIC_USER`,
`AMBULANCE_DRIVER`, `ADMIN`.

## Auth

### `POST /api/auth/login`
```json
// request
{ "username": "admin", "password": "admin123" }
// 200
{ "access_token": "ey...", "token_type": "bearer", "role": "ADMIN",
  "username": "admin", "full_name": "Command Admin" }
```
`GET /api/auth/me` → current user (auth required).

## Emergencies

### `POST /api/emergencies`  (public, no auth)
```json
{ "reporter_name": "Asha", "reporter_phone": "+91...", "category": "ROAD_ACCIDENT",
  "description": "car vs bike", "lat": 12.9533, "lng": 77.6210,
  "gps_accuracy_m": 12.0, "location_source": "gps" }
```
`201` → emergency object with `public_code`. The backend immediately tries to
offer the nearest available ambulance.

- `GET /api/emergencies/{public_code}/status` — public status polling (non-sensitive).
- `GET /api/emergencies` — **admin** — list all.
- `POST /api/emergencies/{public_code}/cancel` — **admin** — cancel; stops the
  corridor and restores signals.

## Driver (auth: AMBULANCE_DRIVER)

| Method | Path | Body | Purpose |
|--------|------|------|---------|
| POST | `/api/driver/availability` | `{ "online": true }` | Go online/offline; triggers dispatch of waiting emergencies. |
| GET | `/api/driver/assignment` | — | Current assignment + ambulance. |
| POST | `/api/driver/assignments/{id}/decision` | `{ "accept": true }` | Accept (builds route + corridor) or reject. |
| POST | `/api/driver/assignments/{id}/action` | `{ "action": "..." }` | `confirm_pickup`, `start_hospital_route`, `complete`, `cancel`, `start_journey`. |
| POST | `/api/driver/assignments/{id}/simulate` | `{ "speed_kmh": 50 }` | Start the GPS **simulation** driver. |
| POST | `/api/driver/assignments/{id}/simulate/stop` | — | Stop simulation. |

### `POST /api/gps`  (auth: driver)
```json
{ "lat": 12.97, "lng": 77.60, "speed_kmh": 42.0, "accuracy_m": 8.0, "source": "gps" }
```

## Driver accounts (auth: ADMIN)

### `POST /api/drivers`
Creates the driver's login, profile and ambulance in one transaction.
```json
// request (password: 12+ characters, 72 bytes maximum; phone optional)
{ "full_name": "Meera Rao", "username": "meera.rao", "password": "...",
  "phone": "+91...", "home_lat": 12.9719, "home_lng": 77.5937 }
// 201
{ "username": "meera.rao", "full_name": "Meera Rao",
  "driver_code": "DRV-003", "ambulance_code": "AMB-103" }
```
Usernames are saved in lowercase; a taken one returns `409`. The ambulance
starts `OFFLINE` at the given base until the driver goes online.

## Signals (monitor: any auth; override: ADMIN)

- `GET /api/signals` — list signals.
- `POST /api/signals/{code}/override` — **admin** —
  ```json
  { "state": "SAFE_MODE", "density": "HIGH", "manual_override": true }
  ```
  Illegal transitions are rejected `409`; `SAFE_MODE` is always allowed.

## System (auth: ADMIN)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/system/snapshot` | Full dashboard state (stats, emergencies, ambulances, signals, routes). |
| GET | `/api/system/settings` | `{ ai_enabled, simulation_paused }`. |
| POST | `/api/system/ai?enabled=false` | Toggle AI (keeps safety + logging). |
| POST | `/api/system/simulation/pause?paused=true` | Pause/resume the engine loop. |
| GET | `/api/system/audit?limit=100` | Audit log. |

## Health

`GET /api/health` → `{ "status": "ok", ... }` · `GET /` → service banner.

## WebSocket

`GET /ws?token=<JWT>` — or `?scope=<public_code>` for an anonymous public viewer.
Messages: `{ "event": "<name>", "data": { ... } }`.

Events: `system.snapshot` (admins, on connect), `emergency.created`,
`emergency.updated`, `ambulance.assigned`, `ambulance.location.updated`,
`ambulance.status.updated`, `route.updated`, `corridor.updated`,
`signal.updated`, `system.status.updated`, plus `heartbeat`/`pong`.

Events are filtered by role: public users only receive events scoped to their own
emergency; operational events (signals, corridor, snapshot) go to admins.

## Errors

JSON `{ "detail": "..." }` with standard codes: `400` validation, `401`
unauthenticated, `403` forbidden (role), `404` not found, `409` conflict
(e.g. illegal state transition).

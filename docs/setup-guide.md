# AEGIS FLOW — Setup Guide

## Prerequisites

- Python **3.11+** (tested on 3.12)
- Node **18+** (tested on 24) and npm
- Git

## 1. Backend

```bash
cd backend
python -m venv .venv
# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# Windows (bash) / macOS / Linux
source .venv/Scripts/activate   # or .venv/bin/activate on *nix

pip install -r requirements.txt
```

Create and seed the database:

```bash
python -m app.database.seed --reset
```

Run the server:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API: <http://localhost:8000> · Swagger: <http://localhost:8000/docs>
- `--host 0.0.0.0` exposes it to phones on the same Wi-Fi/LAN.

### Backend configuration

Copy `.env.example` → `.env` (repo root or `backend/`) and adjust. Common vars
(all prefixed `AEGIS_`): `SECRET_KEY`, `DATABASE_URL`, `CORS_ORIGINS`,
`ROUTING_ENABLED`, `OSRM_BASE_URL`, `PREPARE_DISTANCE_M`, `PRIORITY_DISTANCE_M`,
`GPS_STALE_SECONDS`, `CORRIDOR_TICK_SECONDS`.

To run fully offline, set `AEGIS_ROUTING_ENABLED=false` (uses the labelled
simulated straight-line router).

## 2. Frontend

```bash
cd apps/web
npm install
npm run dev -- --host
```

Open <http://localhost:5173>. The three interfaces:

- `/emergency` — Phone 1
- `/driver` — Phone 2
- `/dashboard` — Laptop

### Frontend configuration

Create `apps/web/.env`:

```
VITE_API_BASE=http://localhost:8000
```

For a LAN/phone demo set it to your laptop's IP, e.g.
`VITE_API_BASE=http://192.168.1.50:8000`, then restart `npm run dev`.
If unset, the frontend defaults to `http://<current-host>:8000`.

## 3. Two-phone + laptop demo

1. Put all three devices on the same Wi-Fi.
2. Find the laptop IP (`ipconfig` / `ifconfig`).
3. Set `VITE_API_BASE` to `http://<laptop-ip>:8000`, restart the dev server.
4. Ensure your firewall allows inbound 8000 and 5173.
5. Phones open `http://<laptop-ip>:5173/emergency` and `/driver`; laptop opens
   `/dashboard`.

> HTTPS note: browsers only grant **GPS** on `https://` or `localhost`. Over
> plain-HTTP LAN IPs some mobile browsers block geolocation — use the driver
> app's **Simulate drive**, or serve behind HTTPS, for the live-GPS path.

## 4. Docker (optional)

See `docker-compose.yml` at the repo root:

```bash
docker compose up --build
```

This builds the backend image and serves the built frontend. For hacking, the
native dev flow above is faster.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Frontend can't reach API | Check `VITE_API_BASE`, backend running, CORS, firewall. |
| No ambulance assigned | A driver must be **online** (available) first. |
| GPS denied on phone | Expected on plain HTTP; use Simulate drive or HTTPS. |
| Signals never prioritise | Let the ambulance get within prepare/priority distance; at very high sim speeds it may pass before green — use ~50 km/h. |
| Port already in use | Kill the process on 8000/5173 or change the port. |

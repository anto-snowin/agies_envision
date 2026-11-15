# AEGIS FLOW

**AI-Powered Emergency Vehicle Priority & Traffic Corridor Management System**

AEGIS FLOW creates a *moving emergency corridor* that follows an ambulance along
its route — preparing and prioritising upcoming traffic intersections ahead of
the vehicle and safely restoring them once it passes. It is a fully integrated
prototype: emergency reporting app, ambulance driver app, FastAPI backend with a
rule-based AI engine, a safe traffic-signal simulator, and a live command
dashboard, all communicating over REST + WebSocket.

> ⚠️ **Prototype / safety notice.** The traffic-signal controller here is a
> **software simulation only**. It is **not** a certified traffic controller and
> never connects to real road infrastructure. Simulated traffic density is not
> live traffic data, and simulated GPS is clearly labelled as such.

---

## What it does

- 📱 **Emergency App (Phone 1):** public reporting with real browser GPS,
  accuracy display, manual map fallback, live status tracking.
- 🚑 **Driver App (Phone 2):** driver login, availability, assignment
  accept/reject, real GPS streaming **and** a simulation driver, journey controls.
- 🧠 **AI Engine:** OSRM routing (with a labelled simulated fallback), ETA
  prediction, simulated traffic density, and the **dynamic corridor engine**.
- 🚦 **Signal Simulator:** a safe state machine (min-green / yellow / all-red
  clearance, validated transitions, SAFE_MODE fail-safe, manual override).
- 🖥️ **Command Dashboard:** live map, stats, emergency/ambulance/signal
  monitoring, AI on/off, simulation pause, manual override, audit trail.
- 🔐 **Security:** JWT auth, bcrypt password hashing, role-based authorization
  (PUBLIC_USER / AMBULANCE_DRIVER / ADMIN), audit logging.

---

## Architecture (high level)

```
Phone 1 (Emergency)  ─┐
                      │  REST + WebSocket
Phone 2 (Driver)  ───┼───────────────►  FastAPI backend ──► SQLite / PostgreSQL
                      │                        │
Laptop (Dashboard) ──┘                        ▼
                                   AI engine: route · ETA · traffic
                                   · corridor · signal state machine
                                        │
                                        ▼
                                 Signal simulator (safe)
```

Full diagrams: [docs/architecture.md](docs/architecture.md).

> **Note on the frontend layout.** The three "apps" are delivered as one Vite
> app with three **route-isolated interfaces** (`/emergency`, `/driver`,
> `/dashboard`). On a real demo each device just opens a different URL on the
> same LAN server — far simpler to run than three separate dev servers, with the
> same separation of concerns. Rationale in [docs/architecture.md](docs/architecture.md).

---

## Tech stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap, lucide-react |
| Backend   | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2, WebSockets, JWT (python-jose), passlib/bcrypt |
| Database  | SQLite (dev) · PostgreSQL-compatible (prod) · Alembic-ready |
| Routing   | OSRM public API with a simulated straight-line fallback |
| Testing   | Pytest (backend), Vitest + Testing Library (frontend) |

---

## Quick start

Prerequisites: **Python 3.11+** and **Node 18+**.

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt
python -m app.database.seed --reset        # create + seed the demo database
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend is now on <http://localhost:8000> (API docs at `/docs`).

### 2. Frontend

```bash
cd apps/web
npm install
npm run dev -- --host
```

Open <http://localhost:5173>. For a two-phone demo, set `VITE_API_BASE` to your
laptop's LAN IP (see [.env.example](.env.example)) and open the printed network
URL on each phone.

### Demo logins (fictional)

| Role   | Username  | Password   |
|--------|-----------|------------|
| Admin  | `admin`   | `admin123` |
| Driver | `driver1` | `driver123`|
| Driver | `driver2` | `driver123`|

---

## Run the demo without phones

The driver app has a **"Simulate drive"** button that moves the ambulance along
its route automatically, driving the entire corridor → signal demo from the
laptop. See [docs/demo-guide.md](docs/demo-guide.md) for the full 3–5 minute script.

---

## Tests

```bash
# Backend
cd backend && pytest -q

# Frontend
cd apps/web && npm test
```

See [docs/testing-guide.md](docs/testing-guide.md).

---

## Documentation

- [architecture.md](docs/architecture.md) — system & sequence diagrams
- [database.md](docs/database.md) — schema & relationships
- [api-documentation.md](docs/api-documentation.md) — endpoints & examples
- [setup-guide.md](docs/setup-guide.md) — detailed setup
- [testing-guide.md](docs/testing-guide.md) — tests & scenarios
- [demo-guide.md](docs/demo-guide.md) — hackathon demo script
- [limitations.md](docs/limitations.md) — known limits & future work
- [security.md](docs/security.md) — security & safety decisions

---

## License & data

All seed data (users, ambulances, hospitals, locations) is **fictional** and for
demonstration only. No real personal data is included.

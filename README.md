# AEGIS

**AI-Powered Emergency Vehicle Priority & Traffic Corridor Management System**

AEGIS creates a *moving emergency corridor* that follows an ambulance along
its route — preparing and prioritising upcoming traffic intersections ahead of
the vehicle and safely restoring them once it passes. It is a fully integrated
prototype: emergency reporting app, ambulance driver app, FastAPI backend with a
rule-based AI engine, a safe traffic-signal simulator, and a live command
dashboard, all communicating over REST + WebSocket.

> **Prototype / safety notice.** The traffic-signal controller here is a
> **software simulation only**. It is **not** a certified traffic controller and
> never connects to real road infrastructure. Simulated traffic density is not
> live traffic data, and simulated GPS is clearly labelled as such.

---

## What it does

- **Emergency App (Phone 1):** public reporting with real browser GPS,
  accuracy display, manual map fallback, live status tracking.
- **Driver App (Phone 2):** driver login, availability, assignment
  accept/reject, real GPS streaming **and** a simulation driver, journey controls.
- **AI Engine:** OSRM routing (with a labelled simulated fallback), ETA
  prediction, simulated traffic density, and the **dynamic corridor engine**.
- **Signal Simulator:** a safe state machine (min-green / yellow / all-red
  clearance, validated transitions, SAFE_MODE fail-safe, manual override).
- **Command Dashboard:** live map, stats, emergency/ambulance/signal
  monitoring, AI on/off, simulation pause, manual override, audit trail.
- **Security:** JWT auth, bcrypt password hashing, role-based authorization
  (PUBLIC_USER / AMBULANCE_DRIVER / ADMIN), audit logging.

---

## Architecture (high level)

```
Phone 1 (Emergency)  --+
                       |   REST + WebSocket
Phone 2 (Driver)  -----+-------------->  FastAPI backend --> SQLite / PostgreSQL
                       |                      |
Laptop (Dashboard) ----+                      v
                                   AI engine: route - ETA - traffic
                                   - corridor - signal state machine
                                              |
                                              v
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
| Frontend  | React 18, TypeScript, Vite, Tailwind CSS (neo-brutalist token set), Leaflet + OpenStreetMap, lucide-react |
| Backend   | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2, WebSockets, JWT (python-jose), passlib/bcrypt |
| Database  | SQLite (dev) · PostgreSQL-compatible (prod) · Alembic-ready |
| Routing   | OSRM public API with a simulated straight-line fallback |
| Testing   | Pytest (backend), Vitest + Testing Library (frontend) |

---

## Design

The interface uses a **neo-brutalist** design system: saturated inks on warm
paper, a single 3px ink border shared by every component, hard offset shadows
instead of soft elevation, near-square corners, heavy Archivo display type and
uppercase monospace micro-labels. The command dashboard inverts onto dark
chrome so the operations map and status colours carry.

Every colour pairing the interface renders is held above the WCAG AA threshold
by an automated contrast test, and no state is conveyed by colour alone.

Tokens, primitives and the accessibility commitments are documented in
[docs/design-system.md](docs/design-system.md).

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

### Demo logins (local development only)

Deployed servers use private passwords; see [docs/deployment.md](docs/deployment.md).

| Role   | Username  | Password   |
|--------|-----------|------------|
| Admin  | `admin`   | `admin123` |
| Driver | `driver1` | `driver123`|
| Driver | `driver2` | `driver123`|

To add more drivers, sign in to `/dashboard` as admin and choose **Add driver**
under Ambulance monitoring.

---

## Run the demo without phones

The driver app has a **"Simulate drive"** button that moves the ambulance along
its route automatically, driving the entire corridor → signal demo from the
laptop. See [docs/demo-guide.md](docs/demo-guide.md) for the full 3–5 minute script.

---

## Tests

```bash
# Backend — 44 tests. Run inside the project venv: it pins bcrypt==4.2.1,
# and a global Python with bcrypt>=5 breaks passlib 1.7.4 hashing.
cd backend && .venv/Scripts/python -m pytest -q     # Windows
cd backend && .venv/bin/python -m pytest -q         # macOS/Linux

# Frontend — 44 tests (component behaviour, a11y contracts, palette contrast)
cd apps/web && npm test

# Frontend type-check + production build
cd apps/web && npm run build
```

See [docs/testing-guide.md](docs/testing-guide.md).

---

## Documentation

- [architecture.md](docs/architecture.md) — system & sequence diagrams
- [design-system.md](docs/design-system.md) — design tokens, primitives & accessibility
- [database.md](docs/database.md) — schema & relationships
- [api-documentation.md](docs/api-documentation.md) — endpoints & examples
- [setup-guide.md](docs/setup-guide.md) — detailed setup
- [deployment.md](docs/deployment.md) — hosting on Vercel and Render
- [testing-guide.md](docs/testing-guide.md) — tests & scenarios
- [demo-guide.md](docs/demo-guide.md) — hackathon demo script
- [limitations.md](docs/limitations.md) — known limits & future work
- [security.md](docs/security.md) — security & safety decisions

---

## License & data

All seed data (users, ambulances, hospitals, locations) is **fictional** and for
demonstration only. No real personal data is included.

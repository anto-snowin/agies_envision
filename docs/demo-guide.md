# AEGIS FLOW — Hackathon Demo Guide (3–5 minutes)

## Setup (before you present)

1. **Backend**
   ```bash
   cd backend
   python -m app.database.seed --reset
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
2. **Frontend**
   ```bash
   cd apps/web
   npm run dev -- --host
   ```
3. Note the **Network URL** Vite prints (e.g. `http://192.168.1.50:5173`).
   - On the **laptop**, open `/dashboard` and log in as `admin / admin123`.
   - On **Phone 2** open `/driver`, log in as `driver1 / driver123`.
   - On **Phone 1** open `/emergency`.
   - For LAN use, set `VITE_API_BASE=http://<laptop-ip>:8000` in `apps/web/.env`
     and restart the dev server.

> You can run the **entire** demo on just the laptop using three browser
> windows/tabs and the driver app's **Simulate drive** button. No phones needed.

---

## Live demo script

| # | Action | What to point out |
|---|--------|-------------------|
| 1 | **Phone 2 (Driver):** toggle **Online** | Ambulance becomes AVAILABLE on the dashboard. |
| 2 | **Phone 1 (Emergency):** tap *Report*, choose **Road Accident**, enter a name, tap **Use my GPS** (or set on map), **Send SOS** | A real GPS fix is captured; accuracy shown. Emergency ID issued. |
| 3 | **Dashboard:** emergency appears | Marker on the map, row in *Emergency Monitoring*, stats increment. |
| 4 | **Phone 2:** an assignment appears → **Accept** | Backend builds the route (OSRM) and matches intersections; route line draws on the dashboard. |
| 5 | **Phone 2:** tap **Simulate drive** (or **Start live GPS** and walk) | Ambulance starts moving on the dashboard map in real time. |
| 6 | **Dashboard:** watch the corridor | Signal 1 → **PREPARING**, then **PRIORITY_REQUESTED** → **PRIORITY_ACTIVE** (green). The traffic-light widget animates. |
| 7 | Ambulance passes Signal 1 | Signal 1 → **CLEARING → RESTORING → NORMAL**; Signal 2 becomes the next **PRIORITY** target. The corridor *moves*. |
| 8 | **Dashboard:** toggle **AI OFF** | Automatic priority stops; note safety + logging stay on (point to the safety note). Toggle back **ON**. |
| 9 | **Dashboard:** on a signal, click **Manual** then **Safe** | Authorized manual override; appears as MANUAL / SAFE_MODE. Only admins can do this. |
| 10 | **Phone 2:** **Complete** (or Dashboard **Cancel**) | Corridor stops, pending priorities withdrawn, signals safely restored, ambulance freed. |

---

## Talking points (what makes it real)

- **Everything is backend-driven and persisted** — refresh any screen and state
  survives (SQLite). This is not a static mockup.
- **Moving corridor** — priority follows the vehicle and restores behind it.
- **Safety-first simulation** — minimum green / yellow / all-red clearance,
  validated transitions, SAFE_MODE on stale GPS, manual override, full audit log.
- **Honest labelling** — simulated GPS and simulated traffic density are clearly
  marked; real GPS and real OSRM routes are used when available.

## Failure demos you can show on purpose

- **GPS failure:** stop the simulation mid-corridor → dashboard shows the
  ambulance GPS go **stale**; no new priority is granted (safe handling).
- **Server resilience:** kill and restart the backend → the dashboard
  reconnects automatically and re-syncs from a fresh snapshot.
- **Unauthorized control:** try a signal override while logged in as a driver →
  rejected (403).

## Reset between runs

```bash
cd backend && python -m app.database.seed --reset
```

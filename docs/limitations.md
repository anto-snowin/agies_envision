# AEGIS FLOW — Limitations & Future Work

This is a **hackathon prototype**. It is honest about what is real vs simulated.

## What is real

- Real browser **GPS** capture (Emergency & Driver apps) where the browser allows it.
- Real **OSRM** road routing when the public server is reachable (distance,
  duration, geometry, alternatives).
- Real persistence (SQLite), real JWT auth, real WebSocket live updates, real
  rule-based decision logic.

## What is simulated (and clearly labelled)

- **Traffic signal control** — a software state machine only. It is **not** a
  certified traffic controller and connects to **no** real infrastructure.
- **Traffic density** — configurable per intersection; **not** a live feed.
- **GPS simulation driver** — optional; pings are tagged `source="sim"`.
- **Simulated routing fallback** — a straight line used only when OSRM is down,
  always marked `provider="simulated"`.

## Known limitations

1. **Not an ML model.** The "AI" is a transparent rule-based engine (ETA,
   scoring, corridor logic). We deliberately do not claim trained ML.
2. **Background GPS is not guaranteed.** Mobile browsers pause `watchPosition`
   when the app is backgrounded/screen-locked; the UI states this. A native app
   or a foreground-service would be needed for guaranteed background tracking.
3. **Mobile GPS needs HTTPS.** Over plain-HTTP LAN IPs, some browsers block
   geolocation; use the simulation driver or serve via HTTPS.
4. **Single-node runtime.** The corridor loop and WebSocket manager run in one
   process (in-memory hysteresis state). Horizontal scaling would need shared
   state (e.g. Redis) and a message bus.
5. **Public OSRM rate limits.** The demo server is best-effort; for production,
   self-host OSRM or use a paid routing provider.
6. **Alembic not wired for dev.** Schema is created via `init_db()` + seed;
   production should add real migrations.
7. **Intersection matching is geometric.** Signals are matched to a route by
   proximity to the geometry (±120 m); a real deployment would use the actual
   road/intersection graph.
8. **Conflict handling for multiple ambulances** is basic: one assignment per
   emergency, ambulances marked ASSIGNED on offer to prevent double-assignment,
   and each corridor prioritises its own nearest signal. Cross-corridor signal
   contention (two ambulances wanting the same junction) is not yet arbitrated.

## Future work

- MQTT adapter for real ESP32 / hardware signal integration (designed as an
  optional, separately configurable component).
- Camera/sensor-based real traffic density.
- Cross-corridor priority arbitration and city-wide optimisation.
- Hospital capacity-aware routing and multi-ambulance coordination.
- Native driver app for reliable background GPS.
- Alembic migrations, PostgreSQL, Redis-backed shared engine state, auth refresh
  tokens, rate limiting, observability.

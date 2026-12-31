# AEGIS — Security & Safety

## Authentication & authorization

- **JWT** bearer tokens (`python-jose`, HS256), signed with `AEGIS_SECRET_KEY`.
  Change this in any non-local deployment (the default is clearly marked
  dev-only and must not be used in production).
- **bcrypt** password hashing (`passlib`). Plain-text passwords are never
  stored or logged.
- **Role-based access control**: `PUBLIC_USER`, `AMBULANCE_DRIVER`, `ADMIN`.
  - Signal override, AI toggle, simulation control, emergency list/cancel,
    audit log, adding drivers → **ADMIN only**.
  - GPS posting, assignment accept/journey actions → **driver only**, and only
    for the driver's own ambulance/assignment.
  - Emergency *reporting* and *status polling* are public by design (guest
    reporting), exposing only non-sensitive fields.

## Data protection

- WebSocket events are **filtered by role**. Public viewers receive only events
  scoped to their own emergency `public_code`; operational data (signals,
  corridor, full snapshot) is restricted to admins.
- Minimal PII: only a reporter-provided name/phone. All seed data is fictional.
- Secrets come from environment variables (`.env`), which is git-ignored. Only
  `.env.example` (no real secrets) is committed.

## Input validation & error handling

- All request bodies validated with Pydantic (coordinate ranges, enums, lengths).
- Login returns a **generic** error (no account enumeration).
- Signal transitions validated against the state machine; illegal transitions
  rejected (`409`) even under manual control.
- API failures are handled on the client with clear messages; the dashboard
  falls back to REST polling if WebSocket drops.

## Signal-control safety (simulation)

The signal controller is a **simulation** and never touches real infrastructure.
Safety constraints enforced in the simulation:

1. No jump straight to green — priority passes through
   `PREPARING → PRIORITY_REQUESTED` (stopping conflicts) with yellow + all-red
   clearance before `PRIORITY_ACTIVE`.
2. Minimum-green, yellow and all-red clearance intervals are honoured.
3. Only **one** intersection per corridor holds priority at a time.
4. Every transition is validated; illegal transitions are refused.
5. **Hysteresis** + GPS filtering: an intersection is cleared only after N
   consecutive confirmations — one noisy GPS fix never clears a signal.
6. **Stale GPS / comms loss** drives active priorities to `SAFE_MODE` and blocks
   new priority.
7. **Manual override** freezes automatic transitions for operator control.
8. Every priority request and transition is recorded (`signal_state_history`,
   `audit_logs`).

## AI OFF semantics

Turning the AI engine off disables **automatic priority generation only**. Safety
constraints, safe signal restoration and audit logging remain fully active.

## Production hardening checklist (not all enabled in the prototype)

- [ ] Set a strong `AEGIS_SECRET_KEY`; rotate regularly.
- [ ] Restrict `AEGIS_CORS_ORIGINS` to known origins (no `*`).
- [ ] Terminate TLS/HTTPS at a reverse proxy; required for mobile GPS.
- [ ] Add API rate limiting and request size limits at the gateway.
- [ ] Move to PostgreSQL with Alembic migrations and backups.
- [ ] Add refresh-token rotation and short access-token lifetimes.
- [ ] Centralised log shipping and alerting on SAFE_MODE / override events.

# AEGIS FLOW — Database

SQLite for development; the schema avoids SQLite-specific types so the same
models run on PostgreSQL in production (set `AEGIS_DATABASE_URL`). Alembic is
listed as a dependency for production migrations; the dev workflow uses
`init_db()` + the seed script.

## Entities

| Table | Purpose | Key relationships |
|-------|---------|-------------------|
| `users` | Accounts (admin, drivers) + hashed password + role | 1–1 `drivers` |
| `drivers` | Driver profile, online flag | → `users`, 1–1 `ambulances` |
| `ambulances` | Unit, status, last known GPS (denormalized) | → `drivers` |
| `hospitals` | Destination hospitals | referenced by assignments |
| `emergencies` | Public report: category, location, status | 1–1 `emergency_assignments` |
| `emergency_assignments` | Links an emergency to an ambulance + hospital | → `emergencies`, `ambulances`, `hospitals` |
| `gps_pings` | Historical GPS track (gps or sim) | → `ambulances`, `assignments` |
| `routes` | Route geometry, distance, duration, provider | 1–1 `assignment`; 1–N intersections |
| `route_intersections` | Signals on a route, ordered, with distance-along | → `routes`, `traffic_signals` |
| `traffic_signals` | Intersection, state, density, manual flag | referenced by route_intersections |
| `signal_state_history` | Every signal transition (audit of control) | → `traffic_signals`, `assignments` |
| `corridors` | Active corridor + current target intersection | 1–1 `assignment` |
| `system_settings` | Runtime toggles (`ai_enabled`, `simulation_paused`) | — |
| `audit_logs` | Every critical operation | — |

## Relationship diagram

```mermaid
erDiagram
    USERS ||--o| DRIVERS : has
    DRIVERS ||--o| AMBULANCES : drives
    EMERGENCIES ||--o| EMERGENCY_ASSIGNMENTS : "offered via"
    AMBULANCES ||--o{ EMERGENCY_ASSIGNMENTS : "assigned to"
    HOSPITALS ||--o{ EMERGENCY_ASSIGNMENTS : destination
    EMERGENCY_ASSIGNMENTS ||--o| ROUTES : has
    EMERGENCY_ASSIGNMENTS ||--o| CORRIDORS : has
    ROUTES ||--o{ ROUTE_INTERSECTIONS : contains
    TRAFFIC_SIGNALS ||--o{ ROUTE_INTERSECTIONS : "appears in"
    TRAFFIC_SIGNALS ||--o{ SIGNAL_STATE_HISTORY : logs
    AMBULANCES ||--o{ GPS_PINGS : tracks
```

## Notes

- **Timestamps:** `created_at` / `updated_at` on most tables (indexed on
  `created_at`).
- **Indexes:** on foreign keys, status fields, codes and time columns used for
  dashboard reads.
- **Passwords:** stored only as bcrypt hashes (`users.hashed_password`). Plain
  text is never persisted.
- **Minimal PII:** only a reporter name/phone the user chooses to provide; all
  seed data is fictional.
- **Denormalization:** `ambulances.last_lat/last_lng/last_gps_at` are copies of
  the newest `gps_pings` row, kept for fast dashboard snapshots.

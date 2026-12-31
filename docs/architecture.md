# AEGIS — Architecture

## 1. Overview

AEGIS is a client–server system. All critical decisions (dispatch, routing,
corridor progression, signal priority) are made by the **backend**; clients only
present state and capture input. Clients communicate over **REST** (requests)
and **WebSocket** (live updates). REST remains fully functional if WebSocket is
unavailable.

## 2. Component diagram

```mermaid
flowchart TD
    P1[Phone 1 - Emergency App]
    P2[Phone 2 - Driver App]
    DB_UI[Laptop - Command Dashboard]

    subgraph Backend[FastAPI Backend]
        API[REST API + WebSocket]
        AUTH[Auth / RBAC - JWT]
        DISP[Dispatch service]
        subgraph AI[AI Engine]
            RT[Route engine - OSRM/sim]
            ETA[ETA engine]
            TR[Traffic engine - simulated]
            COR[Corridor engine]
            SIG[Signal state machine]
        end
        RUN[Engine runtime loop]
        STORE[(SQLite / PostgreSQL)]
    end

    P1 -- "report + GPS" --> API
    P2 -- "GPS + status" --> API
    DB_UI -- "control + monitor" --> API
    API --> AUTH
    API --> DISP
    DISP --> RT
    RUN --> COR
    COR --> SIG
    COR --> ETA
    RT --> TR
    API <--> STORE
    RUN --> API
    API == "WebSocket events" ==> DB_UI
    API == "WebSocket events" ==> P2
    API == "scoped events" ==> P1
```

## 3. The dynamic corridor (core innovation)

The corridor engine runs once per tick for every active assignment:

1. Project the ambulance's current GPS onto the route geometry (how far along).
2. For each upcoming intersection, compute remaining distance and choose an
   *intent*: `normal` → `prepare` → `priority` → `clear`.
3. Only the **nearest** upcoming intersection may receive `priority`; the next
   one may `prepare`. This produces the moving corridor:

```
Ambulance → SIG1 → SIG2 → SIG3 → Hospital
state:      PRIORITY  PREPARING  NORMAL
(after SIG1 cleared)
state:      NORMAL    PRIORITY   PREPARING
```

4. Each intent is realised by the **safe signal state machine**, which enforces
   minimum-green / yellow / all-red clearance and legal transitions only.
5. **Hysteresis**: an intersection is only marked "passed" after N consecutive
   confirmations, so a single noisy GPS reading never clears a signal.
6. **Stale GPS**: suppresses new priority and drives active priorities to
   `SAFE_MODE`.

## 4. Emergency sequence

```mermaid
sequenceDiagram
    participant Pub as Phone 1
    participant API as Backend
    participant Drv as Phone 2
    participant Dash as Dashboard

    Pub->>API: POST /api/emergencies (GPS)
    API->>API: persist + find nearest available ambulance
    API-->>Dash: emergency.created / ambulance.assigned (WS)
    API-->>Drv: ambulance.assigned (WS, scoped)
    Drv->>API: POST decision {accept:true}
    API->>API: build route (OSRM/sim) + match intersections + start corridor
    API-->>Dash: route.updated (WS)
    loop every tick
        Drv->>API: GPS (or simulation driver)
        API->>API: corridor.tick -> signal transitions
        API-->>Dash: ambulance.location / signal.updated / corridor.updated (WS)
    end
    Drv->>API: action complete
    API->>API: stop corridor, restore signals safely, free ambulance
    API-->>Dash: emergency.updated / signal.updated (WS)
```

## 5. Frontend structure decision

The brief specifies three separate interfaces. We deliver them as **one Vite
application with three route-isolated interfaces**:

- `src/interfaces/emergency/` — Phone 1
- `src/interfaces/driver/` — Phone 2
- `src/interfaces/dashboard/` — Laptop

**Why:** for a 2-phone/1-laptop LAN demo this is materially simpler — one dev
server, one `npm install`, each device just opens a different path — while
keeping full separation of concerns (isolated modules, no shared screen state,
role-scoped auth and WebSocket channels). This is the "improve the structure
when justified" allowance in the brief. Splitting into three deployables later
is mechanical (each interface folder is self-contained).

### Frontend module map

| Area | Module |
|------|--------|
| Route table | `src/main.tsx` |
| Design tokens | `tailwind.config.js`, `src/index.css` |
| UI primitives | `src/components/ui.tsx` |
| Application chrome | `src/components/AppShell.tsx` |
| Map rendering | `src/components/{MapView,LocationPicker}.tsx` |
| Map marker factories | `src/components/mapMarkers.ts` |
| API client | `src/lib/api.ts` |
| Live data hooks | `src/lib/{useWebSocket,useGeolocation}.ts` |
| Dashboard state | `src/interfaces/dashboard/useDashboardState.ts` |

Pages compose the primitives in `ui.tsx` rather than hand-rolling borders,
shadows or accent colours. See [design-system.md](design-system.md).

## 6. Backend module map

| Area | Module |
|------|--------|
| Entry / lifespan | `app/main.py` |
| Config / security | `app/core/` |
| Models (ORM) | `app/models/models.py` |
| Schemas (Pydantic) | `app/schemas/schemas.py` |
| REST routers | `app/api/{auth,emergencies,driver,gps,signals,system,ws}.py` |
| AI engine | `app/ai_engine/{route,eta,traffic,corridor,signal}_engine.py` |
| Services | `app/services/{dispatch,corridor_stop,snapshot,engine_runtime,settings_store,geo,audit,codes}.py` |
| Realtime | `app/communication/ws_manager.py` |
| Database | `app/database/{db,seed}.py` |
```

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  LogOut, Siren, Ambulance, TrafficCone, Activity, Cpu, Pause, Play,
  Radio, Gauge, Inbox, UserPlus,
} from "lucide-react";
import { api, ApiError, saveAuth, getToken, clearAuth } from "../../lib/api";
import {
  Button, Card, Badge, Stat, ConnDot, SimTag, Field, Input, Alert, Toggle,
  Modal, Spinner, LoadingPanel, EmptyState, TableWrap, Table, Th, Td,
  IconButton, HazardNote, cx, type Tone,
} from "../../components/ui";
import { AppShell, PrototypeFooter, Wordmark } from "../../components/AppShell";
import { useDashboardState } from "./useDashboardState";
import AddDriverModal from "./AddDriverModal";
import MapView from "../../components/MapView";
import { SIGNAL_STATE_COLORS, SIGNAL_STATE_ON_COLORS, LIGHT_COLORS, DEMO_LOGINS } from "../../lib/constants";
import type { SignalRow } from "../../lib/types";

export default function Dashboard() {
  const [authed, setAuthed] = useState(!!getToken());
  if (!authed) return <AdminLogin onLogin={() => setAuthed(true)} />;
  return <DashboardMain onLogout={() => setAuthed(false)} />;
}

/* ------------------------------------------------------------------ auth */

function AdminLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState(DEMO_LOGINS?.admin.username ?? "");
  const [password, setPassword] = useState(DEMO_LOGINS?.admin.password ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setErr(null);
    setBusy(true);
    try {
      const res = await api.login(username, password);
      if (res.role !== "ADMIN") {
        setErr("Administrator account required.");
        return;
      }
      saveAuth(res.access_token, res.role, res.full_name);
      onLogin();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="on-night grid min-h-full place-items-center bg-night px-4 py-10">
      <a href="#aegis-main" className="skip-link">
        Skip to main content
      </a>
      <main id="aegis-main" tabIndex={-1} className="w-full max-w-sm focus:outline-none">
        <div className="mb-6 flex justify-center">
          <Wordmark surface="night" size="lg" />
        </div>
        <Card surface="night" title="Command centre — sign in" shadow="lg">
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              go();
            }}
          >
            <Field label="Username" htmlFor="admin-user" className="[&_label]:text-paper">
              <Input
                id="admin-user"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="admin-pass" className="[&_label]:text-paper">
              <Input
                id="admin-pass"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {err && <Alert kind="error">{err}</Alert>}
            <Button type="submit" block size="lg" disabled={busy}>
              {busy ? <Spinner label="Signing in" /> : "Sign in"}
            </Button>
            {DEMO_LOGINS && (
              <p className="brut-label text-center text-paper/60">
                Demo: {DEMO_LOGINS.admin.username} / {DEMO_LOGINS.admin.password}
              </p>
            )}
            <Link
              to="/"
              className="brut-label block text-center text-signal-amber underline underline-offset-4"
            >
              Back to interfaces
            </Link>
          </form>
        </Card>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------- dashboard */

function DashboardMain({ onLogout }: { onLogout: () => void }) {
  const { snap, connected, reloadSnapshot } = useDashboardState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingDriver, setAddingDriver] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);

  if (!snap) {
    return <LoadingPanel surface="night">Connecting to AEGIS command server</LoadingPanel>;
  }

  const stats = snap.stats;
  const activeAmb = snap.ambulances.find(
    (a) => a.lat != null && a.status !== "OFFLINE" && a.status !== "AVAILABLE",
  );
  const follow = activeAmb?.lat != null ? ([activeAmb.lat, activeAmb.lng!] as [number, number]) : null;
  const center: [number, number] = snap.signals[0]
    ? [snap.signals[0].lat, snap.signals[0].lng]
    : [12.9611, 77.603];

  async function guard(fn: () => Promise<unknown>, failMsg: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await reloadSnapshot();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : failMsg);
    } finally {
      setBusy(false);
    }
  }

  const toggleAi = () => guard(() => api.toggleAi(!stats.ai_enabled), "Could not toggle the AI engine");
  const togglePause = () =>
    guard(() => api.pauseSim(!stats.simulation_paused), "Could not change the simulation state");
  const override = (code: string, body: any) =>
    guard(() => api.overrideSignal(code, body), "Override failed");

  async function confirmCancel() {
    const code = cancelTarget;
    setCancelTarget(null);
    if (code) await guard(() => api.cancelEmergency(code), "Could not cancel the emergency");
  }

  const activeEmergencies = snap.emergencies.filter(
    (e) => !["COMPLETED", "CANCELLED"].includes(e.status),
  );

  return (
    <AppShell
      surface="night"
      width="wide"
      title={<Wordmark surface="night" size="sm" tag="Command Centre" />}
      right={
        <>
          <ConnDot connected={connected} surface="night" />
          <Badge tone={stats.ai_enabled ? "green" : "red"}>
            AI {stats.ai_enabled ? "On" : "Off"}
          </Badge>
          <IconButton
            label="Log out"
            variant="night"
            onClick={() => {
              clearAuth();
              onLogout();
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </>
      }
      footer={<PrototypeFooter surface="night" />}
    >
      <div className="space-y-5">
        {error && (
          <Alert kind="error" className="shadow-brut-sm-light">
            {error}
          </Alert>
        )}

        {/* Metrics */}
        <section aria-label="System metrics">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
            <Stat label="Total" value={stats.total_emergencies} icon={<Siren className="h-4 w-4" />} />
            <Stat label="Active" value={stats.active_emergencies} tone="red" icon={<Activity className="h-4 w-4" />} />
            <Stat label="Available" value={stats.available_ambulances} tone="green" icon={<Ambulance className="h-4 w-4" />} />
            <Stat label="Assigned" value={stats.assigned_ambulances} tone="blue" icon={<Ambulance className="h-4 w-4" />} />
            <Stat label="Corridors" value={stats.active_corridors} tone="violet" icon={<Radio className="h-4 w-4" />} />
            <Stat label="Priorities" value={stats.active_priorities} tone="amber" icon={<TrafficCone className="h-4 w-4" />} />
            <Stat
              label="Health"
              value={stats.system_health}
              tone="cyan"
              icon={<Gauge className="h-4 w-4" />}
              className="col-span-2 sm:col-span-1 [&>div:last-child]:text-xl"
            />
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Map */}
          <Card
            surface="night"
            title="Live operations map"
            icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
            className="lg:col-span-2"
          >
            <div className="h-[380px] sm:h-[460px]">
              <MapView
                center={center}
                zoom={14}
                ambulances={snap.ambulances.filter((a) => a.lat != null)}
                signals={snap.signals}
                routes={snap.routes}
                emergencies={activeEmergencies}
                follow={follow}
              />
            </div>
          </Card>

          {/* System control */}
          <Card
            surface="night"
            title="System control"
            icon={<Cpu className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            <div className="space-y-3 p-3">
              <ControlRow
                label="AI decision engine"
                desc="Automatic priority generation"
                on={stats.ai_enabled}
                onToggle={toggleAi}
                disabled={busy}
              />
              <ControlRow
                label="Simulation"
                desc={stats.simulation_paused ? "Paused" : "Running"}
                on={!stats.simulation_paused}
                onToggle={togglePause}
                disabled={busy}
                icon={
                  stats.simulation_paused ? (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              />
              <HazardNote>
                <b className="font-extrabold text-ink">Safety note.</b> Turning the AI off
                disables automatic priority only — safety constraints, signal restoration and
                audit logging stay active. All signal control is a <SimTag /> simulation, not
                a certified traffic controller.
              </HazardNote>
            </div>
          </Card>
        </div>

        {/* Signal simulator */}
        <Card
          surface="night"
          title="Traffic signal simulator"
          icon={<TrafficCone className="h-3.5 w-3.5" aria-hidden="true" />}
          actions={<Badge tone="amber">{snap.signals.length} nodes</Badge>}
        >
          {snap.signals.length === 0 ? (
            <EmptyState surface="night" title="No signals registered" icon={<TrafficCone className="h-6 w-6" />}>
              Seed the demo database to populate the intersection network.
            </EmptyState>
          ) : (
            <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {snap.signals.map((s) => (
                <SignalCard key={s.id} s={s} onOverride={override} busy={busy} />
              ))}
            </div>
          )}
        </Card>

        {/* Monitoring tables */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card
            surface="night"
            title="Emergency monitoring"
            icon={<Siren className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {snap.emergencies.length === 0 ? (
              <EmptyState surface="night" title="No emergencies yet" icon={<Inbox className="h-6 w-6" />}>
                Reports submitted from the emergency app appear here immediately.
              </EmptyState>
            ) : (
              <TableWrap className="max-h-80">
                <Table>
                  <thead>
                    <tr>
                      <Th>ID</Th>
                      <Th>Type</Th>
                      <Th>Status</Th>
                      <Th>Source</Th>
                      <Th className="text-right">Action</Th>
                    </tr>
                  </thead>
                  <tbody className="bg-paper-raised text-ink">
                    {snap.emergencies.map((e) => (
                      <tr key={e.id} className="hover:bg-paper-sunk">
                        <Td className="font-mono text-xs font-bold text-brand">{e.public_code}</Td>
                        <Td className="text-xs font-semibold">{e.category.replace(/_/g, " ")}</Td>
                        <Td>
                          <Badge tone={statusTone(e.status)}>{e.status.replace(/_/g, " ")}</Badge>
                        </Td>
                        <Td>
                          {e.location_source === "gps" ? <Badge tone="green">GPS</Badge> : <SimTag />}
                        </Td>
                        <Td className="text-right">
                          {!["COMPLETED", "CANCELLED"].includes(e.status) && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busy}
                              onClick={() => setCancelTarget(e.public_code)}
                            >
                              Cancel
                            </Button>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            )}
          </Card>

          <Card
            surface="night"
            title="Ambulance monitoring"
            icon={<Ambulance className="h-3.5 w-3.5" aria-hidden="true" />}
            actions={
              <Button size="sm" onClick={() => setAddingDriver(true)}>
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Add driver
              </Button>
            }
          >
            {snap.ambulances.length === 0 ? (
              <EmptyState surface="night" title="No ambulances registered" icon={<Ambulance className="h-6 w-6" />}>
                Add a driver to register their ambulance.
              </EmptyState>
            ) : (
              <TableWrap className="max-h-80">
                <Table>
                  <thead>
                    <tr>
                      <Th>Unit</Th>
                      <Th>Status</Th>
                      <Th>Speed</Th>
                      <Th>GPS</Th>
                    </tr>
                  </thead>
                  <tbody className="bg-paper-raised text-ink">
                    {snap.ambulances.map((a) => (
                      <tr key={a.id} className="hover:bg-paper-sunk">
                        <Td className="font-mono text-xs font-bold">{a.code}</Td>
                        <Td>
                          <Badge
                            tone={
                              a.status === "EN_ROUTE"
                                ? "blue"
                                : a.status === "AVAILABLE"
                                  ? "green"
                                  : "slate"
                            }
                          >
                            {a.status.replace(/_/g, " ")}
                          </Badge>
                        </Td>
                        <Td className="font-mono text-xs">
                          {a.speed_kmh != null ? `${a.speed_kmh.toFixed(0)} km/h` : "--"}
                        </Td>
                        <Td>
                          <Badge tone={a.gps_fresh ? "green" : "amber"}>
                            {a.gps_fresh ? "Fresh" : "Stale"}
                          </Badge>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            )}
          </Card>
        </div>
      </div>

      {addingDriver && (
        <AddDriverModal
          defaultBase={center}
          onClose={() => setAddingDriver(false)}
          onCreated={reloadSnapshot}
        />
      )}

      <Modal
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel emergency"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep active
            </Button>
            <Button variant="danger" onClick={confirmCancel}>
              Cancel emergency
            </Button>
          </>
        }
      >
        Cancelling <span className="font-mono font-bold">{cancelTarget}</span> stops its
        corridor and restores every signal it is currently holding. This cannot be undone.
      </Modal>
    </AppShell>
  );
}

/* ------------------------------------------------------------ dashboard parts */

function ControlRow({
  label,
  desc,
  on,
  onToggle,
  disabled,
  icon,
}: {
  label: string;
  desc: string;
  on: boolean;
  onToggle: () => void;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-3 border-paper bg-night-sunk px-3 py-2.5">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-paper">
          {icon}
          {label}
        </p>
        <p className="brut-label mt-0.5 text-paper/60">{desc}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="brut-label hidden text-paper sm:inline">{on ? "On" : "Off"}</span>
        <Toggle checked={on} onChange={onToggle} label={label} disabled={disabled} surface="night" />
      </div>
    </div>
  );
}

function SignalCard({
  s,
  onOverride,
  busy,
}: {
  s: SignalRow;
  onOverride: (code: string, body: any) => void;
  busy: boolean;
}) {
  const stateColor = SIGNAL_STATE_COLORS[s.state] || "#5c5c66";
  const stateTextColor = SIGNAL_STATE_ON_COLORS[s.state] || "#ffffff";
  return (
    <div className="border-3 border-ink bg-paper-raised shadow-brut-sm">
      <div className="flex items-start justify-between gap-2 border-b-3 border-ink px-2.5 py-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold leading-tight text-ink">{s.code}</p>
          <p className="truncate text-[11px] text-ink-mute">{s.name}</p>
        </div>
        <TrafficLight light={s.light} active={s.state === "PRIORITY_ACTIVE"} />
      </div>

      <dl className="space-y-1 px-2.5 py-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="brut-label text-ink-mute">State</dt>
          <dd
            className="border-2 border-ink px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
            style={{ background: stateColor, color: stateTextColor }}
          >
            {s.state.replace(/_/g, " ")}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="brut-label text-ink-mute">Density (sim)</dt>
          <dd className="font-mono font-bold text-ink">{s.density}</dd>
        </div>
      </dl>

      {s.manual_override && (
        <p className="border-y-3 border-ink bg-signal-amber px-2.5 py-1 text-center font-mono text-[10px] font-bold uppercase tracking-label text-ink">
          Manual override
        </p>
      )}

      <div className="flex gap-1.5 p-2">
        <Button
          variant={s.manual_override ? "warn" : "ghost"}
          size="sm"
          className="flex-1"
          disabled={busy}
          onClick={() => onOverride(s.code, { manual_override: !s.manual_override })}
        >
          {s.manual_override ? "Release" : "Manual"}
        </Button>
        <Button
          variant="danger"
          size="sm"
          className="flex-1"
          disabled={busy}
          onClick={() => onOverride(s.code, { state: "SAFE_MODE" })}
        >
          Safe
        </Button>
      </div>
    </div>
  );
}

function TrafficLight({ light, active }: { light: string; active: boolean }) {
  return (
    <div className="relative flex shrink-0 flex-col items-center gap-1 border-3 border-ink bg-ink p-1">
      {active && (
        <span
          className="animate-pulse-ring absolute inset-0 bg-signal-green/40"
          aria-hidden="true"
        />
      )}
      {(["RED", "YELLOW", "GREEN"] as const).map((c) => (
        <span
          key={c}
          aria-hidden="true"
          className="h-3 w-3 border-2 border-paper"
          style={{ background: light === c ? LIGHT_COLORS[c] : "#2a2a30" }}
        />
      ))}
      <span className="sr-only">Light is {light.toLowerCase()}</span>
    </div>
  );
}

function statusTone(status: string): Tone {
  if (status === "COMPLETED") return "green";
  if (status === "CANCELLED") return "red";
  if (
    ["ASSIGNED", "EN_ROUTE_TO_PATIENT", "EN_ROUTE_TO_HOSPITAL", "APPROACHING"].includes(status)
  ) {
    return "blue";
  }
  return "amber";
}

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Ambulance, LogOut, Navigation, Play, Square, CheckCircle2, XCircle,
  Radio, Satellite, Hospital, MapPin,
} from "lucide-react";
import { api, ApiError, saveAuth, getToken, clearAuth, getName } from "../../lib/api";
import { useGeolocation } from "../../lib/useGeolocation";
import {
  Button, Card, Badge, ConnDot, SimTag, Field, Input, Alert, Spinner,
  Toggle, EmptyState, IconButton, HazardNote,
} from "../../components/ui";
import { AppShell, PrototypeFooter, Wordmark } from "../../components/AppShell";
import { DEMO_LOGINS } from "../../lib/constants";
import { useWebSocket } from "../../lib/useWebSocket";

export default function DriverApp() {
  const [authed, setAuthed] = useState(!!getToken());
  if (!authed) return <DriverLogin onLogin={() => setAuthed(true)} />;
  return <DriverHome onLogout={() => setAuthed(false)} />;
}

/* ------------------------------------------------------------------ auth */

function DriverLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState(DEMO_LOGINS?.driver.username ?? "");
  const [password, setPassword] = useState(DEMO_LOGINS?.driver.password ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setErr(null);
    setBusy(true);
    try {
      const res = await api.login(username, password);
      if (res.role !== "AMBULANCE_DRIVER") {
        setErr("This login is not an ambulance driver account.");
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
    <AppShell width="phone" title={<Wordmark size="sm" tag="Driver" />} footer={<PrototypeFooter />}>
      <div className="mt-4">
        <div className="mb-5 grid h-16 w-16 place-items-center border-3 border-ink bg-signal-green shadow-brut">
          <Ambulance className="h-8 w-8 text-ink" aria-hidden="true" />
        </div>
        <h1 className="font-display text-display-sm">Driver sign in</h1>
        <div className="mb-5 mt-2 h-1 w-16 bg-ink" aria-hidden="true" />

        <Card shadow="lg">
          <form
            className="space-y-4 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              go();
            }}
          >
            <Field label="Driver ID" htmlFor="drv-user">
              <Input
                id="drv-user"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="drv-pass">
              <Input
                id="drv-pass"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {err && <Alert kind="error">{err}</Alert>}
            <Button type="submit" variant="success" block size="lg" disabled={busy}>
              {busy ? <Spinner label="Signing in" /> : "Sign in"}
            </Button>
            {DEMO_LOGINS && (
              <p className="brut-label text-center text-ink-mute">
                Demo: {DEMO_LOGINS.driver.username} / {DEMO_LOGINS.driver.password}
              </p>
            )}
            <Link
              to="/"
              className="brut-label block text-center text-brand underline underline-offset-4"
            >
              Back to interfaces
            </Link>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}

/* ----------------------------------------------------------------- home */

function DriverHome({ onLogout }: { onLogout: () => void }) {
  const geo = useGeolocation();
  const [online, setOnline] = useState(false);
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gpsMode, setGpsMode] = useState<"off" | "real" | "sim">("off");

  const refresh = useCallback(async () => {
    try {
      const res = await api.driverAssignment();
      setData(res);
      setOnline(res.ambulance?.status !== "OFFLINE");
      if (res.assignment?.is_simulating) setGpsMode("sim");
    } catch {
      /* ignore transient */
    }
  }, []);

  const { connected } = useWebSocket(() => refresh());

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const assignment = data?.assignment;
  const ambulance = data?.ambulance;

  /** Runs a mutating call, surfacing failures instead of swallowing them. */
  async function guard(fn: () => Promise<unknown>, failMsg: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : failMsg);
    } finally {
      setBusy(false);
    }
  }

  async function toggleOnline() {
    await guard(async () => {
      const res = await api.setAvailability(!online);
      setOnline(res.online);
    }, "Could not change availability");
  }

  async function decide(accept: boolean) {
    if (!assignment) return;
    setMsg(null);
    await guard(async () => {
      await api.decide(assignment.id, accept);
      setMsg(accept ? "Assignment accepted. Route is being prepared." : "Assignment rejected.");
    }, "Action failed");
  }

  const action = (a: string) =>
    assignment ? guard(() => api.driverAction(assignment.id, a), "Action failed") : undefined;

  // --- Real GPS tracking: watch position and POST to backend ---
  const lastSent = useRef(0);
  const startRealGps = useCallback(() => {
    if (!assignment) return;
    setGpsMode("real");
    geo.startWatch(async (fix) => {
      const now = Date.now();
      if (now - lastSent.current < 2500) return; // throttle to ~1 update / 2.5s
      lastSent.current = now;
      try {
        await api.postGps({
          lat: fix.lat,
          lng: fix.lng,
          accuracy_m: fix.accuracy,
          source: "gps",
        });
      } catch {
        /* keep trying on next fix */
      }
    });
  }, [assignment, geo]);

  function stopRealGps() {
    geo.stopWatch();
    setGpsMode("off");
  }

  async function startSim() {
    if (!assignment) return;
    await guard(async () => {
      await api.startSim(assignment.id, 50);
      setGpsMode("sim");
    }, "Could not start the drive simulation");
  }

  async function stopSim() {
    if (!assignment) return;
    await guard(async () => {
      await api.stopSim(assignment.id);
      setGpsMode("off");
    }, "Could not stop the drive simulation");
  }

  return (
    <AppShell
      width="phone"
      title={
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center border-3 border-ink bg-signal-green"
            aria-hidden="true"
          >
            <Ambulance className="h-4 w-4 text-ink" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-extrabold leading-tight text-ink">
              {getName() || "Driver"}
            </span>
            <span className="brut-label block text-ink-mute">{ambulance?.code ?? "--"}</span>
          </span>
        </span>
      }
      right={
        <>
          <ConnDot connected={connected} />
          <IconButton
            label="Log out"
            onClick={() => {
              clearAuth();
              onLogout();
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </>
      }
      footer={<PrototypeFooter />}
    >
      <div className="space-y-4">
        {/* Availability */}
        <Card>
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold text-ink">Availability</p>
              <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                {online ? "Online and dispatchable" : "Offline"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge tone={online ? "green" : "slate"}>{online ? "Online" : "Offline"}</Badge>
              <Toggle
                checked={online}
                onChange={toggleOnline}
                label="Availability"
                disabled={busy}
              />
            </div>
          </div>
        </Card>

        {error && <Alert kind="error">{error}</Alert>}
        {msg && <Alert kind="info">{msg}</Alert>}

        {/* No assignment */}
        {!assignment && (
          <Card>
            <EmptyState
              icon={<Radio className="h-6 w-6" aria-hidden="true" />}
              title={online ? "Waiting for assignments" : "You are offline"}
            >
              {online
                ? "You will be notified here the moment an emergency is dispatched to this unit."
                : "Go online above to start receiving emergency assignments."}
            </EmptyState>
          </Card>
        )}

        {/* Pending assignment */}
        {assignment?.status === "PENDING" && (
          <Card
            title="New emergency assignment"
            icon={<Radio className="h-3.5 w-3.5" aria-hidden="true" />}
            shadow="lg"
            className="border-signal-red"
          >
            <div className="space-y-3 p-4">
              <Row
                label="Emergency ID"
                value={
                  <span className="font-mono font-bold text-brand">
                    {assignment.emergency.public_code}
                  </span>
                }
              />
              <Row
                label="Type"
                value={<Badge tone="red">{assignment.emergency.category.replace(/_/g, " ")}</Badge>}
              />
              <Row
                label="Location"
                value={
                  <span className="font-mono text-xs font-bold">
                    {assignment.emergency.lat.toFixed(4)}, {assignment.emergency.lng.toFixed(4)}
                  </span>
                }
              />
              {assignment.emergency.description && (
                <p className="border-3 border-ink bg-paper-sunk px-3 py-2 text-sm font-medium text-ink-soft">
                  {assignment.emergency.description}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="success" onClick={() => decide(true)} disabled={busy}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Accept
                </Button>
                <Button variant="ghost" onClick={() => decide(false)} disabled={busy}>
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Reject
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Active assignment */}
        {assignment && assignment.status !== "PENDING" && (
          <>
            <Card
              title="Active assignment"
              icon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <div className="space-y-3 p-4">
                <Row
                  label="Emergency"
                  value={
                    <span className="font-mono font-bold text-brand">
                      {assignment.emergency.public_code}
                    </span>
                  }
                />
                <Row
                  label="Status"
                  value={<Badge tone="blue">{assignment.status.replace(/_/g, " ")}</Badge>}
                />
                <Row
                  label="Patient"
                  value={
                    <span className="font-mono text-xs font-bold">
                      {assignment.emergency.lat.toFixed(4)}, {assignment.emergency.lng.toFixed(4)}
                    </span>
                  }
                />
                {assignment.hospital && (
                  <Row
                    label="Hospital"
                    value={
                      <span className="flex items-center gap-1.5 text-right">
                        <Hospital className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {assignment.hospital.name}
                      </span>
                    }
                  />
                )}
              </div>
            </Card>

            {/* GPS tracking */}
            <Card
              title="GPS tracking"
              icon={<Satellite className="h-3.5 w-3.5" aria-hidden="true" />}
              actions={
                gpsMode === "off" ? (
                  <Badge tone="slate">Off</Badge>
                ) : gpsMode === "real" ? (
                  <Badge tone="green">Live</Badge>
                ) : (
                  <Badge tone="amber">Simulated</Badge>
                )
              }
            >
              <div className="space-y-3 p-4">
                {geo.fix && gpsMode === "real" && (
                  <p className="border-3 border-ink bg-paper-sunk px-2.5 py-1.5 font-mono text-xs font-bold text-ink">
                    {geo.fix.lat.toFixed(5)}, {geo.fix.lng.toFixed(5)} +/-
                    {Math.round(geo.fix.accuracy)}m
                  </p>
                )}
                {geo.error && gpsMode === "real" && <Alert kind="warn">{geo.error}</Alert>}

                <HazardNote>
                  <b className="font-extrabold text-ink">Background GPS is not guaranteed.</b> The
                  browser may pause position updates when the app is backgrounded. Keep this
                  screen in the foreground during a run.
                </HazardNote>

                <div className="grid grid-cols-2 gap-2">
                  {gpsMode !== "real" ? (
                    <Button variant="ghost" onClick={startRealGps} disabled={busy}>
                      <Navigation className="h-4 w-4" aria-hidden="true" />
                      Live GPS
                    </Button>
                  ) : (
                    <Button variant="ghost" onClick={stopRealGps}>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      Stop live
                    </Button>
                  )}
                  {gpsMode !== "sim" ? (
                    <Button variant="warn" onClick={startSim} disabled={busy}>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Simulate
                    </Button>
                  ) : (
                    <Button variant="ghost" onClick={stopSim} disabled={busy}>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      Stop sim
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* Journey controls */}
            <Card title="Journey controls">
              <div className="grid grid-cols-2 gap-2 p-4">
                <Button variant="ghost" onClick={() => action("confirm_pickup")} disabled={busy}>
                  Confirm pickup
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => action("start_hospital_route")}
                  disabled={busy}
                >
                  Hospital leg
                </Button>
                <Button variant="success" onClick={() => action("complete")} disabled={busy}>
                  Complete
                </Button>
                <Button variant="danger" onClick={() => action("cancel")} disabled={busy}>
                  Report cancel
                </Button>
              </div>
            </Card>

            <div className="flex items-center justify-center gap-2 text-center text-[11px] text-ink-mute">
              <SimTag /> Use "Simulate" to demo a run without moving the phone.
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b-2 border-ink/15 pb-2 last:border-0 last:pb-0">
      <span className="brut-label shrink-0 pt-0.5 text-ink-mute">{label}</span>
      <span className="min-w-0 text-right text-sm font-semibold text-ink">{value}</span>
    </div>
  );
}

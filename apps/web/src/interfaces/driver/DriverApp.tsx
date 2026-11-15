import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Ambulance, LogOut, Loader2, MapPin, Navigation, Play, Square,
  CheckCircle2, XCircle, Radio, Satellite,
} from "lucide-react";
import { api, ApiError, saveAuth, getToken, clearAuth, getName } from "../../lib/api";
import { useGeolocation } from "../../lib/useGeolocation";
import { Button, Card, Badge, ConnDot, SimTag } from "../../components/ui";
import { useWebSocket } from "../../lib/useWebSocket";

export default function DriverApp() {
  const [authed, setAuthed] = useState(!!getToken());
  if (!authed) return <DriverLogin onLogin={() => setAuthed(true)} />;
  return <DriverHome onLogout={() => setAuthed(false)} />;
}

function DriverLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("driver1");
  const [password, setPassword] = useState("driver123");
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
    <div className="mx-auto min-h-full max-w-md bg-navy-900 px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Ambulance className="h-6 w-6 text-aegis-green" />
          <span className="text-lg font-extrabold text-white">AEGIS Driver</span>
        </div>
        <Link to="/" className="text-xs text-slate-500 hover:text-slate-300">Home</Link>
      </div>
      <Card title="Driver Login" className="space-y-3 p-5">
        <input
          className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
          placeholder="Driver ID"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          type="password"
          className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
        />
        {err && <p className="text-sm text-red-300">{err}</p>}
        <Button variant="success" className="w-full" onClick={go} disabled={busy}>
          {busy ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : "Sign in"}
        </Button>
        <p className="text-center text-[11px] text-slate-600">Demo: driver1 / driver123</p>
      </Card>
    </div>
  );
}

function DriverHome({ onLogout }: { onLogout: () => void }) {
  const geo = useGeolocation();
  const [online, setOnline] = useState(false);
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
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

  useWebSocket(() => refresh());

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const assignment = data?.assignment;
  const ambulance = data?.ambulance;

  async function toggleOnline() {
    setBusy(true);
    try {
      const res = await api.setAvailability(!online);
      setOnline(res.online);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function decide(accept: boolean) {
    if (!assignment) return;
    setBusy(true);
    setMsg(null);
    try {
      await api.decide(assignment.id, accept);
      setMsg(accept ? "Assignment accepted. Route is being prepared." : "Assignment rejected.");
      await refresh();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function action(a: string) {
    if (!assignment) return;
    setBusy(true);
    try {
      await api.driverAction(assignment.id, a);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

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
          lat: fix.lat, lng: fix.lng, accuracy_m: fix.accuracy, source: "gps",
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
    await api.startSim(assignment.id, 50);
    setGpsMode("sim");
    await refresh();
  }
  async function stopSim() {
    if (!assignment) return;
    await api.stopSim(assignment.id);
    setGpsMode("off");
    await refresh();
  }

  return (
    <div className="mx-auto min-h-full max-w-md bg-navy-900 px-4 py-5">
      <header className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Ambulance className="h-6 w-6 text-aegis-green" />
          <div>
            <p className="text-sm font-bold text-white">{getName() || "Driver"}</p>
            <p className="text-[11px] text-slate-500">{ambulance?.code ?? "—"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <ConnDot connected={true} />
          <button onClick={() => { clearAuth(); onLogout(); }} title="Log out">
            <LogOut className="h-5 w-5 text-slate-400 hover:text-slate-200" />
          </button>
        </div>
      </header>

      {/* Availability */}
      <Card className="mb-4 flex items-center justify-between p-4">
        <div>
          <p className="text-sm font-semibold text-white">Availability</p>
          <p className="text-xs text-slate-500">
            {online ? "You are ONLINE and dispatchable" : "You are OFFLINE"}
          </p>
        </div>
        <button
          onClick={toggleOnline}
          disabled={busy}
          className={`relative h-8 w-14 rounded-full transition ${online ? "bg-aegis-green" : "bg-navy-600"}`}
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white transition ${online ? "left-7" : "left-1"}`}
          />
        </button>
      </Card>

      {msg && (
        <p className="mb-4 rounded-lg bg-aegis-blue/10 px-3 py-2 text-sm text-blue-200">{msg}</p>
      )}

      {/* No assignment */}
      {!assignment && (
        <Card className="p-8 text-center">
          <Radio className="mx-auto h-10 w-10 text-slate-600" />
          <p className="mt-3 text-sm text-slate-400">
            {online ? "Waiting for emergency assignments…" : "Go online to receive assignments."}
          </p>
        </Card>
      )}

      {/* Pending assignment */}
      {assignment?.status === "PENDING" && (
        <Card title="New Emergency Assignment" className="space-y-3 p-4">
          <Row label="Emergency ID" value={<span className="font-mono text-aegis-blue">{assignment.emergency.public_code}</span>} />
          <Row label="Type" value={<Badge tone="red">{assignment.emergency.category}</Badge>} />
          <Row label="Location" value={<span className="font-mono text-xs">{assignment.emergency.lat.toFixed(4)}, {assignment.emergency.lng.toFixed(4)}</span>} />
          {assignment.emergency.description && (
            <p className="rounded-lg bg-navy-700/50 px-3 py-2 text-sm text-slate-300">{assignment.emergency.description}</p>
          )}
          <div className="flex gap-2 pt-1">
            <Button variant="success" className="flex-1" onClick={() => decide(true)} disabled={busy}>
              <span className="flex items-center justify-center gap-1"><CheckCircle2 className="h-4 w-4" /> Accept</span>
            </Button>
            <Button variant="ghost" className="flex-1" onClick={() => decide(false)} disabled={busy}>
              <span className="flex items-center justify-center gap-1"><XCircle className="h-4 w-4" /> Reject</span>
            </Button>
          </div>
        </Card>
      )}

      {/* Active assignment */}
      {assignment && assignment.status !== "PENDING" && (
        <div className="space-y-4">
          <Card title="Active Assignment" className="space-y-3 p-4">
            <Row label="Emergency" value={<span className="font-mono text-aegis-blue">{assignment.emergency.public_code}</span>} />
            <Row label="Status" value={<Badge tone="blue">{assignment.status}</Badge>} />
            <Row label="Patient" value={<span className="font-mono text-xs">{assignment.emergency.lat.toFixed(4)}, {assignment.emergency.lng.toFixed(4)}</span>} />
            {assignment.hospital && <Row label="Hospital" value={assignment.hospital.name} />}
          </Card>

          {/* GPS tracking controls */}
          <Card title="GPS Tracking" icon={<Satellite className="h-4 w-4 text-aegis-cyan" />} className="space-y-3 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Mode</span>
              {gpsMode === "off" && <Badge tone="slate">Off</Badge>}
              {gpsMode === "real" && <Badge tone="green">Live GPS</Badge>}
              {gpsMode === "sim" && <Badge tone="amber">Simulated</Badge>}
            </div>
            {geo.fix && gpsMode === "real" && (
              <p className="font-mono text-xs text-slate-400">
                {geo.fix.lat.toFixed(5)}, {geo.fix.lng.toFixed(5)} · ±{Math.round(geo.fix.accuracy)}m
              </p>
            )}
            {geo.error && gpsMode === "real" && (
              <p className="text-xs text-amber-300">{geo.error}</p>
            )}
            <p className="rounded-lg bg-navy-700/40 px-3 py-2 text-[11px] text-slate-500">
              Note: background GPS is not guaranteed — the browser may pause updates when
              the app is backgrounded. Keep this screen in the foreground.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {gpsMode !== "real" ? (
                <Button variant="ghost" onClick={startRealGps}>
                  <span className="flex items-center justify-center gap-1"><Navigation className="h-4 w-4" /> Start live GPS</span>
                </Button>
              ) : (
                <Button variant="ghost" onClick={stopRealGps}>
                  <span className="flex items-center justify-center gap-1"><Square className="h-4 w-4" /> Stop live</span>
                </Button>
              )}
              {gpsMode !== "sim" ? (
                <Button variant="warn" onClick={startSim}>
                  <span className="flex items-center justify-center gap-1"><Play className="h-4 w-4" /> Simulate drive</span>
                </Button>
              ) : (
                <Button variant="ghost" onClick={stopSim}>
                  <span className="flex items-center justify-center gap-1"><Square className="h-4 w-4" /> Stop sim</span>
                </Button>
              )}
            </div>
          </Card>

          {/* Journey controls */}
          <Card title="Journey Controls" className="grid grid-cols-2 gap-2 p-4">
            <Button variant="ghost" onClick={() => action("confirm_pickup")} disabled={busy}>Confirm pickup</Button>
            <Button variant="ghost" onClick={() => action("start_hospital_route")} disabled={busy}>Start hospital leg</Button>
            <Button variant="success" onClick={() => action("complete")} disabled={busy}>Complete</Button>
            <Button variant="danger" onClick={() => action("cancel")} disabled={busy}>Report cancel</Button>
          </Card>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
            <SimTag /> Use “Simulate drive” to demo without moving the phone.
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm text-slate-100">{value}</span>
    </div>
  );
}

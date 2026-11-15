import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, LogOut, Loader2, Siren, Ambulance, TrafficCone,
  Activity, Cpu, Pause, Play, Power, Radio, Hospital, Gauge,
} from "lucide-react";
import { api, ApiError, saveAuth, getToken, clearAuth } from "../../lib/api";
import { Button, Card, Badge, Stat, ConnDot, SimTag } from "../../components/ui";
import { useDashboardState } from "./useDashboardState";
import MapView from "../../components/MapView";
import { SIGNAL_STATE_COLORS, LIGHT_COLORS } from "../../lib/constants";
import type { SignalRow } from "../../lib/types";

export default function Dashboard() {
  const [authed, setAuthed] = useState(!!getToken());
  if (!authed) return <AdminLogin onLogin={() => setAuthed(true)} />;
  return <DashboardMain onLogout={() => setAuthed(false)} />;
}

function AdminLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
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
    <div className="grid min-h-full place-items-center bg-navy-900 px-4">
      <Card title="AEGIS Command — Admin Login" className="w-full max-w-sm space-y-3 p-5">
        <input
          className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
          placeholder="Username"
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
        <Button className="w-full" onClick={go} disabled={busy}>
          {busy ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : "Sign in"}
        </Button>
        <p className="text-center text-[11px] text-slate-600">Demo: admin / admin123</p>
        <Link to="/" className="block text-center text-xs text-slate-500 hover:text-slate-300">Home</Link>
      </Card>
    </div>
  );
}

function DashboardMain({ onLogout }: { onLogout: () => void }) {
  const { snap, corridors, connected, reloadSnapshot } = useDashboardState();
  const [busy, setBusy] = useState(false);

  if (!snap) {
    return (
      <div className="grid min-h-full place-items-center bg-navy-900 text-slate-400">
        <div className="flex items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin" /> Connecting to AEGIS command server…
        </div>
      </div>
    );
  }

  const stats = snap.stats;
  const activeAmb = snap.ambulances.find((a) => a.lat != null && a.status !== "OFFLINE" && a.status !== "AVAILABLE");
  const follow = activeAmb?.lat != null ? ([activeAmb.lat, activeAmb.lng!] as [number, number]) : null;
  const center: [number, number] = snap.signals[0]
    ? [snap.signals[0].lat, snap.signals[0].lng]
    : [12.9611, 77.603];

  async function toggleAi() {
    setBusy(true);
    try { await api.toggleAi(!stats.ai_enabled); await reloadSnapshot(); } finally { setBusy(false); }
  }
  async function togglePause() {
    setBusy(true);
    try { await api.pauseSim(!stats.simulation_paused); await reloadSnapshot(); } finally { setBusy(false); }
  }
  async function override(code: string, body: any) {
    setBusy(true);
    try { await api.overrideSignal(code, body); await reloadSnapshot(); }
    catch (e) { alert(e instanceof ApiError ? e.message : "Override failed"); }
    finally { setBusy(false); }
  }
  async function cancelEmergency(code: string) {
    if (!confirm(`Cancel emergency ${code}? This stops its corridor and restores signals.`)) return;
    setBusy(true);
    try { await api.cancelEmergency(code); await reloadSnapshot(); } finally { setBusy(false); }
  }

  const activeEmergencies = snap.emergencies.filter(
    (e) => !["COMPLETED", "CANCELLED"].includes(e.status),
  );

  return (
    <div className="min-h-full bg-navy-900 pb-10">
      {/* Header */}
      <header className="sticky top-0 z-[500] flex items-center justify-between border-b border-navy-600/60 bg-navy-900/90 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-aegis-blue" />
          <span className="text-lg font-extrabold text-white">AEGIS <span className="text-aegis-blue">FLOW</span></span>
          <span className="ml-2 rounded bg-navy-700 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-400">Command Centre</span>
        </div>
        <div className="flex items-center gap-4">
          <ConnDot connected={connected} />
          <Badge tone={stats.ai_enabled ? "green" : "red"}>AI {stats.ai_enabled ? "ON" : "OFF"}</Badge>
          <button onClick={() => { clearAuth(); onLogout(); }} title="Log out">
            <LogOut className="h-5 w-5 text-slate-400 hover:text-slate-200" />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5 px-5 pt-5">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
          <Stat label="Total" value={stats.total_emergencies} icon={<Siren className="h-4 w-4 text-slate-500" />} />
          <Stat label="Active" value={stats.active_emergencies} tone="red" icon={<Activity className="h-4 w-4 text-aegis-red" />} />
          <Stat label="Available" value={stats.available_ambulances} tone="green" icon={<Ambulance className="h-4 w-4 text-aegis-green" />} />
          <Stat label="Assigned" value={stats.assigned_ambulances} tone="blue" icon={<Ambulance className="h-4 w-4 text-aegis-blue" />} />
          <Stat label="Corridors" value={stats.active_corridors} tone="blue" icon={<Radio className="h-4 w-4 text-aegis-blue" />} />
          <Stat label="Priorities" value={stats.active_priorities} tone="amber" icon={<TrafficCone className="h-4 w-4 text-aegis-amber" />} />
          <Stat label="Health" value={stats.system_health} tone="green" icon={<Gauge className="h-4 w-4 text-aegis-green" />} />
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Map */}
          <Card title="Live Operations Map" icon={<Activity className="h-4 w-4 text-aegis-blue" />} className="lg:col-span-2">
            <div className="h-[460px] overflow-hidden rounded-b-xl">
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

          {/* System controls */}
          <Card title="System Control" icon={<Cpu className="h-4 w-4 text-aegis-blue" />} className="p-4">
            <div className="space-y-3">
              <ControlRow
                label="AI Decision Engine"
                desc="Automatic priority generation"
                on={stats.ai_enabled}
                onToggle={toggleAi}
                disabled={busy}
                onIcon={<Power className="h-4 w-4" />}
              />
              <ControlRow
                label="Simulation"
                desc={stats.simulation_paused ? "Paused" : "Running"}
                on={!stats.simulation_paused}
                onToggle={togglePause}
                disabled={busy}
                onIcon={stats.simulation_paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              />
              <div className="rounded-lg bg-navy-700/40 p-3 text-[11px] leading-relaxed text-slate-400">
                <b className="text-slate-300">Safety note:</b> AI OFF disables automatic
                priority only — safety constraints, signal restoration and audit logging
                stay active. All signal control is a <SimTag /> simulation, not a certified
                traffic controller.
              </div>
            </div>
          </Card>
        </div>

        {/* Signal Simulator */}
        <Card title="Traffic Signal Simulator" icon={<TrafficCone className="h-4 w-4 text-aegis-amber" />} className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {snap.signals.map((s) => (
              <SignalCard key={s.id} s={s} onOverride={override} busy={busy} />
            ))}
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Emergencies */}
          <Card title="Emergency Monitoring" icon={<Siren className="h-4 w-4 text-aegis-red" />} className="p-0">
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-navy-800 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">ID</th><th className="px-2 py-2">Type</th>
                    <th className="px-2 py-2">Status</th><th className="px-2 py-2">Src</th>
                    <th className="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {snap.emergencies.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No emergencies yet</td></tr>
                  )}
                  {snap.emergencies.map((e) => (
                    <tr key={e.id} className="border-t border-navy-700/50">
                      <td className="px-4 py-2 font-mono text-xs text-aegis-blue">{e.public_code}</td>
                      <td className="px-2 py-2 text-xs">{e.category}</td>
                      <td className="px-2 py-2"><Badge tone={statusTone(e.status)}>{e.status}</Badge></td>
                      <td className="px-2 py-2 text-xs">{e.location_source === "gps" ? "GPS" : <SimTag />}</td>
                      <td className="px-2 py-2">
                        {!["COMPLETED", "CANCELLED"].includes(e.status) && (
                          <button onClick={() => cancelEmergency(e.public_code)} className="text-xs text-red-300 hover:text-red-200">Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Ambulances */}
          <Card title="Ambulance Monitoring" icon={<Ambulance className="h-4 w-4 text-aegis-green" />} className="p-0">
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-navy-800 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Unit</th><th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Speed</th><th className="px-2 py-2">GPS</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.ambulances.map((a) => (
                    <tr key={a.id} className="border-t border-navy-700/50">
                      <td className="px-4 py-2 font-mono text-xs text-slate-200">{a.code}</td>
                      <td className="px-2 py-2"><Badge tone={a.status === "EN_ROUTE" ? "blue" : a.status === "AVAILABLE" ? "green" : "slate"}>{a.status}</Badge></td>
                      <td className="px-2 py-2 text-xs">{a.speed_kmh != null ? `${a.speed_kmh.toFixed(0)} km/h` : "—"}</td>
                      <td className="px-2 py-2">{a.gps_fresh ? <Badge tone="green">fresh</Badge> : <Badge tone="amber">stale</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <p className="text-center text-xs text-slate-600">
          AEGIS FLOW prototype · Signal control is a software simulation only ·
          Simulated traffic density is not live traffic data.
        </p>
      </div>
    </div>
  );
}

function ControlRow({ label, desc, on, onToggle, disabled, onIcon }: any) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-navy-700/40 px-3 py-2.5">
      <div>
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="text-[11px] text-slate-500">{desc}</p>
      </div>
      <button
        onClick={onToggle}
        disabled={disabled}
        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${on ? "bg-aegis-green/20 text-aegis-green" : "bg-navy-600 text-slate-300"}`}
      >
        {onIcon} {on ? "ON" : "OFF"}
      </button>
    </div>
  );
}

function SignalCard({ s, onOverride, busy }: { s: SignalRow; onOverride: (c: string, b: any) => void; busy: boolean }) {
  const stateColor = SIGNAL_STATE_COLORS[s.state] || "#64748b";
  return (
    <div className="rounded-xl border border-navy-600/60 bg-navy-800/80 p-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-sm font-bold text-white">{s.code}</p>
          <p className="text-[11px] text-slate-500">{s.name}</p>
        </div>
        <TrafficLight light={s.light} active={s.state === "PRIORITY_ACTIVE"} />
      </div>
      <div className="mt-2 space-y-1 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">State</span>
          <span className="font-semibold" style={{ color: stateColor }}>{s.state}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Density (sim)</span>
          <span className="text-slate-300">{s.density}</span>
        </div>
        {s.manual_override && <Badge tone="amber" className="mt-1">MANUAL</Badge>}
      </div>
      <div className="mt-2 flex gap-1">
        <button
          onClick={() => onOverride(s.code, { manual_override: !s.manual_override })}
          disabled={busy}
          className="flex-1 rounded bg-navy-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-navy-600"
        >
          {s.manual_override ? "Release" : "Manual"}
        </button>
        <button
          onClick={() => onOverride(s.code, { state: "SAFE_MODE" })}
          disabled={busy}
          className="flex-1 rounded bg-aegis-red/20 px-2 py-1 text-[11px] text-red-300 hover:bg-aegis-red/30"
        >
          Safe
        </button>
      </div>
    </div>
  );
}

function TrafficLight({ light, active }: { light: string; active: boolean }) {
  const on = (c: string) => (light === c ? LIGHT_COLORS[c] : "#1b2436");
  return (
    <div className="relative flex flex-col items-center gap-1 rounded-md bg-navy-900 p-1.5">
      {active && <span className="pulse-ring absolute inset-0 rounded-md" style={{ background: "#22c55e33" }} />}
      {["RED", "YELLOW", "GREEN"].map((c) => (
        <span
          key={c}
          className="h-3 w-3 rounded-full"
          style={{ background: on(c), boxShadow: light === c ? `0 0 8px ${LIGHT_COLORS[c]}` : "none" }}
        />
      ))}
    </div>
  );
}

function statusTone(status: string): any {
  if (["COMPLETED"].includes(status)) return "green";
  if (["CANCELLED"].includes(status)) return "red";
  if (["ASSIGNED", "EN_ROUTE_TO_PATIENT", "EN_ROUTE_TO_HOSPITAL", "APPROACHING"].includes(status)) return "blue";
  return "amber";
}

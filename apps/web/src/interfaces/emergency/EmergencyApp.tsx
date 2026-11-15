import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Siren, MapPin, RefreshCw, LocateFixed, Car, HeartPulse, Flame,
  TriangleAlert, CheckCircle2, ArrowLeft, Loader2,
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useGeolocation } from "../../lib/useGeolocation";
import { EMERGENCY_CATEGORIES, EMERGENCY_STATUS_LABELS } from "../../lib/constants";
import { Button, Card, Badge, SimTag } from "../../components/ui";
import LocationPicker from "../../components/LocationPicker";

const CATEGORY_ICON: Record<string, any> = {
  ROAD_ACCIDENT: Car, MEDICAL: HeartPulse, FIRE: Flame, OTHER: TriangleAlert,
};

// Fallback map centre (demo city) used only before a real fix is obtained.
const DEMO_CENTER = { lat: 12.9533, lng: 77.621 };

type Step = "welcome" | "form" | "tracking";

export default function EmergencyApp() {
  const [step, setStep] = useState<Step>("welcome");
  const geo = useGeolocation();
  const [category, setCategory] = useState("ROAD_ACCIDENT");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [desc, setDesc] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicCode, setPublicCode] = useState<string | null>(null);
  const [statusInfo, setStatusInfo] = useState<any>(null);

  const loc = geo.fix ?? (manualMode ? { ...DEMO_CENTER, accuracy: 0, source: "manual" as const, at: 0 } : null);

  // Poll status after submission.
  const pollRef = useRef<any>(null);
  useEffect(() => {
    if (step !== "tracking" || !publicCode) return;
    const poll = async () => {
      try {
        setStatusInfo(await api.emergencyStatus(publicCode));
      } catch {
        /* keep last known */
      }
    };
    poll();
    pollRef.current = setInterval(poll, 4000);
    return () => clearInterval(pollRef.current);
  }, [step, publicCode]);

  async function submit() {
    setError(null);
    if (!name.trim()) return setError("Please enter your name.");
    if (!loc) return setError("Please capture or set your location first.");
    setSubmitting(true);
    try {
      const res = await api.createEmergency({
        reporter_name: name,
        reporter_phone: phone,
        category,
        description: desc,
        lat: loc.lat,
        lng: loc.lng,
        gps_accuracy_m: loc.source === "gps" ? geo.fix?.accuracy ?? null : null,
        location_source: loc.source,
      });
      setPublicCode(res.public_code);
      setStep("tracking");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Submission failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto min-h-full max-w-md bg-navy-900 px-4 py-6">
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Siren className="h-6 w-6 text-aegis-red" />
          <span className="text-lg font-extrabold text-white">AEGIS FLOW</span>
        </div>
        <Link to="/" className="text-xs text-slate-500 hover:text-slate-300">Home</Link>
      </header>

      {step === "welcome" && (
        <div className="space-y-6">
          <Card className="p-6 text-center">
            <Siren className="mx-auto h-14 w-14 text-aegis-red" />
            <h1 className="mt-4 text-2xl font-bold text-white">Emergency Assistance</h1>
            <p className="mt-2 text-sm text-slate-400">
              Report an accident or medical emergency. Your location helps us dispatch
              the nearest ambulance and prepare a traffic corridor.
            </p>
            <Button
              variant="danger"
              className="mt-6 w-full py-4 text-base"
              onClick={() => setStep("form")}
            >
              Report an Emergency
            </Button>
            <p className="mt-3 text-xs text-slate-600">No account required · Guest reporting</p>
          </Card>
        </div>
      )}

      {step === "form" && (
        <div className="space-y-4">
          <button
            onClick={() => setStep("welcome")}
            className="flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <Card title="Emergency Type" className="p-4">
            <div className="grid grid-cols-2 gap-2">
              {EMERGENCY_CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICON[c.value];
                const active = category === c.value;
                return (
                  <button
                    key={c.value}
                    onClick={() => setCategory(c.value)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-sm transition ${
                      active
                        ? "border-aegis-red bg-aegis-red/15 text-white"
                        : "border-navy-600 bg-navy-700/40 text-slate-300"
                    }`}
                  >
                    <Icon className={`h-6 w-6 ${active ? "text-aegis-red" : "text-slate-400"}`} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="Your Details" className="space-y-3 p-4">
            <input
              className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
              placeholder="Your name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
              placeholder="Contact number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <textarea
              className="w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-aegis-blue"
              placeholder="What happened? (optional)"
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </Card>

          <Card title="Location" icon={<MapPin className="h-4 w-4 text-aegis-red" />} className="p-4">
            <div className="mb-3 flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={geo.capture} disabled={geo.loading}>
                {geo.loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : (
                  <span className="flex items-center justify-center gap-1">
                    <LocateFixed className="h-4 w-4" /> Use my GPS
                  </span>
                )}
              </Button>
              <Button
                variant="ghost"
                className="flex-1"
                onClick={() => {
                  setManualMode(true);
                  if (!geo.fix) geo.setManual(DEMO_CENTER.lat, DEMO_CENTER.lng);
                }}
              >
                Set manually
              </Button>
            </div>

            {geo.error && (
              <p className="mb-2 rounded-lg bg-aegis-amber/10 px-3 py-2 text-xs text-amber-300">
                {geo.error}
              </p>
            )}

            {loc && (
              <>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-300">
                    {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                  </span>
                  <span className="flex items-center gap-2">
                    {loc.source === "gps" ? (
                      <Badge tone="green">
                        GPS ±{Math.round(geo.fix?.accuracy ?? 0)}m
                      </Badge>
                    ) : (
                      <Badge tone="amber">Manual</Badge>
                    )}
                    <button onClick={geo.capture} title="Refresh">
                      <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </span>
                </div>
                <LocationPicker
                  lat={loc.lat}
                  lng={loc.lng}
                  onPick={(la, ln) => {
                    setManualMode(true);
                    geo.setManual(la, ln);
                  }}
                />
                <p className="mt-2 text-[11px] text-slate-500">
                  Tap the map to adjust the exact location.
                </p>
              </>
            )}
            {!loc && (
              <p className="text-xs text-slate-500">
                We need your location to dispatch help. Tap “Use my GPS”.
              </p>
            )}
          </Card>

          {error && (
            <p className="rounded-lg bg-aegis-red/10 px-3 py-2 text-sm text-red-300">{error}</p>
          )}

          <Button variant="danger" className="w-full py-4 text-base" onClick={submit} disabled={submitting}>
            {submitting ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : "Send SOS"}
          </Button>
        </div>
      )}

      {step === "tracking" && (
        <div className="space-y-4">
          <Card className="p-6 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-aegis-green" />
            <h2 className="mt-3 text-xl font-bold text-white">Emergency Reported</h2>
            <p className="mt-1 text-sm text-slate-400">Your request has been received.</p>
            <div className="mt-4 rounded-lg bg-navy-700/60 px-4 py-3">
              <p className="text-xs text-slate-500">Emergency ID</p>
              <p className="font-mono text-lg font-bold text-aegis-blue">{publicCode}</p>
            </div>
          </Card>

          <Card title="Live Status" className="p-4">
            <StatusTimeline status={statusInfo?.status} />
            {statusInfo?.ambulance_code && (
              <div className="mt-3 flex items-center justify-between rounded-lg bg-navy-700/50 px-3 py-2 text-sm">
                <span className="text-slate-400">Ambulance</span>
                <Badge tone="green">{statusInfo.ambulance_code}</Badge>
              </div>
            )}
            <p className="mt-3 text-[11px] text-slate-500">
              Status updates automatically. Keep this screen open.
            </p>
          </Card>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
            <SimTag /> GPS & traffic data shown in this demo may be simulated.
          </div>
        </div>
      )}
    </div>
  );
}

function StatusTimeline({ status }: { status?: string }) {
  const order = [
    "RECEIVED", "WAITING", "ASSIGNED", "EN_ROUTE_TO_PATIENT", "AT_PATIENT",
    "EN_ROUTE_TO_HOSPITAL", "COMPLETED",
  ];
  if (status === "CANCELLED") {
    return <Badge tone="red">Emergency cancelled</Badge>;
  }
  const idx = status ? order.indexOf(status) : 0;
  return (
    <ol className="space-y-2">
      {order.map((s, i) => {
        const done = i <= idx;
        const current = i === idx;
        return (
          <li key={s} className="flex items-center gap-3">
            <span
              className={`h-3 w-3 rounded-full ${
                current ? "bg-aegis-blue ring-4 ring-aegis-blue/20" : done ? "bg-aegis-green" : "bg-navy-600"
              }`}
            />
            <span className={`text-sm ${done ? "text-slate-200" : "text-slate-500"}`}>
              {EMERGENCY_STATUS_LABELS[s] ?? s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

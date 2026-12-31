import { useEffect, useRef, useState } from "react";
import {
  Siren, MapPin, RefreshCw, LocateFixed, Car, HeartPulse, Flame,
  TriangleAlert, CheckCircle2, ArrowLeft,
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useGeolocation } from "../../lib/useGeolocation";
import { EMERGENCY_CATEGORIES, EMERGENCY_STATUS_LABELS } from "../../lib/constants";
import {
  Button, Card, Badge, SimTag, Field, Input, Textarea, Alert, Spinner,
  ChoiceTile, IconButton, cx,
} from "../../components/ui";
import { AppShell, PrototypeFooter, Wordmark } from "../../components/AppShell";
import LocationPicker from "../../components/LocationPicker";

const CATEGORY_ICON: Record<string, typeof Car> = {
  ROAD_ACCIDENT: Car,
  MEDICAL: HeartPulse,
  FIRE: Flame,
  OTHER: TriangleAlert,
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
  const [nameError, setNameError] = useState<string | null>(null);
  const [publicCode, setPublicCode] = useState<string | null>(null);
  const [statusInfo, setStatusInfo] = useState<any>(null);

  const loc =
    geo.fix ??
    (manualMode ? { ...DEMO_CENTER, accuracy: 0, source: "manual" as const, at: 0 } : null);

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
    setNameError(null);
    if (!name.trim()) {
      setNameError("Please enter your name.");
      return;
    }
    if (!loc) {
      setError("Please capture or set your location first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createEmergency({
        reporter_name: name,
        reporter_phone: phone,
        category,
        description: desc,
        lat: loc.lat,
        lng: loc.lng,
        gps_accuracy_m: loc.source === "gps" ? (geo.fix?.accuracy ?? null) : null,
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
    <AppShell
      width="phone"
      title={<Wordmark size="sm" tag="Emergency" />}
      right={
        step === "form" ? (
          <IconButton label="Back to start" onClick={() => setStep("welcome")}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        ) : undefined
      }
      footer={<PrototypeFooter />}
    >
      {step === "welcome" && (
        <section className="space-y-4">
          <div className="border-3 border-ink bg-signal-red text-white shadow-brut-lg">
            <div className="brut-hazard h-3" aria-hidden="true" />
            <div className="px-5 py-8 text-center">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center border-3 border-ink bg-paper-raised shadow-brut-sm">
                <Siren className="h-8 w-8 text-signal-red" aria-hidden="true" />
              </div>
              <h1 className="font-display text-display-sm leading-none">
                Emergency
                <br />
                assistance
              </h1>
              <p className="mx-auto mt-4 max-w-xs text-sm font-semibold leading-relaxed">
                Report an accident or medical emergency. Your location lets us dispatch the
                nearest ambulance and prepare a traffic corridor ahead of it.
              </p>
            </div>
            <div className="border-t-3 border-ink bg-paper-raised p-3">
              <Button variant="danger" block size="lg" onClick={() => setStep("form")}>
                Report an emergency
              </Button>
              <p className="brut-label mt-2 text-center text-ink-mute">
                No account required — guest reporting
              </p>
            </div>
          </div>
        </section>
      )}

      {step === "form" && (
        <section className="space-y-4">
          <Card title="Emergency type" icon={<Siren className="h-3.5 w-3.5" aria-hidden="true" />}>
            <div
              className="grid grid-cols-2 gap-2 p-3"
              role="group"
              aria-label="Emergency type"
            >
              {EMERGENCY_CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICON[c.value];
                return (
                  <ChoiceTile
                    key={c.value}
                    active={category === c.value}
                    onClick={() => setCategory(c.value)}
                    icon={<Icon className="h-6 w-6" aria-hidden="true" />}
                  >
                    {c.label}
                  </ChoiceTile>
                );
              })}
            </div>
          </Card>

          <Card title="Your details">
            <div className="space-y-3 p-3">
              <Field label="Your name" htmlFor="rep-name" required error={nameError}>
                <Input
                  id="rep-name"
                  autoComplete="name"
                  value={name}
                  invalid={!!nameError}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                />
              </Field>
              <Field label="Contact number" htmlFor="rep-phone" hint="Optional, but helps responders reach you.">
                <Input
                  id="rep-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>
              <Field label="What happened?" htmlFor="rep-desc" hint="Optional.">
                <Textarea
                  id="rep-desc"
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title="Location" icon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}>
            <div className="space-y-3 p-3">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" onClick={geo.capture} disabled={geo.loading}>
                  {geo.loading ? (
                    <Spinner label="Locating" />
                  ) : (
                    <>
                      <LocateFixed className="h-4 w-4" aria-hidden="true" />
                      Use my GPS
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setManualMode(true);
                    if (!geo.fix) geo.setManual(DEMO_CENTER.lat, DEMO_CENTER.lng);
                  }}
                >
                  Set manually
                </Button>
              </div>

              {geo.error && <Alert kind="warn">{geo.error}</Alert>}

              {loc ? (
                <>
                  <div className="flex items-center justify-between gap-2 border-3 border-ink bg-paper-sunk px-2.5 py-1.5">
                    <span className="font-mono text-xs font-bold text-ink">
                      {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {loc.source === "gps" ? (
                        <Badge tone="green">GPS +/-{Math.round(geo.fix?.accuracy ?? 0)}m</Badge>
                      ) : (
                        <Badge tone="amber">Manual</Badge>
                      )}
                      <IconButton
                        label="Refresh location"
                        onClick={geo.capture}
                        className="h-6 w-6 border-2"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      </IconButton>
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
                  <p className="brut-label text-ink-mute">Tap the map to adjust the exact spot</p>
                </>
              ) : (
                <p className="text-sm font-semibold text-ink-soft">
                  We need your location to dispatch help. Tap "Use my GPS".
                </p>
              )}
            </div>
          </Card>

          {error && <Alert kind="error">{error}</Alert>}

          <Button variant="danger" block size="lg" onClick={submit} disabled={submitting}>
            {submitting ? <Spinner label="Sending" /> : "Send SOS"}
          </Button>
        </section>
      )}

      {step === "tracking" && (
        <section className="space-y-4">
          <div className="border-3 border-ink bg-signal-green shadow-brut-lg">
            <div className="px-5 py-6 text-center text-ink">
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center border-3 border-ink bg-paper-raised shadow-brut-sm">
                <CheckCircle2 className="h-7 w-7 text-signal-green" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-black">Emergency reported</h2>
              <p className="mt-1 text-sm font-semibold">Your request has been received.</p>
            </div>
            <div className="border-t-3 border-ink bg-paper-raised px-4 py-3 text-center">
              <p className="brut-label text-ink-mute">Emergency ID</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-brand">
                {publicCode}
              </p>
            </div>
          </div>

          <Card title="Live status">
            <div className="p-3">
              <StatusTimeline status={statusInfo?.status} />
              {statusInfo?.ambulance_code && (
                <div className="mt-3 flex items-center justify-between gap-2 border-3 border-ink bg-paper-sunk px-3 py-2">
                  <span className="brut-label text-ink-mute">Ambulance</span>
                  <Badge tone="green">{statusInfo.ambulance_code}</Badge>
                </div>
              )}
              <p className="brut-label mt-3 text-ink-mute">
                Status updates automatically — keep this screen open
              </p>
            </div>
          </Card>

          <div className="flex items-center justify-center gap-2 text-[11px] text-ink-mute">
            <SimTag /> GPS and traffic data in this demo may be simulated.
          </div>
        </section>
      )}
    </AppShell>
  );
}

const TIMELINE_ORDER = [
  "RECEIVED",
  "WAITING",
  "ASSIGNED",
  "EN_ROUTE_TO_PATIENT",
  "AT_PATIENT",
  "EN_ROUTE_TO_HOSPITAL",
  "COMPLETED",
];

function StatusTimeline({ status }: { status?: string }) {
  if (status === "CANCELLED") {
    return <Alert kind="error">This emergency was cancelled.</Alert>;
  }
  const idx = status ? TIMELINE_ORDER.indexOf(status) : 0;

  return (
    <ol className="space-y-0">
      {TIMELINE_ORDER.map((s, i) => {
        const done = i <= idx;
        const current = i === idx;
        const last = i === TIMELINE_ORDER.length - 1;
        return (
          <li key={s} className="flex gap-3">
            {/* Rail: a filled square per step, joined by a hard connector. */}
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cx(
                  "h-4 w-4 shrink-0 border-3 border-ink",
                  current ? "bg-brand" : done ? "bg-signal-green" : "bg-paper-sunk",
                )}
              />
              {!last && (
                <span
                  aria-hidden="true"
                  className={cx("w-1 flex-1", done ? "bg-ink" : "bg-ink/20")}
                  style={{ minHeight: 18 }}
                />
              )}
            </div>
            <p
              className={cx(
                "pb-3 text-sm leading-tight",
                current
                  ? "font-extrabold text-ink"
                  : done
                    ? "font-semibold text-ink-soft"
                    : "text-ink-mute",
              )}
            >
              {EMERGENCY_STATUS_LABELS[s] ?? s}
              {current && (
                <span className="brut-label ml-2 border-2 border-ink bg-brand px-1 py-0.5 text-white">
                  Now
                </span>
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

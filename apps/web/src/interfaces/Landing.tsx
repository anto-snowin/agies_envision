import { Link } from "react-router-dom";
import { Siren, Ambulance, MonitorCog, ArrowRight } from "lucide-react";
import { AppShell, PrototypeFooter, Wordmark } from "../components/AppShell";
import { cx, type Tone } from "../components/ui";

type Entry = {
  to: string;
  title: string;
  device: string;
  role: string;
  desc: string;
  icon: typeof Siren;
  tone: Tone;
};

const ENTRIES: Entry[] = [
  {
    to: "/emergency",
    title: "Emergency App",
    device: "Phone 1",
    role: "Public reporting",
    desc: "Report an accident or medical emergency with GPS location and track the response live.",
    icon: Siren,
    tone: "red",
  },
  {
    to: "/driver",
    title: "Driver App",
    device: "Phone 2",
    role: "Ambulance driver",
    desc: "Accept assignments, stream GPS, and run the moving emergency corridor.",
    icon: Ambulance,
    tone: "green",
  },
  {
    to: "/dashboard",
    title: "Command Dashboard",
    device: "Laptop",
    role: "Operations centre",
    desc: "Live map, corridor control, traffic signal simulator and system monitoring.",
    icon: MonitorCog,
    tone: "blue",
  },
];

const TILE_FILL: Record<Tone, string> = {
  red: "bg-signal-red text-white",
  green: "bg-signal-green text-ink",
  blue: "bg-brand text-white",
  amber: "bg-signal-amber text-ink",
  violet: "bg-signal-violet text-white",
  cyan: "bg-signal-cyan text-ink",
  slate: "bg-paper-sunk text-ink",
};

export default function Landing() {
  return (
    <AppShell
      width="narrow"
      title={<Wordmark size="sm" />}
      right={
        <a
          href="https://github.com/anto-snowin/agies_envision"
          target="_blank"
          rel="noreferrer"
          className="brut-label border-2 border-ink bg-paper-sunk px-2 py-1 text-ink hover:bg-signal-amber"
        >
          Source
        </a>
      }
      footer={<PrototypeFooter />}
    >
      {/* Hero */}
      <section className="mb-8 sm:mb-12">
        <div className="border-3 border-ink bg-paper-raised shadow-brut-lg">
          <div className="brut-hazard h-3" aria-hidden="true" />
          <div className="px-5 py-8 sm:px-8 sm:py-12">
            <p className="brut-label mb-3 inline-block border-2 border-ink bg-brand px-2 py-1 text-white">
              AI emergency traffic corridor
            </p>
            <h1 className="font-display text-display-sm sm:text-display lg:text-display-lg">
              Clear the road
              <br />
              <span className="bg-signal-amber px-1.5 decoration-clone box-decoration-clone">
                before
              </span>{" "}
              it arrives.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
              AEGIS builds a moving corridor that follows an ambulance along its route —
              preparing and prioritising upcoming intersections ahead of the vehicle, then
              safely restoring them once it passes.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {[
                ["3", "Interfaces"],
                ["Live", "GPS + WebSocket"],
                ["Safe", "Signal state machine"],
              ].map(([v, l]) => (
                <div key={l} className="border-3 border-ink bg-paper-sunk px-3 py-2 shadow-brut-xs">
                  <p className="font-display text-lg font-black leading-none">{v}</p>
                  <p className="brut-label mt-1 text-ink-mute">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interface picker */}
      <section aria-labelledby="pick-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="pick-heading" className="font-display text-display-sm">
              Choose an interface
            </h2>
            <div className="mt-2 h-1 w-16 bg-ink" aria-hidden="true" />
          </div>
          <p className="hidden max-w-xs text-right text-xs text-ink-mute sm:block">
            For a full demo, open each on its own device on the same network.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          {ENTRIES.map((e) => (
            <li key={e.to}>
              <Link
                to={e.to}
                className={cx(
                  "brut-press group flex h-full flex-col border-3 border-ink bg-paper-raised",
                  "shadow-brut hover:-translate-y-0.5 hover:shadow-brut-lg",
                )}
              >
                <div
                  className={cx(
                    "flex items-center justify-between border-b-3 border-ink px-3 py-2",
                    TILE_FILL[e.tone],
                  )}
                >
                  <span className="brut-label">{e.device}</span>
                  <e.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="font-display text-xl font-extrabold leading-tight">{e.title}</h3>
                  <p className="brut-label mt-1 text-ink-mute">{e.role}</p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-soft">{e.desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide">
                    Open
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-100 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}

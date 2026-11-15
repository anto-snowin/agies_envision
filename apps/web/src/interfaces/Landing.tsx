import { Link } from "react-router-dom";
import { ShieldCheck, Siren, Ambulance, MonitorCog, ArrowRight } from "lucide-react";

const cards = [
  {
    to: "/emergency",
    title: "Emergency App",
    subtitle: "Phone 1 · Public reporting",
    desc: "Report an accident or medical emergency with GPS location.",
    icon: Siren,
    tone: "text-aegis-red",
  },
  {
    to: "/driver",
    title: "Driver App",
    subtitle: "Phone 2 · Ambulance driver",
    desc: "Accept assignments, share GPS, and run the emergency corridor.",
    icon: Ambulance,
    tone: "text-aegis-green",
  },
  {
    to: "/dashboard",
    title: "Command Dashboard",
    subtitle: "Laptop · Operations centre",
    desc: "Live map, corridor control, signals and system monitoring.",
    icon: MonitorCog,
    tone: "text-aegis-blue",
  },
];

export default function Landing() {
  return (
    <div className="min-h-full bg-gradient-to-b from-navy-900 to-navy-800 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 flex flex-col items-center text-center">
          <div className="mb-3 flex items-center gap-3">
            <ShieldCheck className="h-10 w-10 text-aegis-blue" />
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              AEGIS <span className="text-aegis-blue">FLOW</span>
            </h1>
          </div>
          <p className="max-w-xl text-sm text-slate-400">
            AI-Powered Emergency Vehicle Priority & Traffic Corridor Management.
            Choose an interface to begin. On a real demo, open each on its own device.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {cards.map((c) => (
            <Link
              key={c.to}
              to={c.to}
              className="group rounded-2xl border border-navy-600/60 bg-navy-800/70 p-5 transition-all hover:border-aegis-blue/50 hover:bg-navy-700/70"
            >
              <c.icon className={`h-8 w-8 ${c.tone}`} />
              <h2 className="mt-4 text-lg font-bold text-white">{c.title}</h2>
              <p className="text-xs font-medium text-slate-500">{c.subtitle}</p>
              <p className="mt-2 text-sm text-slate-400">{c.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-aegis-blue">
                Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-slate-600">
          Prototype · All traffic-signal control is a software simulation. Not a
          certified traffic controller.
        </p>
      </div>
    </div>
  );
}

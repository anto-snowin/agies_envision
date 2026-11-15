import React from "react";

export function Card({
  children,
  className = "",
  title,
  icon,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border border-navy-600/60 bg-navy-800/70 backdrop-blur ${className}`}
    >
      {title && (
        <div className="flex items-center gap-2 border-b border-navy-600/50 px-4 py-2.5 text-sm font-semibold text-slate-200">
          {icon}
          {title}
        </div>
      )}
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "danger" | "ghost" | "success" | "warn";
}) {
  const variants: Record<string, string> = {
    primary: "bg-aegis-blue hover:bg-blue-600 text-white",
    danger: "bg-aegis-red hover:bg-red-600 text-white",
    success: "bg-aegis-green hover:bg-green-600 text-white",
    warn: "bg-aegis-amber hover:bg-amber-600 text-navy-900",
    ghost: "bg-navy-700 hover:bg-navy-600 text-slate-200 border border-navy-600",
  };
  return (
    <button
      className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const STATUS_TONE: Record<string, string> = {
  green: "bg-aegis-green/15 text-aegis-green border-aegis-green/30",
  blue: "bg-aegis-blue/15 text-blue-300 border-aegis-blue/30",
  red: "bg-aegis-red/15 text-red-300 border-aegis-red/30",
  amber: "bg-aegis-amber/15 text-amber-300 border-aegis-amber/30",
  slate: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: React.ReactNode;
  tone?: keyof typeof STATUS_TONE;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  tone = "slate",
  icon,
}: {
  label: string;
  value: React.ReactNode;
  tone?: keyof typeof STATUS_TONE;
  icon?: React.ReactNode;
}) {
  const color: Record<string, string> = {
    green: "text-aegis-green",
    blue: "text-blue-300",
    red: "text-aegis-red",
    amber: "text-aegis-amber",
    slate: "text-slate-100",
  };
  return (
    <div className="rounded-xl border border-navy-600/60 bg-navy-800/70 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-slate-400">{label}</span>
        {icon}
      </div>
      <div className={`mt-1 text-2xl font-bold ${color[tone]}`}>{value}</div>
    </div>
  );
}

export function ConnDot({ connected }: { connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
      <span
        className={`h-2 w-2 rounded-full ${
          connected ? "bg-aegis-green" : "bg-aegis-red blink"
        }`}
      />
      {connected ? "Live" : "Reconnecting…"}
    </span>
  );
}

export function SimTag() {
  return (
    <Badge tone="amber" className="uppercase">
      Simulated
    </Badge>
  );
}

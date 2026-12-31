/**
 * AEGIS UI primitives — neo-brutalist design system.
 *
 * Every component here composes the tokens declared in tailwind.config.js:
 * a single 3px ink border, hard offset shadows, near-square corners, heavy
 * display type and uppercase mono micro-labels. Pages should not hand-roll
 * borders, shadows or accent colours; if something is missing, add it here so
 * the whole application moves together.
 *
 * Surface convention
 * ------------------
 * Most primitives accept `surface`: "paper" (default, dark ink on warm white)
 * or "night" (light ink on dark chrome, used by the command dashboard). The
 * two differ only in which colour is the border/shadow and which is the fill,
 * so contrast ratios stay above 4.5:1 either way.
 */
import React from "react";

/* ------------------------------------------------------------------ utils */

export type Surface = "paper" | "night";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Border + hard shadow for a given surface, at a given shadow weight. */
function edge(surface: Surface, shadow: "sm" | "md" | "lg" | "none" = "md"): string {
  const onNight = surface === "night";
  const border = onNight ? "border-3 border-paper" : "border-3 border-ink";
  if (shadow === "none") return border;
  const map = {
    sm: onNight ? "shadow-brut-sm-light" : "shadow-brut-sm",
    md: onNight ? "shadow-brut-light" : "shadow-brut",
    lg: onNight ? "shadow-brut-light" : "shadow-brut-lg",
  } as const;
  return `${border} ${map[shadow]}`;
}

/* ------------------------------------------------------------------- Card */

export function Card({
  children,
  className = "",
  title,
  icon,
  actions,
  surface = "paper",
  shadow = "md",
  bodyClassName = "",
}: {
  children?: React.ReactNode;
  className?: string;
  /** Optional header strip. Rendered as a solid ink/paper bar. */
  title?: React.ReactNode;
  icon?: React.ReactNode;
  /** Controls rendered at the right edge of the header strip. */
  actions?: React.ReactNode;
  surface?: Surface;
  shadow?: "sm" | "md" | "lg" | "none";
  bodyClassName?: string;
}) {
  const onNight = surface === "night";
  return (
    <div
      className={cx(
        // min-w-0 lets a card shrink inside a grid so wide tables scroll in it.
        "min-w-0",
        edge(surface, shadow),
        onNight ? "bg-night-raised text-paper" : "bg-paper-raised text-ink",
        className,
      )}
    >
      {title && (
        <div
          className={cx(
            "flex items-center gap-2 px-3 py-2",
            onNight
              ? "border-b-3 border-paper bg-paper text-ink"
              : "border-b-3 border-ink bg-ink text-paper",
          )}
        >
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="brut-label flex-1 truncate text-[11px]">{title}</span>
          {actions && <span className="flex shrink-0 items-center gap-1">{actions}</span>}
        </div>
      )}
      {children !== undefined && <div className={bodyClassName}>{children}</div>}
    </div>
  );
}

/* ----------------------------------------------------------------- Button */

export type ButtonVariant =
  | "primary"
  | "danger"
  | "success"
  | "warn"
  | "ghost"
  | "night";

const BUTTON_FILL: Record<ButtonVariant, string> = {
  // Each pairing is checked for >= 4.5:1 text contrast on its own fill.
  primary: "border-ink bg-brand text-white shadow-brut-sm hover:bg-[#1c39d6]",
  danger: "border-ink bg-signal-red text-white shadow-brut-sm hover:bg-[#e03a1c]",
  success: "border-ink bg-signal-green text-ink shadow-brut-sm hover:bg-[#13a869]",
  warn: "border-ink bg-signal-amber text-ink shadow-brut-sm hover:bg-[#e6a000]",
  ghost: "border-ink bg-paper-raised text-ink shadow-brut-sm hover:bg-paper-sunk",
  night: "border-paper bg-night-raised text-paper shadow-brut-sm-light hover:bg-night",
};

const BUTTON_SIZE = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5 py-3.5 text-base",
} as const;

export function Button({
  children,
  variant = "primary",
  size = "md",
  block = false,
  className = "",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZE;
  /** Full-width button. */
  block?: boolean;
}) {
  return (
    <button
      type={type}
      className={cx(
        "brut-press inline-flex items-center justify-center gap-1.5 border-3 font-extrabold uppercase tracking-wide",
        "disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none",
        BUTTON_SIZE[size],
        BUTTON_FILL[variant],
        block && "w-full",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Square icon-only button. `label` becomes its accessible name. */
export function IconButton({
  children,
  label,
  variant = "ghost",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: ButtonVariant;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "brut-press grid h-9 w-9 shrink-0 place-items-center border-3",
        "disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none",
        BUTTON_FILL[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Badge */

export type Tone = "green" | "blue" | "red" | "amber" | "slate" | "violet" | "cyan";

const TONE_FILL: Record<Tone, string> = {
  green: "bg-signal-green text-ink",
  blue: "bg-brand text-white",
  red: "bg-signal-red text-white",
  amber: "bg-signal-amber text-ink",
  violet: "bg-signal-violet text-white",
  cyan: "bg-signal-cyan text-ink",
  slate: "bg-paper-sunk text-ink",
};

/** Solid, hard-edged status chip. Never translucent. */
export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 border-2 border-ink px-1.5 py-0.5",
        "font-mono text-[10px] font-bold uppercase leading-tight tracking-label",
        TONE_FILL[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------- Stat */

const STAT_ACCENT: Record<Tone, string> = {
  green: "bg-signal-green text-ink",
  blue: "bg-brand text-white",
  red: "bg-signal-red text-white",
  amber: "bg-signal-amber text-ink",
  violet: "bg-signal-violet text-white",
  cyan: "bg-signal-cyan text-ink",
  slate: "bg-paper-raised text-ink",
};

/**
 * Metric tile. The value is the loudest thing in the tile; the label is a
 * small uppercase mono caption above it, as in the rest of the system.
 */
export function Stat({
  label,
  value,
  tone = "slate",
  icon,
  hint,
  className = "",
}: {
  label: string;
  value: React.ReactNode;
  tone?: Tone;
  icon?: React.ReactNode;
  /** Optional small caption under the value. */
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "border-3 border-ink p-3 shadow-brut-sm",
        STAT_ACCENT[tone],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="brut-label">{label}</span>
        {icon && <span className="shrink-0">{icon}</span>}
      </div>
      <div className="mt-1 font-display text-3xl font-black leading-none tracking-tight">
        {value}
      </div>
      {hint && <p className="mt-1 font-mono text-[10px] uppercase">{hint}</p>}
    </div>
  );
}

/* ---------------------------------------------------------- form controls */

const FIELD_BASE =
  "w-full border-3 border-ink bg-paper-raised px-3 py-2.5 text-sm font-medium text-ink " +
  "placeholder:font-normal placeholder:text-ink-mute " +
  "focus-self focus:outline-none focus:ring-0 focus:border-brand focus:shadow-brut-sm " +
  "disabled:cursor-not-allowed disabled:bg-paper-sunk disabled:opacity-60 transition-all duration-100";

/**
 * Labelled field wrapper. Pass `label` and the control gets a real <label>
 * association via the id you supply; `error` renders a hard-edged message and
 * marks the control invalid for assistive technology.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className = "",
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="brut-label block text-ink">
        {label}
        {required && <span className="ml-1 text-signal-red">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-ink-mute">{hint}</p>}
      {error && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="border-2 border-ink bg-signal-red px-2 py-1 text-[11px] font-bold text-white"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function Input({ className = "", invalid, ...props }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(FIELD_BASE, invalid && "border-signal-red", className)}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className = "", invalid, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(FIELD_BASE, "resize-y", invalid && "border-signal-red", className)}
      {...props}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className = "", children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cx(FIELD_BASE, "cursor-pointer appearance-none pr-8", className)}
      {...props}
    >
      {children}
    </select>
  );
});

/**
 * Hard-edged switch. Rendered as a real button with `role="switch"` so screen
 * readers and the keyboard treat it correctly.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  surface = "paper",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name; not rendered visually. */
  label: string;
  disabled?: boolean;
  surface?: Surface;
}) {
  const onNight = surface === "night";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "brut-press relative h-8 w-16 shrink-0 border-3",
        onNight ? "border-paper" : "border-ink",
        checked ? "bg-signal-green" : onNight ? "bg-night-sunk" : "bg-paper-sunk",
        disabled && "cursor-not-allowed opacity-45",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "absolute top-px h-6 w-6 border-2 transition-all duration-100",
          onNight ? "border-paper bg-night-raised" : "border-ink bg-paper-raised",
          checked ? "left-[33px]" : "left-px",
        )}
      />
    </button>
  );
}

/** Segmented choice tile, used for the emergency category picker. */
export function ChoiceTile({
  active,
  onClick,
  icon,
  children,
  tone = "red",
}: {
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "brut-press flex flex-col items-center justify-center gap-1.5 border-3 border-ink px-2 py-3.5",
        "text-xs font-extrabold uppercase tracking-wide",
        active
          ? `${TONE_FILL[tone]} shadow-brut-sm`
          : "bg-paper-raised text-ink-soft hover:bg-paper-sunk",
      )}
    >
      {icon}
      <span className="text-center leading-tight">{children}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ Alert */

const ALERT_FILL: Record<"info" | "error" | "warn" | "success", string> = {
  info: "bg-brand text-white",
  error: "bg-signal-red text-white",
  warn: "bg-signal-amber text-ink",
  success: "bg-signal-green text-ink",
};

export function Alert({
  children,
  kind = "info",
  icon,
  className = "",
}: {
  children: React.ReactNode;
  kind?: keyof typeof ALERT_FILL;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2 border-3 border-ink px-3 py-2.5 text-sm font-semibold shadow-brut-sm",
        ALERT_FILL[kind],
        className,
      )}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Striped hazard strip for simulation / prototype disclaimers. */
export function HazardNote({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("border-3 border-ink shadow-brut-sm", className)}>
      <div className="brut-hazard h-2.5" aria-hidden="true" />
      <div className="bg-paper-raised px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- loading / empty */

export function Spinner({
  className = "",
  label = "Loading",
}: {
  className?: string;
  label?: string;
}) {
  // A square that rotates — a circle would be at odds with the rest of the system.
  return (
    <span
      role="status"
      aria-label={label}
      className={cx(
        "inline-block h-4 w-4 animate-spin border-[3px] border-current border-t-transparent",
        className,
      )}
    />
  );
}

/** Full-panel loading state. */
export function LoadingPanel({
  children = "Loading",
  surface = "paper",
}: {
  children?: React.ReactNode;
  surface?: Surface;
}) {
  return (
    <div
      className={cx(
        "grid min-h-full place-items-center px-4",
        surface === "night" ? "bg-night text-paper" : "bg-paper text-ink",
      )}
    >
      <div
        className={cx(
          "flex items-center gap-3 px-5 py-4",
          edge(surface, "md"),
          surface === "night" ? "bg-night-raised" : "bg-paper-raised",
        )}
      >
        <Spinner />
        <span className="brut-label text-xs">{children}</span>
      </div>
    </div>
  );
}

/** Skeleton block for content that is still arriving. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx("animate-pulse border-3 border-ink bg-paper-sunk", className)}
    />
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  surface = "paper",
}: {
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  surface?: Surface;
}) {
  const onNight = surface === "night";
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && (
        <div
          className={cx(
            "mb-3 grid h-14 w-14 place-items-center border-3",
            onNight ? "border-paper bg-night-sunk text-paper" : "border-ink bg-paper-sunk text-ink",
          )}
        >
          {icon}
        </div>
      )}
      <p className={cx("font-display text-lg font-extrabold", onNight ? "text-paper" : "text-ink")}>
        {title}
      </p>
      {children && (
        <p className={cx("mt-1 max-w-xs text-sm", onNight ? "text-paper/70" : "text-ink-mute")}>
          {children}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Modal */

/**
 * Hard-edged dialog. Closes on Escape and on backdrop click, moves focus to the
 * panel on open, keeps Tab inside it, and restores focus on close.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const restoreRef = React.useRef<Element | null>(null);
  // Held in a ref so a parent re-render (the dashboard re-renders on every live
  // update) does not re-run the effect and pull focus back to the panel.
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  React.useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>(
        "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)",
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      (restoreRef.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[1000] grid place-items-center bg-ink/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="w-full max-w-md border-3 border-ink bg-paper-raised shadow-brut-lg focus:outline-none"
      >
        <div className="flex items-center gap-2 border-b-3 border-ink bg-ink px-3 py-2">
          <span className="brut-label flex-1 text-paper">{title}</span>
          <IconButton label="Close dialog" onClick={onClose} className="h-7 w-7">
            <span aria-hidden="true" className="text-sm font-black leading-none">
              X
            </span>
          </IconButton>
        </div>
        <div className="p-4 text-sm text-ink">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t-3 border-ink bg-paper-sunk px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Table */

/** Scroll container that keeps the hard edge around an overflowing table. */
export function TableWrap({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cx("overflow-auto", className)}>{children}</div>;
}

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <table className="w-full min-w-[30rem] border-collapse text-sm">{children}</table>
  );
}

export function Th({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cx(
        "brut-label sticky top-0 z-10 border-b-3 border-ink bg-ink px-3 py-2 text-left text-paper",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className = "",
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cx("border-b-2 border-ink/15 px-3 py-2 align-middle", className)} {...props}>
      {children}
    </td>
  );
}

/* ---------------------------------------------------------------- status */

/** Live-connection indicator. */
export function ConnDot({
  connected,
  surface = "paper",
}: {
  connected: boolean;
  surface?: Surface;
}) {
  return (
    <span
      className={cx(
        "brut-label inline-flex items-center gap-1.5",
        surface === "night" ? "text-paper/80" : "text-ink-soft",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "h-2.5 w-2.5 border-2",
          surface === "night" ? "border-paper" : "border-ink",
          connected ? "bg-signal-green" : "animate-blink bg-signal-red",
        )}
      />
      {connected ? "Live" : "Reconnecting"}
    </span>
  );
}

/** Marks any value that comes from the simulator rather than real hardware. */
export function SimTag({ className = "" }: { className?: string }) {
  return (
    <Badge tone="amber" className={className}>
      Simulated
    </Badge>
  );
}

/** Oversized section heading with the system's underline rule. */
export function SectionTitle({
  children,
  kicker,
  surface = "paper",
  className = "",
}: {
  children: React.ReactNode;
  kicker?: string;
  surface?: Surface;
  className?: string;
}) {
  const onNight = surface === "night";
  return (
    <div className={cx("mb-4", className)}>
      {kicker && (
        <p className={cx("brut-label mb-1", onNight ? "text-signal-amber" : "text-brand")}>
          {kicker}
        </p>
      )}
      <h2
        className={cx(
          "font-display text-display-sm",
          onNight ? "text-paper" : "text-ink",
        )}
      >
        {children}
      </h2>
      <div className={cx("mt-2 h-1 w-16", onNight ? "bg-paper" : "bg-ink")} aria-hidden="true" />
    </div>
  );
}

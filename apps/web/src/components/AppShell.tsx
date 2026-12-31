/**
 * Shared application chrome for the three AEGIS interfaces.
 *
 * All three pages are a sticky masthead plus a bounded content column, so the
 * masthead lives here rather than being re-implemented per interface. The
 * `surface` prop switches between the light "paper" chrome used by the two
 * phone interfaces and the dark "night" chrome used by the command dashboard.
 */
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { cx, type Surface } from "./ui";

/** The AEGIS mark: a hard-edged shield glyph plus the wordmark. */
export function Wordmark({
  surface = "paper",
  size = "md",
  tag,
}: {
  surface?: Surface;
  size?: "sm" | "md" | "lg";
  /** Optional chip after the name, e.g. "Command Centre". */
  tag?: string;
}) {
  const onNight = surface === "night";
  const glyph = { sm: "h-7 w-7", md: "h-9 w-9", lg: "h-12 w-12" }[size];
  const text = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-display-sm",
  }[size];
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        className={cx(
          "grid shrink-0 place-items-center border-3",
          glyph,
          onNight ? "border-paper bg-brand" : "border-ink bg-brand",
        )}
        aria-hidden="true"
      >
        <ShieldGlyph className={size === "lg" ? "h-6 w-6" : "h-4 w-4"} />
      </span>
      <span
        className={cx(
          "font-display font-black tracking-tight",
          text,
          onNight ? "text-paper" : "text-ink",
        )}
      >
        AEGIS
      </span>
      {tag && (
        <span
          className={cx(
            "brut-label hidden border-2 px-1.5 py-0.5 sm:inline-block",
            onNight ? "border-paper bg-night-sunk text-paper" : "border-ink bg-paper-sunk text-ink",
          )}
        >
          {tag}
        </span>
      )}
    </span>
  );
}

function ShieldGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2 3 5v7c0 5.2 3.7 9.3 9 10 5.3-.7 9-4.8 9-10V5l-9-3Z"
        fill="#ffffff"
        stroke="#0b0b0d"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppShell({
  children,
  surface = "paper",
  title,
  tag,
  right,
  /** Narrow column for the phone interfaces; wide for the dashboard. */
  width = "wide",
  footer,
}: {
  children: ReactNode;
  surface?: Surface;
  title?: ReactNode;
  tag?: string;
  right?: ReactNode;
  width?: "narrow" | "wide" | "phone";
  footer?: ReactNode;
}) {
  const onNight = surface === "night";
  const column = {
    phone: "max-w-md",
    narrow: "max-w-4xl",
    wide: "max-w-7xl",
  }[width];

  return (
    <div
      className={cx(
        "flex min-h-full flex-col",
        onNight ? "on-night bg-night text-paper" : "bg-paper text-ink",
      )}
    >
      {/* First tab stop on every page: jump past the masthead to the content. */}
      <a href="#aegis-main" className="skip-link">
        Skip to main content
      </a>

      <header
        className={cx(
          "sticky top-0 z-[600] border-b-3",
          onNight ? "border-paper bg-night-raised" : "border-ink bg-paper-raised",
        )}
      >
        <div
          className={cx(
            "mx-auto flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5",
            column,
          )}
        >
          <Link
            to="/"
            className="min-w-0 shrink"
            aria-label={title ? `AEGIS ${tag ?? ""} — home` : "AEGIS home"}
          >
            {title ?? <Wordmark surface={surface} size="sm" tag={tag} />}
          </Link>
          {right && <div className="flex shrink-0 items-center gap-2 sm:gap-3">{right}</div>}
        </div>
      </header>

      <main
        id="aegis-main"
        tabIndex={-1}
        className={cx("mx-auto w-full flex-1 px-3 py-4 sm:px-5 sm:py-5 focus:outline-none", column)}
      >
        {children}
      </main>

      {footer && (
        <footer
          className={cx(
            "mt-auto border-t-3",
            onNight ? "border-paper bg-night-raised" : "border-ink bg-paper-raised",
          )}
        >
          <div className={cx("mx-auto px-4 py-3 sm:px-5", column)}>{footer}</div>
        </footer>
      )}
    </div>
  );
}

/**
 * The prototype disclaimer shown at the bottom of every interface. Kept in one
 * place so the wording cannot drift between pages.
 */
export function PrototypeFooter({ surface = "paper" }: { surface?: Surface }) {
  return (
    <p
      className={cx(
        "brut-label text-center leading-relaxed",
        surface === "night" ? "text-paper/60" : "text-ink-mute",
      )}
    >
      AEGIS prototype — signal control is a software simulation only.
      <br className="sm:hidden" />
      <span className="hidden sm:inline"> </span>
      Simulated traffic density is not live traffic data.
    </p>
  );
}

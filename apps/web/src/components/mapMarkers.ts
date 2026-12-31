/**
 * Leaflet marker factories for AEGIS.
 *
 * Markers are inline SVG inside a divIcon rather than emoji or image assets:
 * emoji render differently on every platform and cannot take the system's ink
 * border, and image assets break under bundler path rewriting. Building them
 * here keeps every marker on the same 3px ink border and hard offset shadow as
 * the rest of the interface.
 */
import L from "leaflet";

const INK = "#0b0b0d";

/** Wraps SVG markup in the system's square, hard-shadowed marker chrome. */
function brutIcon({
  svg,
  fill,
  size = 34,
  className = "",
}: {
  svg: string;
  fill: string;
  size?: number;
  className?: string;
}): L.DivIcon {
  const inner = Math.round(size * 0.58);
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="${className}" style="
        width:${size}px;height:${size}px;
        display:grid;place-items:center;
        background:${fill};
        border:3px solid ${INK};
        box-shadow:3px 3px 0 0 ${INK};
      "><svg viewBox="0 0 24 24" width="${inner}" height="${inner}"
        fill="none" stroke="${INK}" stroke-width="2.4"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">${svg}</svg></div>`,
  });
}

// Icon paths are drawn to match the lucide set already used in the interface.
const PATH_AMBULANCE =
  '<path d="M3 15V7a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8"/>' +
  '<path d="M14 9h3.6a1 1 0 0 1 .8.4l2.4 3.2a1 1 0 0 1 .2.6V15"/>' +
  '<path d="M3 15h18"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>' +
  '<path d="M8.5 8.5v3M7 10h3"/>';

const PATH_PIN = '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>';

const PATH_HOSPITAL =
  '<path d="M4 21V8l8-5 8 5v13"/><path d="M4 21h16"/>' +
  '<path d="M12 9v6M9 12h6"/>';

/** Ambulance in transit. */
export const ambulanceIcon = (): L.DivIcon =>
  brutIcon({ svg: PATH_AMBULANCE, fill: "#19c37d", size: 38 });

/** Reported patient / incident location. */
export const patientIcon = (): L.DivIcon =>
  brutIcon({ svg: PATH_PIN, fill: "#ff4d2e", size: 34 });

/** Destination hospital. */
export const hospitalIcon = (): L.DivIcon =>
  brutIcon({ svg: PATH_HOSPITAL, fill: "#19d3e3", size: 34 });

/** Draggable picker pin, anchored at its point rather than its centre. */
export const pickerIcon = (): L.DivIcon =>
  L.divIcon({
    className: "",
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    html: `<div style="display:flex;flex-direction:column;align-items:center">
        <div style="
          width:28px;height:28px;display:grid;place-items:center;
          background:#ff4d2e;border:3px solid ${INK};box-shadow:3px 3px 0 0 ${INK};
        "><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${INK}"
            stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"
            aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
        </div>
        <div style="width:3px;height:10px;background:${INK}"></div>
      </div>`,
  });

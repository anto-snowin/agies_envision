# AEGIS — Design System

AEGIS uses a **neo-brutalist** visual language: saturated inks on warm paper,
one shared border weight, hard offset shadows instead of soft elevation,
near-square corners, heavy display type, and uppercase monospace micro-labels.

The intent is a product that reads as precise instrumentation rather than
decoration. Every panel is a visible object with a visible boundary; nothing
floats, blurs or fades.

## Where the tokens live

| Concern | File |
|---|---|
| Colours, shadows, radii, type scale, animation | [apps/web/tailwind.config.js](../apps/web/tailwind.config.js) |
| Base layer, focus treatment, Leaflet overrides, component classes | [apps/web/src/index.css](../apps/web/src/index.css) |
| Component primitives | [apps/web/src/components/ui.tsx](../apps/web/src/components/ui.tsx) |
| Application chrome | [apps/web/src/components/AppShell.tsx](../apps/web/src/components/AppShell.tsx) |
| Map markers | [apps/web/src/components/mapMarkers.ts](../apps/web/src/components/mapMarkers.ts) |
| Contrast regression tests | [apps/web/src/test/contrast.test.ts](../apps/web/src/test/contrast.test.ts) |

Pages should not hand-roll borders, shadows or accent colours. If something is
missing, add it to `ui.tsx` so the whole application moves together.

## Colour

Two surface families. Most of the product is **paper**; the command dashboard
uses **night** chrome so the operations map and status colours carry.

| Token | Hex | Use |
|---|---|---|
| `ink` | `#0b0b0d` | Every border and shadow; body text on light surfaces |
| `ink-soft` | `#2a2a30` | Secondary text |
| `ink-mute` | `#5c5c66` | Tertiary text, placeholders, micro-labels |
| `paper` | `#f4f1e8` | Page background |
| `paper-raised` | `#ffffff` | Cards and panels |
| `paper-sunk` | `#e7e2d4` | Inset wells, hover fills |
| `night` / `night-raised` / `night-sunk` | `#15151a` / `#1f1f27` / `#0b0b0d` | Dashboard chrome |
| `brand` | `#2b4cff` | Primary action, links, focus ring on light surfaces |
| `signal-red` | `#dd2d0e` | Emergencies, destructive actions |
| `signal-green` | `#19c37d` | Available, success, go |
| `signal-amber` | `#ffb300` | Warnings, simulated data, focus ring on dark surfaces |
| `signal-cyan` | `#19d3e3` | Telemetry, GPS, clearing |
| `signal-violet` | `#7c48f0` | Secondary categorical |

### Contrast rule

Every foreground/background pairing the interface renders must clear **4.5:1**
for text and **3:1** for non-text indicators. This is enforced, not aspirational:
`contrast.test.ts` pins all 19 text pairings, both focus-ring surfaces, the
signal-state maps and the traffic-light bulbs, using the WCAG relative-luminance
formula directly.

Two consequences worth knowing before you pick a colour:

- **Do not assume white text on an accent.** Amber, green and cyan are light
  fills and take `ink`; blue, red and violet take white. The `Badge`, `Button`
  and `Stat` tone maps encode this already.
- **Signal states carry a paired foreground.** `SIGNAL_STATE_COLORS` gives the
  fill and `SIGNAL_STATE_ON_COLORS` gives the readable text colour for it. Add
  to both or the test fails.

## Borders, shadows and radii

- One border width: **3px**, in `ink` on light surfaces and `paper` on dark.
  Available as `border-3` or the `.brut-edge` class.
- Shadows are **hard offsets with zero blur**: `shadow-brut-xs` (2px) through
  `shadow-brut-xl` (12px), plus `-light` variants for dark surfaces.
- Radii top out at **6px**. There are no pills and no circles; the loading
  spinner is a rotating square and status dots are squares.

## Interaction

- **Press:** `.brut-press` translates the element 3px into its own shadow and
  collapses the shadow, so a click looks like the object is physically pushed.
- **Hover:** a fill change, or a 2px lift plus a larger shadow on cards.
- **Focus:** one global treatment — a 3px outline at 2px offset, `brand` on
  light surfaces and `signal-amber` under `.on-night`. Controls that paint their
  own ring opt out with `.focus-self`.
- **Motion:** 120ms default, and every animation and transition is disabled
  under `prefers-reduced-motion: reduce`.

## Typography

- **Archivo** for everything, at weights 400-900. Headings default to 800+ with
  tight tracking.
- **JetBrains Mono** for codes, coordinates, measurements and micro-labels.
- `text-display-sm` / `text-display` / `text-display-lg` (2rem / 2.75rem / 4rem)
  for oversized headings. Pages step up through them by breakpoint rather than
  dropping a 4rem heading onto a phone.
- `.brut-label` is the uppercase 10px mono micro-label used above values, in
  table headers and for captions.

## Primitives

| Component | Notes |
|---|---|
| `Card` | Optional solid header strip; `surface` and `shadow` props |
| `Button` | 6 variants, 3 sizes, `block`; defaults to `type="button"` |
| `IconButton` | Square icon button; `label` becomes the accessible name |
| `Badge` | Solid status chip, never translucent |
| `Stat` | Metric tile; value is the loudest element |
| `Field` | Wires `<label>`, hint, and `role="alert"` error to its control |
| `Input` / `Textarea` / `Select` | Forwarded refs, `invalid` prop |
| `Toggle` | Real `role="switch"` with `aria-checked` |
| `ChoiceTile` | Segmented choice reporting `aria-pressed` |
| `Alert` | `role="alert"` for errors, `role="status"` otherwise |
| `HazardNote` | Striped strip for simulation and safety disclaimers |
| `Spinner` / `LoadingPanel` / `Skeleton` | Loading states |
| `EmptyState` | Icon, title, body, optional action |
| `Modal` | Labelled dialog; traps Tab, closes on Escape, restores focus on close |
| `TableWrap` / `Table` / `Th` / `Td` | Scrolling table with a sticky ink header |
| `ConnDot` | Connection state, given in text as well as colour |
| `SimTag` | Marks any value produced by the simulator |
| `SectionTitle` | Display heading with the system's underline rule |

## Accessibility commitments

1. A **skip link** is the first tab stop on every page, jumping past the
   masthead to `<main id="aegis-main">`.
2. **No state is conveyed by colour alone.** Traffic lights carry an `sr-only`
   description, connection state is spelled out, the status timeline labels the
   current step "Now", and signal state is a chip with text.
3. **Every control is reachable and operable by keyboard**, with a focus
   indicator that meets 3:1 against its own surface.
4. **Pinch-zoom is allowed.** The viewport meta does not set `maximum-scale` or
   `user-scalable=no`.
5. **Forms are real forms.** Both login screens submit on Enter natively rather
   than through a key handler on one input.

## No emoji

Icons come from `lucide-react` or inline SVG, never emoji. Emoji render
differently on every platform, cannot take the system's ink border, and give
the map a different visual language from the rest of the product. Map markers
are built in `mapMarkers.ts` for exactly this reason.

/**
 * Contrast regression guard for the AEGIS palette.
 *
 * Colour choices in a high-contrast design system are easy to break by eye:
 * a fill that looks bold can still fail against its own text. These tests pin
 * every foreground/background pairing the interface actually renders, so a
 * future palette change cannot quietly drop one below the WCAG AA threshold.
 */
import { describe, it, expect } from "vitest";
import { SIGNAL_STATE_COLORS, SIGNAL_STATE_ON_COLORS, LIGHT_COLORS } from "../lib/constants";

/** Relative luminance per WCAG 2.1. */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const chan = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Mirrors the token values in tailwind.config.js.
const T = {
  ink: "#0b0b0d",
  inkSoft: "#2a2a30",
  inkMute: "#5c5c66",
  paper: "#f4f1e8",
  paperRaised: "#ffffff",
  paperSunk: "#e7e2d4",
  brand: "#2b4cff",
  red: "#dd2d0e",
  green: "#19c37d",
  amber: "#ffb300",
  cyan: "#19d3e3",
  violet: "#7c48f0",
  night: "#15151a",
  nightRaised: "#1f1f27",
  nightSunk: "#0b0b0d",
  white: "#ffffff",
} as const;

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3.0;

describe("palette contrast (WCAG AA text, 4.5:1)", () => {
  const textPairs: Array<[string, string, string]> = [
    ["body on paper", T.ink, T.paper],
    ["body on raised panel", T.ink, T.paperRaised],
    ["secondary text", T.inkSoft, T.paperRaised],
    ["tertiary text on raised", T.inkMute, T.paperRaised],
    ["tertiary text on paper", T.inkMute, T.paper],
    ["tertiary text on sunk", T.inkMute, T.paperSunk],
    ["primary button", T.white, T.brand],
    ["danger button", T.white, T.red],
    ["success button", T.ink, T.green],
    ["warn button", T.ink, T.amber],
    ["ghost button", T.ink, T.paperRaised],
    ["cyan badge", T.ink, T.cyan],
    ["violet badge", T.white, T.violet],
    ["slate badge", T.ink, T.paperSunk],
    ["card header strip", T.paper, T.ink],
    ["night body", T.paper, T.night],
    ["night raised panel", T.paper, T.nightRaised],
    ["night sunk panel", T.paper, T.nightSunk],
    ["night link", T.amber, T.nightRaised],
  ];

  for (const [name, fg, bg] of textPairs) {
    it(`${name} clears ${AA_TEXT}:1`, () => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  }
});

describe("focus indicator contrast (WCAG AA non-text, 3:1)", () => {
  it("brand ring is visible on light surfaces", () => {
    expect(contrast(T.brand, T.paper)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    expect(contrast(T.brand, T.paperRaised)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });

  it("amber ring is visible on dark surfaces", () => {
    // index.css overrides the ring colour under .on-night for this reason.
    expect(contrast(T.amber, T.night)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    expect(contrast(T.amber, T.nightRaised)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });
});

describe("signal state colours", () => {
  it("pairs every state fill with a readable foreground", () => {
    for (const [state, bg] of Object.entries(SIGNAL_STATE_COLORS)) {
      const fg = SIGNAL_STATE_ON_COLORS[state];
      expect(fg, `${state} has no paired foreground`).toBeTruthy();
      expect(contrast(fg, bg), `${state} fill/text contrast`).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it("covers exactly the same states in both maps", () => {
    expect(Object.keys(SIGNAL_STATE_ON_COLORS).sort()).toEqual(
      Object.keys(SIGNAL_STATE_COLORS).sort(),
    );
  });

  it("keeps the three traffic light bulbs distinguishable from the ink housing", () => {
    for (const [name, colour] of Object.entries(LIGHT_COLORS)) {
      expect(contrast(colour, T.ink), `${name} bulb against housing`).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      );
    }
  });
});

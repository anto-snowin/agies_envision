import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge, Stat } from "../components/ui";
import { EMERGENCY_STATUS_LABELS, SIGNAL_STATE_COLORS } from "../lib/constants";

describe("UI components", () => {
  it("renders a Stat with label and value", () => {
    render(<Stat label="Active" value={3} />);
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("renders a Badge", () => {
    render(<Badge tone="green">OK</Badge>);
    expect(screen.getByText("OK")).toBeInTheDocument();
  });
});

describe("constants", () => {
  it("maps all signal states to a colour", () => {
    for (const st of [
      "NORMAL", "PREPARING", "PRIORITY_REQUESTED", "PRIORITY_ACTIVE",
      "CLEARING", "RESTORING", "SAFE_MODE",
    ]) {
      expect(SIGNAL_STATE_COLORS[st]).toMatch(/^#/);
    }
  });

  it("has a human label for key emergency statuses", () => {
    expect(EMERGENCY_STATUS_LABELS["EN_ROUTE_TO_PATIENT"]).toBeTruthy();
    expect(EMERGENCY_STATUS_LABELS["COMPLETED"]).toBe("Completed");
  });
});

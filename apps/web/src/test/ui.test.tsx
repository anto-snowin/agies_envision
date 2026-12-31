import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  Badge, Stat, Button, Card, Toggle, Field, Input, Alert,
  EmptyState, Modal, ConnDot, SimTag, ChoiceTile,
} from "../components/ui";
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

  it("renders a Card with a header strip and body", () => {
    render(<Card title="Signals">body text</Card>);
    expect(screen.getByText("Signals")).toBeInTheDocument();
    expect(screen.getByText("body text")).toBeInTheDocument();
  });

  it("renders a Button that fires onClick and respects disabled", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("defaults Button to type=button so it never submits a form by accident", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("type", "button");
  });
});

describe("accessibility contracts", () => {
  it("exposes Toggle as a switch with its checked state", () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="Availability" />);
    const sw = screen.getByRole("switch", { name: "Availability" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("associates a Field label with its control and marks errors", () => {
    render(
      <Field label="Your name" htmlFor="name" error="Required" required>
        <Input id="name" invalid />
      </Field>,
    );
    const input = screen.getByLabelText(/Your name/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Required");
  });

  it("gives error Alerts an alert role and other kinds a status role", () => {
    const { rerender } = render(<Alert kind="error">Boom</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Boom");
    rerender(<Alert kind="info">Note</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Note");
  });

  it("marks a ChoiceTile with aria-pressed", () => {
    render(
      <ChoiceTile active onClick={() => {}}>
        Fire
      </ChoiceTile>,
    );
    expect(screen.getByRole("button", { name: "Fire" })).toHaveAttribute("aria-pressed", "true");
  });

  it("renders Modal as a labelled dialog and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal open title="Confirm" onClose={onClose}>
        Are you sure?
      </Modal>,
    );
    expect(screen.getByRole("dialog", { name: "Confirm" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps focus inside an open Modal across parent re-renders and Tab", () => {
    const modal = (n: number) => (
      <Modal open title="Confirm" onClose={() => {}} footer={<button>Yes</button>}>
        Update {n}
      </Modal>
    );
    const { rerender } = render(modal(1));
    const yes = screen.getByRole("button", { name: "Yes" });
    yes.focus();
    rerender(modal(2));
    expect(yes).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Close dialog" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(yes).toHaveFocus();
  });

  it("renders nothing when a Modal is closed", () => {
    render(
      <Modal open={false} title="Confirm" onClose={() => {}}>
        Hidden
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reports connection state as text, not colour alone", () => {
    const { rerender } = render(<ConnDot connected />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    rerender(<ConnDot connected={false} />);
    expect(screen.getByText("Reconnecting")).toBeInTheDocument();
  });

  it("labels simulated data", () => {
    render(<SimTag />);
    expect(screen.getByText("Simulated")).toBeInTheDocument();
  });

  it("renders an EmptyState title and body", () => {
    render(<EmptyState title="Nothing here">Try again later</EmptyState>);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Try again later")).toBeInTheDocument();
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

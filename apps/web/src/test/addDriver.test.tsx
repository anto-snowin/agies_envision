import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AddDriverModal from "../interfaces/dashboard/AddDriverModal";
import { api, ApiError } from "../lib/api";

vi.mock("../components/LocationPicker", () => ({
  default: ({ onPick }: { onPick: (lat: number, lng: number) => void }) => (
    <button type="button" onClick={() => onPick(12.5, 77.5)}>
      Pick on map
    </button>
  ),
}));

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Add driver" }));

function setup() {
  const onCreated = vi.fn();
  render(<AddDriverModal defaultBase={[12.97, 77.59]} onClose={vi.fn()} onCreated={onCreated} />);
  return onCreated;
}

function fill() {
  type(/full name/i, "Meera Rao");
  type(/username/i, "Meera.Rao");
  type(/password/i, "a-long-driver-pass");
}

describe("AddDriverModal", () => {
  afterEach(() => vi.restoreAllMocks());

  it("blocks an incomplete form", () => {
    const create = vi.spyOn(api, "createDriver");
    setup();
    submit();
    expect(create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(screen.getByLabelText(/full name/i)).toHaveFocus();
  });

  it("sends the details and shows the new codes", async () => {
    const create = vi.spyOn(api, "createDriver").mockResolvedValue({
      username: "meera.rao", full_name: "Meera Rao", driver_code: "DRV-003", ambulance_code: "AMB-103",
    });
    const onCreated = setup();
    fill();
    fireEvent.click(screen.getByText("Pick on map"));
    submit();
    expect(await screen.findByText(/DRV-003/)).toHaveTextContent("AMB-103");
    expect(create).toHaveBeenCalledWith({
      full_name: "Meera Rao", username: "meera.rao", password: "a-long-driver-pass",
      phone: "", home_lat: 12.5, home_lng: 77.5,
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it("keeps the form when the server refuses", async () => {
    vi.spyOn(api, "createDriver").mockRejectedValue(new ApiError(409, "That username is already taken"));
    const onCreated = setup();
    fill();
    submit();
    expect(await screen.findByText("That username is already taken")).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toHaveValue("Meera Rao");
    expect(onCreated).not.toHaveBeenCalled();
  });
});

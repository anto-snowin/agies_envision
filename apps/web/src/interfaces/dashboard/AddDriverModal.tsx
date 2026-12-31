import { useState } from "react";
import { api, ApiError, type CreatedDriver } from "../../lib/api";
import { Alert, Button, Field, Input, Modal, Spinner } from "../../components/ui";
import LocationPicker from "../../components/LocationPicker";

const FORM_ID = "add-driver-form";
const MIN_PASSWORD = 12;

function parseCoord(value: string, limit: number): number | null {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

/** Registers a driver's login, profile and ambulance in one request. */
export default function AddDriverModal({
  defaultBase,
  onClose,
  onCreated,
}: {
  defaultBase: [number, number];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [lat, setLat] = useState(defaultBase[0].toFixed(5));
  const [lng, setLng] = useState(defaultBase[1].toFixed(5));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedDriver | null>(null);

  const homeLat = parseCoord(lat, 90);
  const homeLng = parseCoord(lng, 180);

  async function submit() {
    if (busy) return;
    const next: Record<string, string> = {};
    if (!fullName.trim()) next.name = "Enter the driver's name.";
    if (!/^[A-Za-z0-9._-]{3,64}$/.test(username.trim())) {
      next.username = "Use 3 to 64 letters, numbers, dots, dashes or underscores.";
    }
    if (password.length < MIN_PASSWORD) next.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (homeLat === null) next.lat = "Enter a latitude from -90 to 90.";
    if (homeLng === null) next.lng = "Enter a longitude from -180 to 180.";
    setErrors(next);
    setFailure(null);
    const [firstInvalid] = Object.keys(next);
    if (firstInvalid || homeLat === null || homeLng === null) {
      // The form scrolls, so bring the first problem into view.
      document.getElementById(`new-driver-${firstInvalid}`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const result = await api.createDriver({
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        home_lat: homeLat,
        home_lng: homeLng,
      });
      setCreated(result);
      onCreated();
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : "Could not add the driver");
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    return (
      <Modal open onClose={onClose} title="Driver added" footer={<Button onClick={onClose}>Done</Button>}>
        <Alert kind="success">
          {created.full_name} is registered as {created.driver_code} with ambulance{" "}
          {created.ambulance_code}.
        </Alert>
        <p className="mt-3">
          They can sign in to the driver app as{" "}
          <span className="font-mono font-bold">{created.username}</span> with the password you
          set. The ambulance stays offline until they go online.
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Add driver"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" form={FORM_ID} disabled={busy}>
            {busy ? <Spinner label="Adding" /> : "Add driver"}
          </Button>
        </>
      }
    >
      {/* Outside the scrolling form so it is always visible. */}
      {failure && <Alert kind="error" className="mb-4">{failure}</Alert>}
      <form
        id={FORM_ID}
        noValidate
        className="-mx-4 -mb-4 max-h-[60vh] space-y-4 overflow-y-auto px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Full name" htmlFor="new-driver-name" required error={errors.name}>
          <Input
            id="new-driver-name"
            autoComplete="off"
            maxLength={128}
            value={fullName}
            invalid={!!errors.name}
            onChange={(e) => setFullName(e.target.value)}
          />
        </Field>
        <Field
          label="Username"
          htmlFor="new-driver-username"
          required
          hint="Saved in lowercase."
          error={errors.username}
        >
          <Input
            id="new-driver-username"
            autoComplete="off"
            autoCapitalize="none"
            maxLength={64}
            value={username}
            invalid={!!errors.username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="new-driver-password"
          required
          hint={`At least ${MIN_PASSWORD} characters. Share it with the driver privately.`}
          error={errors.password}
        >
          <Input
            id="new-driver-password"
            type="password"
            autoComplete="new-password"
            value={password}
            invalid={!!errors.password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Phone" htmlFor="new-driver-phone">
          <Input
            id="new-driver-phone"
            type="tel"
            autoComplete="off"
            maxLength={32}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <fieldset className="space-y-3">
          <legend className="brut-label mb-1.5 text-ink">Ambulance base: tap the map or type it</legend>
          <LocationPicker
            lat={homeLat ?? defaultBase[0]}
            lng={homeLng ?? defaultBase[1]}
            height={180}
            onPick={(la, ln) => {
              setLat(la.toFixed(5));
              setLng(ln.toFixed(5));
            }}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" htmlFor="new-driver-lat" required error={errors.lat}>
              <Input
                id="new-driver-lat"
                value={lat}
                invalid={!!errors.lat}
                onChange={(e) => setLat(e.target.value)}
              />
            </Field>
            <Field label="Longitude" htmlFor="new-driver-lng" required error={errors.lng}>
              <Input
                id="new-driver-lng"
                value={lng}
                invalid={!!errors.lng}
                onChange={(e) => setLng(e.target.value)}
              />
            </Field>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

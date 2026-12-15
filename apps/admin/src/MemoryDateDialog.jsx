import { useState } from "react";
import { Button, Input } from "@i-remember/ui";
import { Modal } from "./WorkspaceDialog.jsx";

// A memory date is a calendar date, independent of the browser and site timezones.
export function dateLabel(value) {
  return value
    ? new Date(value + "T00:00:00Z").toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
    : "Add date";
}

export function MemoryDateDialog({
  value,
  title,
  onSave,
  onClose,
  local = false,
  usePublicationDate = false,
}) {
  const [date, setDate] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    if (!busy) onClose();
  };
  async function save(event) {
    event.preventDefault();
    if (busy || date === value) return;
    setError("");
    setBusy(true);
    try {
      await onSave(date);
      onClose();
    } catch (cause) {
      setError(cause.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      className="editorial-confirm-dialog memory-date-dialog"
      title={title || "Memory date"}
      description={
        usePublicationDate
          ? "Only you can see this date. Leave it blank to use the day you publish."
          : "Only you can see this date. Leave it blank if the original date is unknown."
      }
      onClose={close}
    >
      <form onSubmit={save}>
        <label className="admin-workspace-field">
          Memory date
          <Input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={date}
            disabled={busy}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="editorial-confirm">
          {date && (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setDate("")}>
              Clear
            </Button>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || date === value}>
            {busy ? "Saving…" : local ? "Apply" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

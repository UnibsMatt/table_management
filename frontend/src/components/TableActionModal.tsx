import { useState } from "react";
import type { Table } from "../types";
import Modal from "./Modal";

type Mode = "menu" | "open" | "reserve" | "reserved";

interface Props {
  table: Table;
  onClose: () => void;
  onOpen: (numberOfPeople: number, reservationName: string) => Promise<void>;
  onReserve: (
    name: string,
    partySize: number | null,
    note: string
  ) => Promise<void>;
  onCancelReservation: () => Promise<void>;
  onSplit: () => Promise<void>;
}

export default function TableActionModal({
  table,
  onClose,
  onOpen,
  onReserve,
  onCancelReservation,
  onSplit,
}: Props) {
  const reservation = table.reservation ?? null;
  const [mode, setMode] = useState<Mode>(reservation ? "reserved" : "menu");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [numberOfPeople, setNumberOfPeople] = useState(
    reservation?.party_size ?? Math.min(2, table.effective_capacity)
  );
  const [reservationName, setReservationName] = useState(
    reservation?.reservation_name ?? ""
  );
  const [partySize, setPartySize] = useState<string>(
    reservation?.party_size ? String(reservation.party_size) : ""
  );
  const [note, setNote] = useState(reservation?.note ?? "");

  const displayNumber =
    table.combined_table_numbers.length > 1
      ? table.combined_table_numbers.join(" + ")
      : table.table_number;

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setSubmitting(true);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const handleOpenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numberOfPeople < 1) {
      setError("Number of people must be at least 1");
      return;
    }
    if (numberOfPeople > table.effective_capacity) {
      setError(
        `Number of people cannot exceed table capacity (${table.effective_capacity})`
      );
      return;
    }
    runAction(() => onOpen(numberOfPeople, reservationName));
  };

  const handleReserveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reservationName.trim()) {
      setError("Reservation name is required");
      return;
    }
    const size = partySize ? Number(partySize) : null;
    if (size !== null && size > table.effective_capacity) {
      setError(
        `Party size cannot exceed table capacity (${table.effective_capacity})`
      );
      return;
    }
    runAction(() => onReserve(reservationName.trim(), size, note.trim()));
  };

  return (
    <Modal title={`Table ${displayNumber}`} onClose={onClose}>
      {error && <div className="form-error">{error}</div>}

      {mode === "reserved" && reservation && (
        <div className="details">
          <div className="details-row">
            <span className="details-label">Reserved for</span>
            <span className="details-value">{reservation.reservation_name}</span>
          </div>
          {reservation.party_size && (
            <div className="details-row">
              <span className="details-label">Party size</span>
              <span className="details-value">{reservation.party_size}</span>
            </div>
          )}
          {reservation.note && (
            <div className="details-row">
              <span className="details-label">Note</span>
              <span className="details-value">{reservation.note}</span>
            </div>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => runAction(onCancelReservation)}
            >
              Cancel Reservation
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => setMode("reserve")}
            >
              Edit Reservation
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={() => setMode("open")}
            >
              Seat Table
            </button>
          </div>
        </div>
      )}

      {mode === "menu" && (
        <div className="form">
          <p className="modal-hint">
            {table.effective_capacity} seats
            {table.combined_table_numbers.length > 1 &&
              ` (combined from tables ${table.combined_table_numbers.join(", ")})`}
          </p>
          <div className="form-actions form-actions-stack">
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => setMode("open")}
            >
              Open Table
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => setMode("reserve")}
            >
              Reserve for Later
            </button>
            {table.group_id && (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                disabled={submitting}
                onClick={() => runAction(onSplit)}
              >
                Split Combined Tables
              </button>
            )}
          </div>
        </div>
      )}

      {mode === "open" && (
        <form onSubmit={handleOpenSubmit} className="form">
          <label className="form-field">
            <span>Number of people (max {table.effective_capacity})</span>
            <input
              type="number"
              min={1}
              max={table.effective_capacity}
              value={numberOfPeople}
              onChange={(e) => setNumberOfPeople(Number(e.target.value))}
              autoFocus
            />
          </label>
          <label className="form-field">
            <span>Reservation / customer name (optional)</span>
            <input
              type="text"
              value={reservationName}
              onChange={(e) => setReservationName(e.target.value)}
              placeholder="e.g. Mario Rossi"
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => (reservation ? setMode("reserved") : setMode("menu"))}
              disabled={submitting}
            >
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              Open Table
            </button>
          </div>
        </form>
      )}

      {mode === "reserve" && (
        <form onSubmit={handleReserveSubmit} className="form">
          <label className="form-field">
            <span>Reservation / customer name</span>
            <input
              type="text"
              value={reservationName}
              onChange={(e) => setReservationName(e.target.value)}
              placeholder="e.g. Mario Rossi"
              autoFocus
            />
          </label>
          <label className="form-field">
            <span>Party size (optional, max {table.effective_capacity})</span>
            <input
              type="number"
              min={1}
              max={table.effective_capacity}
              value={partySize}
              onChange={(e) => setPartySize(e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Note (optional)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. 8pm, window seat"
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setMode(reservation ? "reserved" : "menu")}
              disabled={submitting}
            >
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {reservation ? "Save Reservation" : "Reserve Table"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

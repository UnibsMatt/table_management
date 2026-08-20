import { useState } from "react";
import type { Table } from "../types";
import Modal from "./Modal";

interface Props {
  table: Table;
  onClose: () => void;
  onSubmit: (numberOfPeople: number, reservationName: string) => Promise<void>;
}

export default function OpenTableModal({ table, onClose, onSubmit }: Props) {
  const [numberOfPeople, setNumberOfPeople] = useState(2);
  const [reservationName, setReservationName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (numberOfPeople < 1) {
      setError("Number of people must be at least 1");
      return;
    }
    if (numberOfPeople > table.capacity) {
      setError(
        `Number of people cannot exceed table capacity (${table.capacity})`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(numberOfPeople, reservationName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Open Table ${table.table_number}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="form">
        <label className="form-field">
          <span>Number of people (max {table.capacity})</span>
          <input
            type="number"
            min={1}
            max={table.capacity}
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

        {error && <div className="form-error">{error}</div>}

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            Open Table
          </button>
        </div>
      </form>
    </Modal>
  );
}

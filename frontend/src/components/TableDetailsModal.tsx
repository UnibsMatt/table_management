import { useState } from "react";
import type { Table } from "../types";
import Modal from "./Modal";

interface Props {
  table: Table;
  onClose: () => void;
  onCloseTable: () => Promise<void>;
}

export default function TableDetailsModal({ table, onClose, onCloseTable }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const session = table.current_session;
  const displayNumber =
    table.combined_table_numbers.length > 1
      ? table.combined_table_numbers.join(" + ")
      : table.table_number;

  const handleClose = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onCloseTable();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Table ${displayNumber}`} onClose={onClose}>
      <div className="details">
        <div className="details-row">
          <span className="details-label">People</span>
          <span className="details-value">
            {session?.number_of_people ?? 0} / {table.effective_capacity}
          </span>
        </div>
        {session?.reservation_name && (
          <div className="details-row">
            <span className="details-label">Reservation</span>
            <span className="details-value">{session.reservation_name}</span>
          </div>
        )}
        {session?.opened_at && (
          <div className="details-row">
            <span className="details-label">Opened at</span>
            <span className="details-value">
              {new Date(session.opened_at).toLocaleTimeString()}
            </span>
          </div>
        )}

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
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleClose}
            disabled={submitting}
          >
            Close Table
          </button>
        </div>
      </div>
    </Modal>
  );
}

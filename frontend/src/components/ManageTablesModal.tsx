import { useState } from "react";
import type { Table } from "../types";
import Modal from "./Modal";

interface Props {
  tables: Table[];
  onClose: () => void;
  onAdd: (tableNumber: string, capacity: number) => Promise<void>;
  onUpdate: (id: number, tableNumber: string, capacity: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

interface FormState {
  id: number | null;
  tableNumber: string;
  capacity: string;
}

const EMPTY_FORM: FormState = { id: null, tableNumber: "", capacity: "4" };

export default function ManageTablesModal({
  tables,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: Props) {
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sortedTables = [...tables].sort((a, b) =>
    a.table_number.localeCompare(b.table_number, undefined, { numeric: true })
  );

  const startAdd = () => {
    setForm(EMPTY_FORM);
    setError(null);
  };

  const startEdit = (table: Table) => {
    setForm({
      id: table.id,
      tableNumber: table.table_number,
      capacity: String(table.capacity),
    });
    setError(null);
  };

  const cancelForm = () => {
    setForm(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const capacityNum = Number(form.capacity);
    if (!form.tableNumber.trim()) {
      setError("Table number is required");
      return;
    }
    if (!Number.isFinite(capacityNum) || capacityNum < 1) {
      setError("Capacity must be at least 1");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (form.id === null) {
        await onAdd(form.tableNumber.trim(), capacityNum);
      } else {
        await onUpdate(form.id, form.tableNumber.trim(), capacityNum);
      }
      setForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (table: Table) => {
    if (table.status === "OPEN") {
      setError(`Table ${table.table_number} is open and cannot be deleted`);
      return;
    }
    if (!window.confirm(`Delete Table ${table.table_number}?`)) return;

    setBusy(true);
    setError(null);
    try {
      await onDelete(table.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Manage Tables" onClose={onClose} wide>
      {error && <div className="form-error">{error}</div>}

      {form ? (
        <form onSubmit={handleSubmit} className="form">
          <label className="form-field">
            <span>Table number</span>
            <input
              type="text"
              value={form.tableNumber}
              onChange={(e) => setForm({ ...form, tableNumber: e.target.value })}
              autoFocus
            />
          </label>
          <label className="form-field">
            <span>Capacity</span>
            <input
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={cancelForm}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {form.id === null ? "Add Table" : "Save Changes"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <table className="tables-list">
            <thead>
              <tr>
                <th>Table</th>
                <th>Capacity</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sortedTables.map((table) => (
                <tr key={table.id}>
                  <td>{table.table_number}</td>
                  <td>{table.capacity}</td>
                  <td>
                    <span
                      className={`badge ${
                        table.status === "OPEN" ? "badge-open" : "badge-closed"
                      }`}
                    >
                      {table.status}
                    </span>
                  </td>
                  <td className="tables-list-actions">
                    <button
                      className="link-btn"
                      onClick={() => startEdit(table)}
                      disabled={busy}
                    >
                      Edit
                    </button>
                    <button
                      className="link-btn link-btn-danger"
                      onClick={() => handleDelete(table)}
                      disabled={busy}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {sortedTables.length === 0 && (
                <tr>
                  <td colSpan={4} className="tables-list-empty">
                    No tables yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="form-actions">
            <button className="btn btn-primary" onClick={startAdd}>
              + Add Table
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

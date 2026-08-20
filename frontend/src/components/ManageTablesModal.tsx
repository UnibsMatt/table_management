import { useState } from "react";
import type { Table } from "../types";
import Modal from "./Modal";

interface Props {
  tables: Table[];
  onClose: () => void;
  onAdd: (tableNumber: string, capacity: number, isFixed: boolean) => Promise<void>;
  onUpdate: (
    id: number,
    tableNumber: string,
    capacity: number,
    isFixed: boolean
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

interface FormState {
  id: number | null;
  tableNumber: string;
  capacity: string;
  isFixed: boolean;
  originallyFixed: boolean;
}

const EMPTY_FORM: FormState = {
  id: null,
  tableNumber: "",
  capacity: "4",
  isFixed: false,
  originallyFixed: false,
};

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
      isFixed: table.is_fixed,
      originallyFixed: table.is_fixed,
    });
    setError(null);
  };

  const cancelForm = () => {
    setForm(null);
    setError(null);
  };

  // While a table is (and remains) fixed, only the "fixed" flag itself can
  // change — number/capacity/position are locked until it's unlocked.
  const fieldsLocked = !!form && form.originallyFixed && form.isFixed;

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
        await onAdd(form.tableNumber.trim(), capacityNum, form.isFixed);
      } else {
        await onUpdate(form.id, form.tableNumber.trim(), capacityNum, form.isFixed);
      }
      setForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (table: Table) => {
    if (table.is_fixed) {
      setError(`Table ${table.table_number} is fixed and cannot be deleted`);
      return;
    }
    if (table.status === "OPEN") {
      setError(`Table ${table.table_number} is open and cannot be deleted`);
      return;
    }
    if (table.group_id) {
      setError(
        `Table ${table.table_number} is combined with other tables — split it first`
      );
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
              disabled={fieldsLocked}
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
              disabled={fieldsLocked}
            />
          </label>
          <label className="form-checkbox">
            <input
              type="checkbox"
              checked={form.isFixed}
              onChange={(e) => setForm({ ...form, isFixed: e.target.checked })}
            />
            <span>Fixed table (position, number and capacity are locked)</span>
          </label>
          {fieldsLocked && (
            <p className="modal-hint">
              Uncheck &ldquo;Fixed table&rdquo; and save to unlock this table before
              editing its number or capacity.
            </p>
          )}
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
                <th>Fixed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sortedTables.map((table) => (
                <tr key={table.id}>
                  <td>
                    {table.table_number}
                    {table.combined_table_numbers.length > 1 && (
                      <span className="tables-list-combined">
                        {" "}
                        (combined: {table.combined_table_numbers.join(", ")})
                      </span>
                    )}
                  </td>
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
                  <td>{table.is_fixed ? "🔒" : ""}</td>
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
                  <td colSpan={5} className="tables-list-empty">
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

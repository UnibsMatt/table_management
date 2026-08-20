import type { Table } from "../types";

interface Props {
  table: Table;
  isDragging: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleLock?: (table: Table) => void;
}

function buildTooltip(table: Table): string {
  const isCombined = table.combined_table_numbers.length > 1;
  const lines = [
    isCombined
      ? `Table ${table.combined_table_numbers.join(" + ")} (combined, ${table.effective_capacity} seats)`
      : `Table ${table.table_number} (${table.effective_capacity} seats)`,
  ];

  if (table.status === "OPEN" && table.current_session) {
    lines.push(
      `OPEN — ${table.current_session.number_of_people} / ${table.effective_capacity} people`
    );
    if (table.current_session.reservation_name) {
      lines.push(`Guest: ${table.current_session.reservation_name}`);
    }
    lines.push(
      `Opened at ${new Date(table.current_session.opened_at).toLocaleTimeString()}`
    );
  } else {
    lines.push("CLOSED");
    if (table.reservation) {
      lines.push(`Reserved for: ${table.reservation.reservation_name}`);
      if (table.reservation.party_size) {
        lines.push(`Party size: ${table.reservation.party_size}`);
      }
      if (table.reservation.note) {
        lines.push(`Note: ${table.reservation.note}`);
      }
    }
  }

  if (table.is_fixed) {
    lines.push("Fixed table (locked)");
  }

  return lines.join("\n");
}

export default function TableCard({
  table,
  isDragging,
  selectable,
  selected,
  onToggleLock,
}: Props) {
  const isOpen = table.status === "OPEN";
  const session = table.current_session;
  const isCombined = table.combined_table_numbers.length > 1;
  const displayNumber = isCombined
    ? table.combined_table_numbers.join(" + ")
    : table.table_number;

  return (
    <div
      className={[
        "table-card",
        isOpen ? "table-open" : "table-closed",
        isDragging ? "table-dragging" : "",
        isCombined ? "table-combined" : "",
        selectable ? "table-selectable" : "",
        selected ? "table-selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      title={buildTooltip(table)}
    >
      {onToggleLock && (
        <button
          type="button"
          className={`table-card-lock-btn ${table.is_fixed ? "is-locked" : "is-unlocked"}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLock(table);
          }}
          title={
            table.is_fixed
              ? "Unlock table (allow moving and editing)"
              : "Lock table in place"
          }
        >
          {table.is_fixed ? "🔒" : "🔓"}
        </button>
      )}

      <div className="table-card-number">Table {displayNumber}</div>

      {isOpen && session ? (
        <>
          <div className="table-card-people">
            {session.number_of_people} / {table.effective_capacity} people
          </div>
          {session.reservation_name && (
            <div className="table-card-name">{session.reservation_name}</div>
          )}
        </>
      ) : (
        <div className="table-card-people">{table.effective_capacity} seats</div>
      )}

      {!isOpen && table.reservation && (
        <div className="table-card-reserved">
          Reserved: {table.reservation.reservation_name}
        </div>
      )}

      <div className={`table-card-status ${isOpen ? "status-open" : "status-closed"}`}>
        {isOpen ? "OPEN" : "CLOSED"}
      </div>
    </div>
  );
}

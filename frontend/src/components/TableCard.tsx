import type { Table } from "../types";

interface Props {
  table: Table;
  isDragging: boolean;
}

export default function TableCard({ table, isDragging }: Props) {
  const isOpen = table.status === "OPEN";
  const session = table.current_session;

  return (
    <div
      className={`table-card ${isOpen ? "table-open" : "table-closed"} ${
        isDragging ? "table-dragging" : ""
      }`}
    >
      <div className="table-card-number">Table {table.table_number}</div>

      {isOpen && session ? (
        <>
          <div className="table-card-people">
            {session.number_of_people} / {table.capacity} people
          </div>
          {session.reservation_name && (
            <div className="table-card-name">{session.reservation_name}</div>
          )}
        </>
      ) : (
        <div className="table-card-people">{table.capacity} seats</div>
      )}

      <div className={`table-card-status ${isOpen ? "status-open" : "status-closed"}`}>
        {isOpen ? "OPEN" : "CLOSED"}
      </div>
    </div>
  );
}

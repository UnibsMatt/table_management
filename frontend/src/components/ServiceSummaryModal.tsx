import type { ServiceSummary } from "../types";
import Modal from "./Modal";

interface Props {
  summary: ServiceSummary;
  onClose: () => void;
}

export default function ServiceSummaryModal({ summary, onClose }: Props) {
  const byTable = new Map<string, typeof summary.sessions>();
  for (const s of summary.sessions) {
    const list = byTable.get(s.table_number) ?? [];
    list.push(s);
    byTable.set(s.table_number, list);
  }

  const tableNumbers = Array.from(byTable.keys()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  return (
    <Modal title="Service Summary" onClose={onClose} wide>
      <div className="summary-stats">
        <div className="summary-stat">
          <div className="summary-stat-value">{summary.total_people_served}</div>
          <div className="summary-stat-label">Total people served</div>
        </div>
        <div className="summary-stat">
          <div className="summary-stat-value">{summary.tables_used}</div>
          <div className="summary-stat-label">Tables used</div>
        </div>
        <div className="summary-stat">
          <div className="summary-stat-value">{summary.total_sessions}</div>
          <div className="summary-stat-label">Table sessions</div>
        </div>
        <div className="summary-stat">
          <div className="summary-stat-value">
            {summary.average_people_per_session}
          </div>
          <div className="summary-stat-label">Avg. people / session</div>
        </div>
      </div>

      <div className="summary-tables">
        {tableNumbers.length === 0 && (
          <div className="tables-list-empty">No tables were opened this service.</div>
        )}
        {tableNumbers.map((tableNumber) => {
          const sessions = byTable.get(tableNumber)!;
          const total = sessions.reduce((sum, s) => sum + s.number_of_people, 0);
          return (
            <div key={tableNumber} className="summary-table-block">
              <div className="summary-table-header">
                <span>Table {tableNumber}</span>
                <span>Total: {total} people</span>
              </div>
              {sessions.map((s, idx) => (
                <div key={s.session_id} className="summary-session-row">
                  <span>
                    Session {idx + 1}: {s.number_of_people} people
                    {s.reservation_name ? ` - ${s.reservation_name}` : ""}
                  </span>
                  {!s.closed_at && <span className="badge badge-open">OPEN</span>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

import { useCallback, useEffect, useState } from "react";
import FloorPlan from "./components/FloorPlan";
import ManageTablesModal from "./components/ManageTablesModal";
import OpenTableModal from "./components/OpenTableModal";
import ServiceSummaryModal from "./components/ServiceSummaryModal";
import TableDetailsModal from "./components/TableDetailsModal";
import { api } from "./services/api";
import type { Service, ServiceSummary, Table } from "./types";

type ModalState =
  | { type: "open"; table: Table }
  | { type: "details"; table: Table }
  | { type: "manage" }
  | { type: "summary"; summary: ServiceSummary }
  | null;

export default function App() {
  const [tables, setTables] = useState<Table[]>([]);
  const [service, setService] = useState<Service | null>(null);
  const [lastServiceId, setLastServiceId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  const showBanner = (message: string) => {
    setBanner(message);
    setTimeout(() => setBanner((current) => (current === message ? null : current)), 4000);
  };

  const refreshTables = useCallback(async () => {
    const data = await api.listTables();
    setTables(data);
  }, []);

  const refreshService = useCallback(async () => {
    const data = await api.getCurrentService();
    setService(data);
    if (data) setLastServiceId(data.id);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([refreshTables(), refreshService()]);
      } catch (err) {
        showBanner(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshTables, refreshService]);

  const handleTableClick = (table: Table) => {
    if (table.status === "CLOSED") {
      if (!service) {
        showBanner("No active service. Start a new service to open tables.");
        return;
      }
      setModal({ type: "open", table });
    } else {
      setModal({ type: "details", table });
    }
  };

  const handleTableMove = async (tableId: number, x: number, y: number) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, position_x: x, position_y: y } : t))
    );
    try {
      await api.updateTable(tableId, { position_x: x, position_y: y });
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to move table");
      refreshTables();
    }
  };

  const handleOpenSubmit = async (
    table: Table,
    numberOfPeople: number,
    reservationName: string
  ) => {
    const updated = await api.openTable(table.id, {
      number_of_people: numberOfPeople,
      reservation_name: reservationName || null,
    });
    setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setModal(null);
  };

  const handleCloseTable = async (table: Table) => {
    const updated = await api.closeTable(table.id);
    setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setModal(null);
  };

  const handleAddTable = async (tableNumber: string, capacity: number) => {
    const maxX = tables.reduce((m, t) => Math.max(m, t.position_x), 0);
    await api.createTable({
      table_number: tableNumber,
      capacity,
      position_x: tables.length === 0 ? 50 : Math.min(90, maxX + 15),
      position_y: 30,
    });
    await refreshTables();
  };

  const handleUpdateTable = async (
    id: number,
    tableNumber: string,
    capacity: number
  ) => {
    await api.updateTable(id, { table_number: tableNumber, capacity });
    await refreshTables();
  };

  const handleDeleteTable = async (id: number) => {
    await api.deleteTable(id);
    await refreshTables();
  };

  const handleStartService = async () => {
    try {
      const newService = await api.startService();
      setService(newService);
      setLastServiceId(newService.id);
      await refreshTables();
      showBanner("New service started.");
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to start service");
    }
  };

  const handleEndService = async () => {
    if (!service) return;
    if (!window.confirm("End the current service? Any open tables will be closed.")) {
      return;
    }
    try {
      const ended = await api.endService();
      const summary = await api.getServiceSummary(ended.id);
      await Promise.all([refreshTables(), refreshService()]);
      setModal({ type: "summary", summary });
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to end service");
    }
  };

  const handleShowSummary = async () => {
    const id = service?.id ?? lastServiceId;
    if (!id) {
      showBanner("No service data yet.");
      return;
    }
    try {
      const summary = await api.getServiceSummary(id);
      setModal({ type: "summary", summary });
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to load summary");
    }
  };

  if (loading) {
    return <div className="loading-screen">Loading restaurant floor...</div>;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Restaurant Table Manager</h1>
        <div className="app-header-service">
          {service ? (
            <>
              <span className="service-badge service-badge-active">
                Service active since{" "}
                {new Date(service.started_at).toLocaleTimeString()}
              </span>
              <button className="btn btn-secondary" onClick={handleEndService}>
                End Service
              </button>
            </>
          ) : (
            <>
              <span className="service-badge service-badge-inactive">
                No active service
              </span>
              <button className="btn btn-primary" onClick={handleStartService}>
                Start New Service
              </button>
            </>
          )}
        </div>
      </header>

      {banner && <div className="app-banner">{banner}</div>}

      <main className="app-floor">
        <FloorPlan
          tables={tables}
          onTableClick={handleTableClick}
          onTableMove={handleTableMove}
        />
      </main>

      <footer className="app-toolbar">
        <button className="btn btn-secondary" onClick={() => setModal({ type: "manage" })}>
          Manage Tables
        </button>
        <button className="btn btn-secondary" onClick={handleShowSummary}>
          Service Summary
        </button>
      </footer>

      {modal?.type === "open" && (
        <OpenTableModal
          table={modal.table}
          onClose={() => setModal(null)}
          onSubmit={(people, name) => handleOpenSubmit(modal.table, people, name)}
        />
      )}

      {modal?.type === "details" && (
        <TableDetailsModal
          table={modal.table}
          onClose={() => setModal(null)}
          onCloseTable={() => handleCloseTable(modal.table)}
        />
      )}

      {modal?.type === "manage" && (
        <ManageTablesModal
          tables={tables}
          onClose={() => setModal(null)}
          onAdd={handleAddTable}
          onUpdate={handleUpdateTable}
          onDelete={handleDeleteTable}
        />
      )}

      {modal?.type === "summary" && (
        <ServiceSummaryModal summary={modal.summary} onClose={() => setModal(null)} />
      )}
    </div>
  );
}

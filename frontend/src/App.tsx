import { useCallback, useEffect, useState } from "react";
import BackgroundUploadModal from "./components/BackgroundUploadModal";
import FloorPlan from "./components/FloorPlan";
import ManageTablesModal from "./components/ManageTablesModal";
import ServiceSummaryModal from "./components/ServiceSummaryModal";
import TableActionModal from "./components/TableActionModal";
import TableDetailsModal from "./components/TableDetailsModal";
import { API_BASE, api } from "./services/api";
import type { Service, ServiceSummary, Table } from "./types";

type ModalState =
  | { type: "action"; table: Table }
  | { type: "details"; table: Table }
  | { type: "manage" }
  | { type: "summary"; summary: ServiceSummary }
  | { type: "background" }
  | null;

export default function App() {
  const [tables, setTables] = useState<Table[]>([]);
  const [service, setService] = useState<Service | null>(null);
  const [lastServiceId, setLastServiceId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  const [hasBackground, setHasBackground] = useState(false);
  const [backgroundVersion, setBackgroundVersion] = useState(0);

  const [combineMode, setCombineMode] = useState(false);
  const [selectedForCombine, setSelectedForCombine] = useState<number[]>([]);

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

  const refreshBackground = useCallback(async () => {
    const exists = await api.checkBackgroundExists();
    setHasBackground(exists);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([refreshTables(), refreshService(), refreshBackground()]);
      } catch (err) {
        showBanner(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshTables, refreshService, refreshBackground]);

  const handleTableClick = (table: Table) => {
    if (table.status === "CLOSED") {
      setModal({ type: "action", table });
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

  const handleToggleLock = async (table: Table) => {
    try {
      await api.updateTable(table.id, { is_fixed: !table.is_fixed });
      await refreshTables();
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to update table");
    }
  };

  const handleOpenSubmit = async (
    table: Table,
    numberOfPeople: number,
    reservationName: string
  ) => {
    await api.openTable(table.id, {
      number_of_people: numberOfPeople,
      reservation_name: reservationName || null,
    });
    // A combined table's siblings change status too, so re-fetch the full
    // list rather than patching just the table that was clicked.
    await refreshTables();
    setModal(null);
  };

  const handleCloseTable = async (table: Table) => {
    await api.closeTable(table.id);
    await refreshTables();
    setModal(null);
  };

  const handleReserveSubmit = async (
    table: Table,
    name: string,
    partySize: number | null,
    note: string
  ) => {
    await api.reserveTable(table.id, {
      reservation_name: name,
      party_size: partySize,
      note: note || null,
    });
    await refreshTables();
    setModal(null);
  };

  const handleCancelReservation = async (table: Table) => {
    await api.cancelReservation(table.id);
    await refreshTables();
    setModal(null);
  };

  const handleSplitFromModal = async (table: Table) => {
    const updated = await api.splitTable(table.id);
    await refreshTables();
    setModal(null);
    showBanner(`Tables ${updated.map((t) => t.table_number).join(", ")} split apart.`);
  };

  const handleAddTable = async (
    tableNumber: string,
    capacity: number,
    isFixed: boolean
  ) => {
    const maxX = tables.reduce((m, t) => Math.max(m, t.position_x), 0);
    await api.createTable({
      table_number: tableNumber,
      capacity,
      position_x: tables.length === 0 ? 50 : Math.min(90, maxX + 15),
      position_y: 30,
      is_fixed: isFixed,
    });
    await refreshTables();
  };

  const handleUpdateTable = async (
    id: number,
    tableNumber: string,
    capacity: number,
    isFixed: boolean
  ) => {
    await api.updateTable(id, {
      table_number: tableNumber,
      capacity,
      is_fixed: isFixed,
    });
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

  // Combine tables
  const startCombineMode = () => {
    setCombineMode(true);
    setSelectedForCombine([]);
  };

  const cancelCombineMode = () => {
    setCombineMode(false);
    setSelectedForCombine([]);
  };

  const handleToggleSelect = (table: Table) => {
    setSelectedForCombine((prev) =>
      prev.includes(table.id)
        ? prev.filter((id) => id !== table.id)
        : [...prev, table.id]
    );
  };

  const handleConfirmCombine = async () => {
    if (selectedForCombine.length < 2) {
      showBanner("Select at least 2 tables to combine");
      return;
    }
    try {
      const updated = await api.mergeTables(selectedForCombine);
      await refreshTables();
      cancelCombineMode();
      showBanner(
        `Tables ${updated.map((t) => t.table_number).join(", ")} combined.`
      );
    } catch (err) {
      showBanner(err instanceof Error ? err.message : "Failed to combine tables");
    }
  };

  // Background image
  const handleUploadBackground = async (file: File) => {
    await api.uploadBackground(file);
    setBackgroundVersion((v) => v + 1);
    await refreshBackground();
  };

  const handleRemoveBackground = async () => {
    await api.deleteBackground();
    setBackgroundVersion((v) => v + 1);
    await refreshBackground();
  };

  const backgroundUrl = hasBackground
    ? `${API_BASE}/api/floor-plan/background?v=${backgroundVersion}`
    : null;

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
          backgroundUrl={backgroundUrl}
          combineMode={combineMode}
          selectedIds={selectedForCombine}
          onToggleSelect={handleToggleSelect}
          onToggleLock={handleToggleLock}
        />
      </main>

      <footer className="app-toolbar">
        {combineMode ? (
          <>
            <span className="combine-hint">
              Select 2+ closed tables to combine ({selectedForCombine.length} selected)
            </span>
            <button className="btn btn-secondary" onClick={cancelCombineMode}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleConfirmCombine}>
              Combine Selected
            </button>
          </>
        ) : (
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setModal({ type: "manage" })}
            >
              Manage Tables
            </button>
            <button className="btn btn-secondary" onClick={startCombineMode}>
              Combine Tables
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setModal({ type: "background" })}
            >
              Floor Background
            </button>
            <button className="btn btn-secondary" onClick={handleShowSummary}>
              Service Summary
            </button>
          </>
        )}
      </footer>

      {modal?.type === "action" && (
        <TableActionModal
          table={modal.table}
          onClose={() => setModal(null)}
          onOpen={(people, name) => handleOpenSubmit(modal.table, people, name)}
          onReserve={(name, partySize, note) =>
            handleReserveSubmit(modal.table, name, partySize, note)
          }
          onCancelReservation={() => handleCancelReservation(modal.table)}
          onSplit={() => handleSplitFromModal(modal.table)}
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

      {modal?.type === "background" && (
        <BackgroundUploadModal
          currentUrl={backgroundUrl}
          onClose={() => setModal(null)}
          onUpload={handleUploadBackground}
          onRemove={handleRemoveBackground}
        />
      )}
    </div>
  );
}

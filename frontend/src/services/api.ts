import type { Service, ServiceSummary, Table } from "../types";

export const API_BASE =
  import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000`;

export class ApiError extends Error {}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const isFormData = options?.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    headers: isFormData ? undefined : { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore
    }
    throw new ApiError(detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export const api = {
  // Tables
  listTables: () => request<Table[]>("/api/tables"),

  createTable: (data: {
    table_number: string;
    capacity: number;
    position_x?: number;
    position_y?: number;
    is_fixed?: boolean;
  }) =>
    request<Table>("/api/tables", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateTable: (
    id: number,
    data: Partial<{
      table_number: string;
      capacity: number;
      position_x: number;
      position_y: number;
      is_fixed: boolean;
    }>
  ) =>
    request<Table>(`/api/tables/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteTable: (id: number) =>
    request<{ ok: boolean }>(`/api/tables/${id}`, { method: "DELETE" }),

  openTable: (
    id: number,
    data: { number_of_people: number; reservation_name?: string | null }
  ) =>
    request<Table>(`/api/tables/${id}/open`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  closeTable: (id: number) =>
    request<Table>(`/api/tables/${id}/close`, { method: "POST" }),

  // Reservations (never change table status)
  reserveTable: (
    id: number,
    data: { reservation_name: string; party_size?: number | null; note?: string | null }
  ) =>
    request<Table>(`/api/tables/${id}/reserve`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  cancelReservation: (id: number) =>
    request<Table>(`/api/tables/${id}/reserve`, { method: "DELETE" }),

  // Combining tables
  mergeTables: (tableIds: number[]) =>
    request<Table[]>(`/api/tables/merge`, {
      method: "POST",
      body: JSON.stringify({ table_ids: tableIds }),
    }),

  splitTable: (id: number) =>
    request<Table[]>(`/api/tables/${id}/split`, { method: "POST" }),

  // Floor plan background
  uploadBackground: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ ok: boolean }>(`/api/floor-plan/background`, {
      method: "POST",
      body: form,
    });
  },

  deleteBackground: () =>
    request<{ ok: boolean }>(`/api/floor-plan/background`, { method: "DELETE" }),

  checkBackgroundExists: async () => {
    const res = await fetch(`${API_BASE}/api/floor-plan/background`, {
      cache: "no-store",
    });
    return res.ok;
  },

  // Service
  getCurrentService: () => request<Service | null>("/api/service/current"),

  startService: () =>
    request<Service>("/api/service/start", { method: "POST" }),

  endService: () => request<Service>("/api/service/end", { method: "POST" }),

  getServiceSummary: (serviceId: number) =>
    request<ServiceSummary>(`/api/service/${serviceId}/summary`),
};

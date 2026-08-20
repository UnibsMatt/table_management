export type TableStatus = "OPEN" | "CLOSED";

export interface TableSession {
  id: number;
  number_of_people: number;
  reservation_name?: string | null;
  opened_at: string;
  closed_at?: string | null;
}

export interface Reservation {
  reservation_name: string;
  party_size?: number | null;
  note?: string | null;
  reserved_at: string;
}

export interface Table {
  id: number;
  table_number: string;
  capacity: number;
  position_x: number;
  position_y: number;
  status: TableStatus;
  is_fixed: boolean;
  group_id?: number | null;
  effective_capacity: number;
  combined_table_numbers: string[];
  current_session?: TableSession | null;
  reservation?: Reservation | null;
}

export interface Service {
  id: number;
  started_at: string;
  ended_at?: string | null;
}

export interface TableSessionSummary {
  session_id: number;
  table_id: number;
  table_number: string;
  number_of_people: number;
  reservation_name?: string | null;
  opened_at: string;
  closed_at?: string | null;
}

export interface ServiceSummary {
  service_id: number;
  started_at: string;
  ended_at?: string | null;
  total_people_served: number;
  total_sessions: number;
  tables_used: number;
  average_people_per_session: number;
  sessions: TableSessionSummary[];
}

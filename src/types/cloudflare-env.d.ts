export interface D1Meta {
  last_row_id?: number;
  changes?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

export interface SimorghEnv {
  DB: D1Database;
  NEXT_PUBLIC_CLUB_NAME?: string;
  NEXT_PUBLIC_APP_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CLUB_CHAT_ID?: string;
  TELEGRAM_ADMIN_IDS?: string;
  ALLOW_DEMO_AUTH?: string;
}

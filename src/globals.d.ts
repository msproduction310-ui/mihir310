export {};

declare global {
  interface Window {
    SITE?: Record<string, string>;
    PROJECTS?: Array<Record<string, unknown>>;
    SUPABASE_CONFIG?: { url?: string; publishableKey?: string; anonKey?: string };
    MS?: Record<string, unknown>;
    MSUI?: Record<string, unknown>;
    AdminAPI?: Record<string, unknown>;
  }
}

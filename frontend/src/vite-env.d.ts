/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SOURCE_HOST?: string;
  readonly VITE_THERMAL_THRESHOLD_C?: string;
  readonly VITE_AI_TRIGGER_TEMP_C?: string;
  readonly VITE_POLL_INTERVAL_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

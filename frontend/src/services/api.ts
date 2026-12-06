import type { DashboardSnapshot, ThermalDiagnosis } from '../types/sentinel';
import { normalizeDashboardResponse, normalizeExplainTemperature } from './normalizer';

const DEFAULT_BASE_URL = import.meta.env.PROD
  ? 'https://sentinel-db.local:8443'
  : 'http://127.0.0.1:8000';

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
  sourceHost: import.meta.env.VITE_SOURCE_HOST || 'debian-vitalsync',
  thresholdC: Number(import.meta.env.VITE_THERMAL_THRESHOLD_C || 45.0),
  aiTriggerTempC: Number(import.meta.env.VITE_AI_TRIGGER_TEMP_C || 42.0),
  pollIntervalMs: Number(import.meta.env.VITE_POLL_INTERVAL_MS || 3000),
} as const;

async function fetchJsonWithTimeout(url: string, timeoutMs = 2400): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchDashboardStatus(prevTempC?: number): Promise<DashboardSnapshot> {
  const params = new URLSearchParams({
    source_host: API_CONFIG.sourceHost,
    threshold_c: String(API_CONFIG.thresholdC),
  });
  const url = `${API_CONFIG.baseUrl}/api/v1/dashboard/status?${params.toString()}`;
  const raw = await fetchJsonWithTimeout(url, 2400);
  return normalizeDashboardResponse(raw, API_CONFIG.sourceHost, prevTempC);
}

export async function fetchExplainTemperature(
  temperatureC: number,
  currentDiagnosis: ThermalDiagnosis,
  sourceHost = API_CONFIG.sourceHost
): Promise<ThermalDiagnosis> {
  const params = new URLSearchParams({
    temperature_c: temperatureC.toFixed(1),
    threshold_c: String(API_CONFIG.thresholdC),
    source_host: sourceHost,
  });
  const url = `${API_CONFIG.baseUrl}/api/v1/ai/explain-temperature?${params.toString()}`;
  const raw = await fetchJsonWithTimeout(url, 2600);
  return normalizeExplainTemperature(raw, currentDiagnosis);
}

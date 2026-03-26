/**
 * API helper functions for BeeMonitor backend
 * Base URL configurable via VITE_API_BASE_URL env variable
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Get all hives
 */
export async function fetchHives() {
  return apiFetch('/api/hives');
}

/**
 * Get latest data for a hive
 */
export async function fetchLatestData(hiveId) {
  return apiFetch(`/api/hives/${hiveId}/latest`);
}

/**
 * Get historical data for a hive within a date range
 */
export async function fetchHistoricalData(hiveId, from, to) {
  const params = new URLSearchParams();
  if (from) params.set('from', from instanceof Date ? from.toISOString() : from);
  if (to) params.set('to', to instanceof Date ? to.toISOString() : to);
  return apiFetch(`/api/hives/${hiveId}/data?${params.toString()}`);
}

/**
 * Get daily aggregated data for a hive
 */
export async function fetchDailyData(hiveId, days = 7) {
  return apiFetch(`/api/hives/${hiveId}/daily?days=${days}`);
}

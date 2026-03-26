import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchHives, fetchLatestData, fetchHistoricalData, fetchDailyData } from '@/utils/api';
import {
  getMockLatest,
  getMockHives,
  getMockHistoricalData,
  getMockDailyData,
  getMockWeightDelta,
  getMockData,
} from '@/utils/mockData';

/**
 * Generic hook that tries API first, falls back to mock data
 */
function useApiWithFallback(apiFn, mockFn, deps = [], pollInterval = null) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingMock, setUsingMock] = useState(false);
  const intervalRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const result = await apiFn();
      setData(result);
      setUsingMock(false);
      setError(null);
    } catch (err) {
      // Fallback to mock data
      console.warn('API unavailable, using mock data:', err.message);
      try {
        const mockResult = mockFn();
        setData(mockResult);
        setUsingMock(true);
        setError(null);
      } catch (mockErr) {
        setError(mockErr.message);
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    fetchData();

    if (pollInterval) {
      intervalRef.current = setInterval(fetchData, pollInterval);
      return () => clearInterval(intervalRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, pollInterval]);

  return { data, loading, error, usingMock, refetch: fetchData };
}

/**
 * Poll latest data for a hive every 30 seconds
 */
export function useLatestData(hiveId = 'hive01') {
  return useApiWithFallback(
    () => fetchLatestData(hiveId),
    () => getMockLatest(),
    [hiveId],
    30000
  );
}

/**
 * Get historical data for a date range
 */
export function useHistoricalData(hiveId = 'hive01', from, to) {
  return useApiWithFallback(
    () => fetchHistoricalData(hiveId, from, to),
    () => {
      if (from && to) {
        return getMockHistoricalData(from, to);
      }
      return getMockData();
    },
    [hiveId, from?.toString(), to?.toString()]
  );
}

/**
 * Get daily aggregated data
 */
export function useDailyData(hiveId = 'hive01', days = 7) {
  return useApiWithFallback(
    () => fetchDailyData(hiveId, days),
    () => getMockDailyData(days),
    [hiveId, days]
  );
}

/**
 * Get weight delta data
 */
export function useWeightDelta(hiveId = 'hive01', days = 7) {
  return useApiWithFallback(
    () => fetchDailyData(hiveId, days), // API would provide this
    () => getMockWeightDelta(days),
    [hiveId, days]
  );
}

/**
 * Get all hives
 */
export function useHives() {
  return useApiWithFallback(
    () => fetchHives(),
    () => getMockHives(),
    []
  );
}

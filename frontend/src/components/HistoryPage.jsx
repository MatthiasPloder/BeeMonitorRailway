import { useState, useMemo, useCallback } from 'react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Download,
  Calendar,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Thermometer,
  AlertCircle,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  Brush,
  Legend,
} from 'recharts';
import { useHistoricalData } from '@/hooks/useApi';

const PAGE_SIZE = 50;

/* ─── Custom Tooltip ─── */
function HistoryTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-lg shadow-lg px-3 py-2.5 text-xs">
      <p className="font-medium text-bee-text mb-1.5">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-bee-muted">{entry.name}:</span>
          <span className="font-semibold text-bee-text tabular-nums">
            {typeof entry.value === 'number' ? entry.value.toFixed(2) : entry.value}
            {entry.name.includes('Temperatur') || entry.name.includes('Temp') ? '°C' : ''}
            {entry.name.includes('Gewicht') ? ' kg' : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ─── Date Input ─── */
function DateInput({ label, value, onChange, max }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-bee-muted">{label}</label>
      <div className="relative">
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          max={max}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white text-bee-text
                     focus:outline-none focus:ring-2 focus:ring-bee-green/20 focus:border-bee-green
                     transition-colors duration-200"
        />
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const today = format(new Date(), 'yyyy-MM-dd');
  const weekAgo = format(subDays(new Date(), 7), 'yyyy-MM-dd');

  const [fromDate, setFromDate] = useState(weekAgo);
  const [toDate, setToDate] = useState(today);
  const [showTemperature, setShowTemperature] = useState(false);
  const [tablePage, setTablePage] = useState(0);

  const fromTs = useMemo(() => startOfDay(new Date(fromDate)), [fromDate]);
  const toTs = useMemo(() => endOfDay(new Date(toDate)), [toDate]);

  const { data, loading, usingMock } = useHistoricalData('hive01', fromTs, toTs);

  // Downsample data for chart (one point per hour for readability)
  const chartData = useMemo(() => {
    if (!data || !data.length) return [];

    // Group by hour and average
    const byHour = {};
    data.forEach((d) => {
      const date = new Date(d.timestamp * 1000);
      const hourKey = format(date, 'yyyy-MM-dd HH:00');
      if (!byHour[hourKey]) byHour[hourKey] = [];
      byHour[hourKey].push(d);
    });

    return Object.entries(byHour).map(([hourKey, readings]) => {
      const avg = (arr, key) => arr.reduce((s, r) => s + r[key], 0) / arr.length;
      return {
        time: hourKey,
        label: format(new Date(hourKey), 'dd.MM. HH:mm'),
        weight: Math.round(avg(readings, 'weight') * 100) / 100,
        temp_inside: Math.round(avg(readings, 'temp_inside') * 10) / 10,
        temp_outside: Math.round(avg(readings, 'temp_outside') * 10) / 10,
        battery_pct: Math.round(avg(readings, 'battery_pct')),
      };
    });
  }, [data]);

  // Paginated table data
  const tableData = useMemo(() => {
    if (!data) return { items: [], total: 0, pages: 0 };
    const total = data.length;
    const pages = Math.ceil(total / PAGE_SIZE);
    const start = tablePage * PAGE_SIZE;
    const items = data.slice(start, start + PAGE_SIZE);
    return { items, total, pages };
  }, [data, tablePage]);

  // CSV Export
  const exportCSV = useCallback(() => {
    if (!data || !data.length) return;

    const headers = ['Zeitstempel', 'Datum', 'Gewicht (kg)', 'Temperatur innen (°C)', 'Temperatur außen (°C)', 'Batterie (%)', 'Batterie (V)'];
    const rows = data.map((d) => [
      d.timestamp,
      format(new Date(d.timestamp * 1000), 'dd.MM.yyyy HH:mm:ss'),
      d.weight.toFixed(3),
      d.temp_inside.toFixed(1),
      d.temp_outside.toFixed(1),
      d.battery_pct,
      d.battery.toFixed(2),
    ]);

    const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `beemonitor_${fromDate}_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data, fromDate, toDate]);

  // Quick date range buttons
  const setRange = (days) => {
    setToDate(today);
    setFromDate(format(subDays(new Date(), days), 'yyyy-MM-dd'));
    setTablePage(0);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-bee-text">Verlauf</h2>
          <p className="text-sm text-bee-muted">Historische Daten und Analyse</p>
        </div>
        {usingMock && (
          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1.5 rounded-lg text-xs font-medium">
            <AlertCircle size={13} />
            Demo-Daten
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <DateInput label="Von" value={fromDate} onChange={(v) => { setFromDate(v); setTablePage(0); }} max={toDate} />
          <DateInput label="Bis" value={toDate} onChange={(v) => { setToDate(v); setTablePage(0); }} max={today} />

          {/* Quick range buttons */}
          <div className="flex gap-2">
            {[
              { label: '24h', days: 1 },
              { label: '7 Tage', days: 7 },
              { label: '14 Tage', days: 14 },
              { label: '30 Tage', days: 30 },
            ].map((r) => (
              <button
                key={r.days}
                onClick={() => setRange(r.days)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-gray-200
                           hover:bg-bee-green-pale hover:border-bee-green-lighter hover:text-bee-green-dark
                           transition-colors duration-200 text-bee-muted"
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Temperature toggle */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showTemperature}
              onChange={(e) => setShowTemperature(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-bee-green-dark focus:ring-bee-green-dark"
            />
            <span className="text-xs font-medium text-bee-muted flex items-center gap-1">
              <Thermometer size={13} />
              Temperatur einblenden
            </span>
          </label>

          {/* Export */}
          <button
            onClick={exportCSV}
            disabled={!data?.length}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg
                       bg-bee-green-dark text-white hover:bg-bee-green
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-colors duration-200 ml-auto"
          >
            <Download size={14} />
            CSV Export
          </button>
        </div>
      </div>

      {/* Main Weight Chart with Zoom (Brush) */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-bee-text">Gewichtsverlauf</h3>
            <p className="text-xs text-bee-muted mt-0.5">
              {data ? `${data.length} Messpunkte` : 'Lade Daten...'} &middot; Ziehe den Bereich unten zum Zoomen
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-72 flex items-center justify-center">
            <div className="skeleton h-full w-full rounded-lg" />
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-sm text-bee-muted">
            Keine Daten für den gewählten Zeitraum
          </div>
        ) : (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 30 }}>
                <defs>
                  <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2d6a4f" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2d6a4f" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#6b7280' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  yAxisId="weight"
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                  domain={['auto', 'auto']}
                />
                {showTemperature && (
                  <YAxis
                    yAxisId="temp"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#6b7280' }}
                    axisLine={false}
                    tickLine={false}
                    unit="°C"
                  />
                )}
                <Tooltip content={<HistoryTooltip />} />
                <Area
                  yAxisId="weight"
                  type="monotone"
                  dataKey="weight"
                  name="Gewicht"
                  stroke="#2d6a4f"
                  strokeWidth={2}
                  fill="url(#weightFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                />
                {showTemperature && (
                  <>
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp_inside"
                      name="Temperatur innen"
                      stroke="#ef4444"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="4 2"
                    />
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp_outside"
                      name="Temperatur außen"
                      stroke="#3b82f6"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="4 2"
                    />
                  </>
                )}
                <Brush
                  dataKey="label"
                  height={25}
                  stroke="#40916c"
                  fill="#f8f9fa"
                  tickFormatter={() => ''}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        {showTemperature && (
          <div className="flex items-center gap-4 mt-2 justify-center">
            <div className="flex items-center gap-1.5 text-xs text-bee-muted">
              <div className="w-4 h-0.5 rounded bg-bee-green-dark" />
              Gewicht
            </div>
            <div className="flex items-center gap-1.5 text-xs text-bee-muted">
              <div className="w-4 h-0.5 rounded bg-red-500 border-dashed" style={{ borderTop: '2px dashed #ef4444', height: 0 }} />
              Temp. innen
            </div>
            <div className="flex items-center gap-1.5 text-xs text-bee-muted">
              <div className="w-4 h-0.5 rounded bg-blue-500" style={{ borderTop: '2px dashed #3b82f6', height: 0 }} />
              Temp. außen
            </div>
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-bee-text">Rohdaten</h3>
            <p className="text-xs text-bee-muted mt-0.5">
              {tableData.total} Messwerte gesamt
            </p>
          </div>

          {/* Pagination */}
          {tableData.pages > 1 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTablePage(Math.max(0, tablePage - 1))}
                disabled={tablePage === 0}
                className="p-1.5 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs text-bee-muted tabular-nums">
                Seite {tablePage + 1} / {tableData.pages}
              </span>
              <button
                onClick={() => setTablePage(Math.min(tableData.pages - 1, tablePage + 1))}
                disabled={tablePage >= tableData.pages - 1}
                className="p-1.5 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-4 py-3 text-xs font-medium text-bee-muted uppercase tracking-wider">Zeitpunkt</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-bee-muted uppercase tracking-wider">Gewicht</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-bee-muted uppercase tracking-wider">Temp. innen</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-bee-muted uppercase tracking-wider">Temp. außen</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-bee-muted uppercase tracking-wider">Batterie</th>
              </tr>
            </thead>
            <tbody>
              {tableData.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-sm text-bee-muted">
                    Keine Daten verfügbar
                  </td>
                </tr>
              ) : (
                tableData.items.map((row, i) => (
                  <tr
                    key={row.timestamp}
                    className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="px-4 py-2.5 text-xs text-bee-text">
                      {format(new Date(row.timestamp * 1000), 'dd.MM.yyyy HH:mm:ss')}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-right font-medium text-bee-text tabular-nums">
                      {row.weight.toFixed(3)} kg
                    </td>
                    <td className="px-4 py-2.5 text-xs text-right tabular-nums text-bee-text">
                      {row.temp_inside.toFixed(1)}°C
                    </td>
                    <td className="px-4 py-2.5 text-xs text-right tabular-nums text-bee-text">
                      {row.temp_outside.toFixed(1)}°C
                    </td>
                    <td className="px-4 py-2.5 text-xs text-right tabular-nums">
                      <span className={
                        row.battery_pct > 60 ? 'text-green-600' :
                        row.battery_pct > 30 ? 'text-amber-600' : 'text-red-600'
                      }>
                        {row.battery_pct}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

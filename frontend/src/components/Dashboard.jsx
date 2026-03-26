import { useMemo } from 'react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Weight,
  Thermometer,
  ThermometerSun,
  Battery,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  ReferenceLine,
  Cell,
} from 'recharts';
import { useLatestData, useDailyData, useWeightDelta, useHives } from '@/hooks/useApi';
import BatteryIndicator, { BatteryBadge } from './BatteryIndicator';
import HiveCard from './HiveCard';

/* ─── KPI Card ─── */
function KpiCard({ icon: Icon, iconColor, label, value, unit, subtitle, large, children }) {
  return (
    <div
      className={`bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow duration-300 ${
        large ? 'col-span-1 sm:col-span-2 lg:col-span-1' : ''
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${iconColor}15` }}
        >
          <Icon size={18} style={{ color: iconColor }} strokeWidth={2} />
        </div>
        {children}
      </div>
      <p className="text-xs text-bee-muted font-medium uppercase tracking-wide mt-3 mb-1">
        {label}
      </p>
      <div className="flex items-baseline gap-1.5">
        <span className={`font-bold text-bee-text tabular-nums ${large ? 'text-3xl' : 'text-2xl'}`}>
          {value}
        </span>
        {unit && <span className="text-sm text-bee-muted font-medium">{unit}</span>}
      </div>
      {subtitle && <p className="text-xs text-bee-muted mt-1">{subtitle}</p>}
    </div>
  );
}

/* ─── Chart Card wrapper ─── */
function ChartCard({ title, subtitle, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-bee-text">{title}</h3>
        {subtitle && <p className="text-xs text-bee-muted mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

/* ─── Custom Tooltip ─── */
function CustomTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-lg shadow-lg px-3 py-2.5 text-xs">
      <p className="font-medium text-bee-text mb-1.5">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-bee-muted">{entry.name}:</span>
          <span className="font-semibold text-bee-text tabular-nums">
            {formatter ? formatter(entry.value, entry.name) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ─── Loading Skeleton ─── */
function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="skeleton w-9 h-9 rounded-lg mb-3" />
            <div className="skeleton h-3 w-20 mb-2" />
            <div className="skeleton h-7 w-24" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="skeleton h-4 w-32 mb-4" />
            <div className="skeleton h-48 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Main Dashboard ─── */
export default function Dashboard() {
  const { data: latest, loading: latestLoading, usingMock } = useLatestData();
  const { data: daily, loading: dailyLoading } = useDailyData('hive01', 7);
  const { data: weightDelta, loading: deltaLoading } = useWeightDelta('hive01', 7);
  const { data: hives } = useHives();

  // Format daily data for charts
  const chartData = useMemo(() => {
    if (!daily) return [];
    return daily.map((d) => ({
      ...d,
      dateLabel: format(new Date(d.date), 'dd. MMM', { locale: de }),
      dateShort: format(new Date(d.date), 'dd.MM.'),
    }));
  }, [daily]);

  const deltaData = useMemo(() => {
    if (!weightDelta) return [];
    return weightDelta.map((d) => ({
      ...d,
      dateLabel: format(new Date(d.date), 'dd. MMM', { locale: de }),
      fill: d.delta >= 0 ? '#40916c' : '#ef4444',
    }));
  }, [weightDelta]);

  // Weight trend
  const weightTrend = useMemo(() => {
    if (!daily || daily.length < 2) return null;
    const diff = daily[daily.length - 1].weight_avg - daily[daily.length - 2].weight_avg;
    return diff;
  }, [daily]);

  if (latestLoading && dailyLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-bee-text">Dashboard</h2>
          <p className="text-sm text-bee-muted">Echtzeitdaten deiner Bienenstöcke</p>
        </div>
        {usingMock && (
          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1.5 rounded-lg text-xs font-medium">
            <AlertCircle size={13} />
            Demo-Daten (API nicht erreichbar)
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={Weight}
          iconColor="#2d6a4f"
          label="Gewicht"
          value={latest ? latest.weight.toFixed(1) : '—'}
          unit="kg"
          large
          subtitle={
            weightTrend !== null
              ? `${weightTrend >= 0 ? '+' : ''}${weightTrend.toFixed(2)} kg/Tag`
              : undefined
          }
        >
          {weightTrend !== null && (
            <div className={`flex items-center gap-0.5 ${weightTrend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              {weightTrend >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              <span className="text-xs font-semibold tabular-nums">
                {weightTrend >= 0 ? '+' : ''}{weightTrend.toFixed(2)}
              </span>
            </div>
          )}
        </KpiCard>

        <KpiCard
          icon={Thermometer}
          iconColor="#ef4444"
          label="Temperatur innen"
          value={latest ? latest.temp_inside.toFixed(1) : '—'}
          unit="°C"
          subtitle="Brutnest optimal: 34-36°C"
        />

        <KpiCard
          icon={ThermometerSun}
          iconColor="#3b82f6"
          label="Temperatur außen"
          value={latest ? latest.temp_outside.toFixed(1) : '—'}
          unit="°C"
        />

        <KpiCard
          icon={Battery}
          iconColor={
            latest
              ? latest.battery_pct > 60
                ? '#22c55e'
                : latest.battery_pct > 30
                  ? '#f59e0b'
                  : '#ef4444'
              : '#6b7280'
          }
          label="Batterie"
          value={latest ? latest.battery_pct : '—'}
          unit="%"
        >
          {latest && <BatteryBadge level={latest.battery_pct} />}
        </KpiCard>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weight Chart */}
        <ChartCard
          title="Gewichtsverlauf"
          subtitle="Letzte 7 Tage"
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2d6a4f" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2d6a4f" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  content={
                    <CustomTooltip
                      formatter={(val, name) =>
                        name === 'Gewicht' ? `${val.toFixed(2)} kg` : val
                      }
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="weight_avg"
                  name="Gewicht"
                  stroke="#2d6a4f"
                  strokeWidth={2.5}
                  fill="url(#weightGradient)"
                  dot={{ r: 3, fill: '#2d6a4f', strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Temperature Chart */}
        <ChartCard
          title="Temperaturverlauf"
          subtitle="Innen- & Außentemperatur"
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  axisLine={false}
                  tickLine={false}
                  unit="°C"
                />
                <Tooltip
                  content={
                    <CustomTooltip
                      formatter={(val) => `${val.toFixed(1)}°C`}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="temp_inside_avg"
                  name="Innen"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#ef4444', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="temp_outside_avg"
                  name="Außen"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-3 justify-center">
            <div className="flex items-center gap-1.5 text-xs text-bee-muted">
              <div className="w-3 h-0.5 rounded bg-red-500" />
              Temperatur innen
            </div>
            <div className="flex items-center gap-1.5 text-xs text-bee-muted">
              <div className="w-3 h-0.5 rounded bg-blue-500" />
              Temperatur außen
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Weight Delta Chart - Full Width */}
      <ChartCard
        title="Tagesverlauf Gewichtsänderung"
        subtitle="Tägliche Gewichtsveränderung in kg (grün = Zunahme, rot = Abnahme)"
      >
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deltaData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={{ stroke: '#e5e7eb' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
                unit=" kg"
              />
              <Tooltip
                content={
                  <CustomTooltip
                    formatter={(val) => `${val >= 0 ? '+' : ''}${val.toFixed(2)} kg`}
                  />
                }
              />
              <ReferenceLine y={0} stroke="#9ca3af" strokeDasharray="3 3" />
              <Bar dataKey="delta" name="Gewichtsänderung" radius={[4, 4, 0, 0]}>
                {deltaData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Hive Cards */}
      {hives && hives.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-bee-text mb-3">Bienenstöcke</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {hives.map((hive) => (
              <HiveCard key={hive.id} hive={hive} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

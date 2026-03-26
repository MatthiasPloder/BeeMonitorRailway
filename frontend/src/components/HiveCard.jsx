import { formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale';
import { TrendingUp, TrendingDown, Minus, Thermometer, Weight, MapPin } from 'lucide-react';
import BatteryIndicator from './BatteryIndicator';

function getTrendIcon(current, previous) {
  if (!previous) return { Icon: Minus, color: 'text-gray-400', label: 'stabil' };
  const diff = current - previous;
  if (diff > 0.1) return { Icon: TrendingUp, color: 'text-green-600', label: 'steigend' };
  if (diff < -0.1) return { Icon: TrendingDown, color: 'text-red-500', label: 'fallend' };
  return { Icon: Minus, color: 'text-gray-400', label: 'stabil' };
}

function getStatusColor(data) {
  if (!data) return { color: 'bg-gray-400', label: 'Unbekannt' };
  if (data.battery_pct < 20) return { color: 'bg-red-500', label: 'Kritisch' };
  if (data.battery_pct < 40 || data.temp_inside > 38 || data.temp_inside < 30)
    return { color: 'bg-amber-500', label: 'Warnung' };
  return { color: 'bg-green-500', label: 'OK' };
}

export default function HiveCard({ hive, previousWeight }) {
  const { latest } = hive;
  const trend = getTrendIcon(latest?.weight, previousWeight);
  const status = getStatusColor(latest);

  const lastUpdate = latest
    ? formatDistanceToNow(new Date(latest.timestamp * 1000), {
        addSuffix: true,
        locale: de,
      })
    : 'unbekannt';

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow duration-300">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-bee-text">{hive.name}</h3>
          {hive.location && (
            <p className="text-xs text-bee-muted flex items-center gap-1 mt-0.5">
              <MapPin size={11} />
              {hive.location}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`w-2.5 h-2.5 rounded-full ${status.color} animate-pulse-dot`} />
          <span className="text-xs font-medium text-bee-muted">{status.label}</span>
        </div>
      </div>

      {/* Weight with trend */}
      <div className="flex items-end gap-3 mb-4">
        <div>
          <p className="text-xs text-bee-muted mb-0.5">Gewicht</p>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-bee-text tabular-nums">
              {latest ? latest.weight.toFixed(1) : '—'}
            </span>
            <span className="text-sm text-bee-muted">kg</span>
            <trend.Icon size={18} className={trend.color} strokeWidth={2.5} />
          </div>
        </div>
      </div>

      {/* Temperature gauges */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-gray-50 rounded-lg p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <Thermometer size={13} className="text-red-400" />
            <span className="text-[10px] text-bee-muted uppercase tracking-wide">Innen</span>
          </div>
          <span className="text-sm font-semibold text-bee-text tabular-nums">
            {latest ? `${latest.temp_inside.toFixed(1)}°C` : '—'}
          </span>
        </div>
        <div className="bg-gray-50 rounded-lg p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <Thermometer size={13} className="text-blue-400" />
            <span className="text-[10px] text-bee-muted uppercase tracking-wide">Außen</span>
          </div>
          <span className="text-sm font-semibold text-bee-text tabular-nums">
            {latest ? `${latest.temp_outside.toFixed(1)}°C` : '—'}
          </span>
        </div>
      </div>

      {/* Battery */}
      <div className="mb-3">
        <p className="text-[10px] text-bee-muted uppercase tracking-wide mb-1.5">Batterie</p>
        <BatteryIndicator level={latest?.battery_pct || 0} size="compact" />
      </div>

      {/* Last update */}
      <div className="pt-3 border-t border-gray-100">
        <p className="text-[11px] text-bee-muted">
          Letztes Update: <span className="font-medium">{lastUpdate}</span>
        </p>
      </div>
    </div>
  );
}

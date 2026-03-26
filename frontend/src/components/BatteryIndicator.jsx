import { Battery, BatteryLow, BatteryMedium, BatteryFull, BatteryWarning } from 'lucide-react';

/**
 * Visual battery level indicator with color coding:
 * >60% green, 30-60% yellow, <30% red
 */
export default function BatteryIndicator({ level, size = 'default', showLabel = true }) {
  const pct = Math.max(0, Math.min(100, level));

  let color, bgColor, textColor, Icon;
  if (pct > 60) {
    color = '#22c55e';
    bgColor = 'bg-green-100';
    textColor = 'text-green-700';
    Icon = BatteryFull;
  } else if (pct > 30) {
    color = '#f59e0b';
    bgColor = 'bg-amber-100';
    textColor = 'text-amber-700';
    Icon = BatteryMedium;
  } else {
    color = '#ef4444';
    bgColor = 'bg-red-100';
    textColor = 'text-red-700';
    Icon = BatteryLow;
  }

  const isCompact = size === 'compact';
  const barHeight = isCompact ? 'h-1.5' : 'h-2';
  const iconSize = isCompact ? 14 : 18;

  return (
    <div className={`flex items-center gap-2 ${isCompact ? 'gap-1.5' : 'gap-2'}`}>
      <Icon size={iconSize} style={{ color }} strokeWidth={2} />
      <div className="flex-1 min-w-0">
        {showLabel && (
          <div className="flex items-center justify-between mb-1">
            <span className={`text-xs font-medium ${textColor}`}>
              {pct}%
            </span>
          </div>
        )}
        <div className={`w-full ${barHeight} rounded-full bg-gray-200 overflow-hidden`}>
          <div
            className={`${barHeight} rounded-full transition-all duration-700 ease-out`}
            style={{
              width: `${pct}%`,
              backgroundColor: color,
            }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Compact battery badge for use in cards
 */
export function BatteryBadge({ level }) {
  const pct = Math.max(0, Math.min(100, level));

  let color, bgClass;
  if (pct > 60) {
    color = 'text-green-700';
    bgClass = 'bg-green-50 border-green-200';
  } else if (pct > 30) {
    color = 'text-amber-700';
    bgClass = 'bg-amber-50 border-amber-200';
  } else {
    color = 'text-red-700';
    bgClass = 'bg-red-50 border-red-200';
  }

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${bgClass} ${color} tabular-nums`}>
      <Battery size={12} strokeWidth={2} />
      {pct}%
    </span>
  );
}

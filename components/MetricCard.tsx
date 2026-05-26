import { ReactNode } from 'react';

export default function MetricCard({
  label,
  value,
  sublabel,
  accent = 'blue',
  icon,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'blue' | 'green' | 'red' | 'amber' | 'gray';
  icon?: ReactNode;
}) {
  const accentMap: Record<string, string> = {
    blue: 'text-brand-700',
    green: 'text-emerald-700',
    red: 'text-red-700',
    amber: 'text-amber-700',
    gray: 'text-gray-700',
  };
  const iconBgMap: Record<string, string> = {
    blue: 'bg-brand-50 text-brand-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600',
    gray: 'bg-gray-100 text-gray-600',
  };
  return (
    <div className="card p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] sm:text-xs uppercase tracking-wide text-gray-500 truncate">{label}</div>
          <div className={`mt-1 text-xl sm:text-2xl font-bold ${accentMap[accent]} break-words`}>{value}</div>
          {sublabel && <div className="mt-1 text-xs text-gray-500 truncate">{sublabel}</div>}
        </div>
        {icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBgMap[accent]}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

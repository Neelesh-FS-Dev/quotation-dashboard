import { ReactNode } from 'react';

export default function ChartCard({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`card p-3 sm:p-4 ${className}`}>
      <h3 className="mb-3 text-sm font-semibold text-gray-700">{title}</h3>
      <div className="h-64 sm:h-72">{children}</div>
    </div>
  );
}

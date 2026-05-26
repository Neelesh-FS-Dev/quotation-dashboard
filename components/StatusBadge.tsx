export default function StatusBadge({ status }: { status: string }) {
  if (status === 'won') return <span className="badge-green">Won</span>;
  if (status === 'lost') return <span className="badge-red">Lost</span>;
  return <span className="badge-yellow">Pending</span>;
}

export function ConfidenceBadge({ level }: { level: 'high' | 'medium' | 'low' | 'none' }) {
  if (level === 'high') return <span className="badge-green">High</span>;
  if (level === 'medium') return <span className="badge-yellow">Medium</span>;
  if (level === 'low') return <span className="badge-red">Low</span>;
  return <span className="badge-gray">No match</span>;
}

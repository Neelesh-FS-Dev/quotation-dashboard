'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import StatusBadge from '@/components/StatusBadge';
import { formatDate, formatINR, formatPercent } from '@/lib/format';
import { ArrowRight, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';

type Project = {
  id: string;
  project_name: string;
  client_name: string | null;
  quotation_date: string | null;
  status: string;
  total_quoted_amount: number;
  total_cost_amount: number;
  competitor_amount: number | null;
  profit_loss: number;
  margin_percent: number;
};

type SortKey = 'project_name' | 'client_name' | 'quotation_date' | 'status' | 'total_quoted_amount' | 'profit_loss' | 'margin_percent';

export default function ProjectsListPage() {
  const [rows, setRows] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [client, setClient] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('quotation_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetch('/api/projects')
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Failed');
        return j;
      })
      .then((j) => { setRows(j.projects); setLoading(false); })
      .catch((e) => { toast.error(e.message); setLoading(false); });
  }, []);

  const clients = useMemo(() => Array.from(new Set(rows.map((r) => r.client_name).filter(Boolean))) as string[], [rows]);

  const filtered = useMemo(() => {
    let list = [...rows];
    if (status) list = list.filter((r) => r.status === status);
    if (client) list = list.filter((r) => r.client_name === client);
    if (from) list = list.filter((r) => r.quotation_date && r.quotation_date >= from);
    if (to)   list = list.filter((r) => r.quotation_date && r.quotation_date <= to);
    list.sort((a, b) => {
      const av: any = (a as any)[sortKey];
      const bv: any = (b as any)[sortKey];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      const ax = String(av);
      const bx = String(bv);
      return sortDir === 'asc' ? ax.localeCompare(bx) : bx.localeCompare(ax);
    });
    return list;
  }, [rows, status, client, from, to, sortKey, sortDir]);

  function rowClass(r: Project): string {
    if (r.status === 'pending') return 'row-pending';
    if (r.status === 'lost') return 'row-loss';
    if (r.status === 'won') {
      return r.profit_loss < 0 ? 'row-loss' : 'row-won-profit';
    }
    return '';
  }

  function header(label: string, key: SortKey) {
    const active = sortKey === key;
    return (
      <th onClick={() => {
        if (active) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        else { setSortKey(key); setSortDir('asc'); }
      }} className="cursor-pointer select-none">
        <span className="inline-flex items-center gap-1">
          {label}
          {active && (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
        </span>
      </th>
    );
  }

  async function reset() {
    if (!confirm('Delete ALL projects, items, and rates? This is irreversible.')) return;
    const r = await fetch('/api/reset', { method: 'DELETE' });
    if (r.ok) { toast.success('All data cleared'); setRows([]); }
    else toast.error('Reset failed');
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Projects</h1>
          <p className="text-sm text-gray-500">{rows.length} total · {filtered.length} shown</p>
        </div>
        <button className="btn-danger inline-flex items-center gap-1.5" onClick={reset}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Reset all data
        </button>
      </div>

      <div className="card grid grid-cols-2 gap-3 p-3 md:grid-cols-4">
        <div>
          <label className="block text-xs font-medium text-gray-600">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
            <option value="pending">Pending</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">Client</label>
          <select className="input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">All</option>
            {clients.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">From</label>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">To</label>
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="card -mx-3 overflow-x-auto p-2 sm:mx-0">
        <table className="data min-w-[820px]">
          <thead>
            <tr>
              {header('Project', 'project_name')}
              {header('Client', 'client_name')}
              {header('Date', 'quotation_date')}
              {header('Status', 'status')}
              {header('Quoted', 'total_quoted_amount')}
              {header('Profit / Loss', 'profit_loss')}
              {header('Margin', 'margin_percent')}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} className="text-center text-gray-500 py-8">Loading…</td></tr>}
            {!loading && filtered.length === 0 && <tr><td colSpan={8} className="text-center text-gray-500 py-8">No projects yet — upload some.</td></tr>}
            {filtered.map((r) => (
              <tr key={r.id} className={rowClass(r)}>
                <td className="font-medium">
                  <Link className="text-brand-700 hover:underline" href={`/projects/${r.id}`}>{r.project_name}</Link>
                </td>
                <td>{r.client_name || '-'}</td>
                <td>{formatDate(r.quotation_date)}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{formatINR(r.total_quoted_amount)}</td>
                <td className={r.profit_loss < 0 ? 'text-red-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                  {formatINR(r.profit_loss)}
                </td>
                <td>{formatPercent(r.margin_percent)}</td>
                <td>
                  <Link className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline" href={`/projects/${r.id}`}>
                    Open <ArrowRight className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

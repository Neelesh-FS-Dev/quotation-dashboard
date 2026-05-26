'use client';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatDate, formatINR } from '@/lib/format';
import { exportRowsToXlsx } from '@/lib/excel';
import { Download, Search, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';

type Rate = {
  id: string;
  item_description: string;
  unit: string | null;
  avg_supply_rate: number;
  avg_erection_rate: number;
  min_supply_rate: number;
  max_supply_rate: number;
  min_erection_rate: number;
  max_erection_rate: number;
  last_supply_rate: number;
  last_erection_rate: number;
  usage_count: number;
  last_used_date: string | null;
  item_category: string | null;
};

const PAGE_SIZE = 50;

export default function RatesPage() {
  const [rows, setRows] = useState<Rate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    const params = new URLSearchParams({
      q,
      category,
      page: String(page),
      page_size: String(PAGE_SIZE),
      sort_by: 'usage_count',
      sort_dir: 'desc',
    });
    fetch(`/api/rates?${params}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Failed');
        return j;
      })
      .then((j) => { setRows(j.rates); setTotal(j.total); setLoading(false); })
      .catch((e) => { toast.error(e.message); setLoading(false); });
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [q, category]);

  const categories = useMemo(() => Array.from(new Set(rows.map((r) => r.item_category).filter(Boolean))) as string[], [rows]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function exportAll() {
    // Export current page only — we don't want to refetch all. If user wants more, increase pageSize.
    const data = rows.map((r) => ({
      Item: r.item_description,
      Category: r.item_category || '',
      Unit: r.unit || '',
      'Avg Supply ₹': r.avg_supply_rate,
      'Avg Erection ₹': r.avg_erection_rate,
      'Min Supply ₹': r.min_supply_rate,
      'Max Supply ₹': r.max_supply_rate,
      'Last Supply ₹': r.last_supply_rate,
      'Last Erection ₹': r.last_erection_rate,
      Usage: r.usage_count,
      'Last Used': r.last_used_date || '',
    }));
    const buf = exportRowsToXlsx(data, 'Rate Database');
    const blob = new Blob([buf as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rate-database.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Rate database</h1>
          <p className="text-sm text-gray-500">{total} unique items</p>
        </div>
        <button className="btn-secondary inline-flex items-center gap-1.5" onClick={exportAll}>
          <Download className="h-4 w-4" aria-hidden="true" /> Export to Excel
        </button>
      </div>

      <div className="card grid grid-cols-1 gap-3 p-3 md:grid-cols-3">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input className="input pl-9" placeholder="Search item description…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="card -mx-3 overflow-x-auto p-2 sm:mx-0">
        <table className="data min-w-[900px]">
          <thead>
            <tr>
              <th>Item description</th>
              <th>Category</th>
              <th>Unit</th>
              <th className="text-right">Avg Supply</th>
              <th className="text-right">Avg Erection</th>
              <th className="text-right">Min Sup</th>
              <th className="text-right">Max Sup</th>
              <th className="text-right">Last Sup</th>
              <th className="text-right">Last Erec</th>
              <th className="text-right">Used</th>
              <th>Last Used</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={11} className="text-center text-gray-500 py-8">Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={11} className="text-center text-gray-500 py-8">No items.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="max-w-md">{r.item_description}</td>
                <td>{r.item_category || '-'}</td>
                <td>{r.unit || '-'}</td>
                <td className="text-right">{formatINR(r.avg_supply_rate, { decimals: 2 })}</td>
                <td className="text-right">{formatINR(r.avg_erection_rate, { decimals: 2 })}</td>
                <td className="text-right">{formatINR(r.min_supply_rate, { decimals: 2 })}</td>
                <td className="text-right">{formatINR(r.max_supply_rate, { decimals: 2 })}</td>
                <td className="text-right">{formatINR(r.last_supply_rate, { decimals: 2 })}</td>
                <td className="text-right">{formatINR(r.last_erection_rate, { decimals: 2 })}</td>
                <td className="text-right">{r.usage_count}</td>
                <td>{formatDate(r.last_used_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div>Page {page} of {pages}</div>
        <div className="flex gap-2">
          <button className="btn-secondary inline-flex items-center gap-1" disabled={page <= 1} onClick={() => setPage(1)} aria-label="First page">
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button className="btn-secondary inline-flex items-center gap-1" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button className="btn-secondary inline-flex items-center gap-1" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </button>
          <button className="btn-secondary inline-flex items-center gap-1" disabled={page >= pages} onClick={() => setPage(pages)} aria-label="Last page">
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

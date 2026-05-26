'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import StatusBadge from '@/components/StatusBadge';
import { formatDate, formatINR, formatPercent } from '@/lib/format';
import { ArrowLeft, Pencil, Trash2, Save, X } from 'lucide-react';

export default function ProjectDetailPage({ params }: { params: { id: string } }) {
  const [project, setProject] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>({});

  function load() {
    fetch(`/api/projects/${params.id}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Failed');
        return j;
      })
      .then((j) => { setProject(j.project); setItems(j.items); setDraft(j.project); setLoading(false); })
      .catch((e) => { toast.error(e.message); setLoading(false); });
  }

  useEffect(() => { load(); }, [params.id]);

  async function save() {
    const r = await fetch(`/api/projects/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_name: draft.project_name,
        client_name: draft.client_name,
        quotation_date: draft.quotation_date,
        status: draft.status,
        total_cost_amount: draft.total_cost_amount,
        competitor_amount: draft.competitor_amount,
        notes: draft.notes,
      }),
    });
    if (!r.ok) { const j = await r.json(); toast.error(j.error || 'Save failed'); return; }
    setEditing(false);
    toast.success('Saved');
    load();
  }

  async function remove() {
    if (!confirm('Delete this project and all its items?')) return;
    const r = await fetch(`/api/projects/${params.id}`, { method: 'DELETE' });
    if (r.ok) { toast.success('Deleted'); window.location.href = '/projects'; }
    else toast.error('Delete failed');
  }

  if (loading) return <div className="text-center text-gray-500 p-8">Loading…</div>;
  if (!project) return <div className="text-center text-gray-500 p-8">Not found.</div>;

  // group items by section
  const sections: Record<string, any[]> = {};
  for (const it of items) {
    const k = it.section_code || '—';
    (sections[k] = sections[k] || []).push(it);
  }

  return (
    <div className="space-y-4">
      <div className="text-sm">
        <Link className="inline-flex items-center gap-1 text-brand-700 hover:underline" href="/projects">
          <ArrowLeft className="h-4 w-4" /> Projects
        </Link>
      </div>

      <div className="card p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            {!editing ? (
              <>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold">{project.project_name}</h1>
                  <StatusBadge status={project.status} />
                </div>
                <div className="text-sm text-gray-600">{project.client_name || 'Unknown client'} · {formatDate(project.quotation_date)}</div>
              </>
            ) : (
              <div className="grid gap-2 md:grid-cols-2">
                <div>
                  <label className="block text-xs text-gray-600">Project name</label>
                  <input className="input" value={draft.project_name || ''} onChange={(e) => setDraft({ ...draft, project_name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs text-gray-600">Client</label>
                  <input className="input" value={draft.client_name || ''} onChange={(e) => setDraft({ ...draft, client_name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs text-gray-600">Date</label>
                  <input type="date" className="input" value={(draft.quotation_date || '').slice(0, 10)} onChange={(e) => setDraft({ ...draft, quotation_date: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs text-gray-600">Status</label>
                  <select className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                    <option value="won">Won</option>
                    <option value="lost">Lost</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-600">Total cost (₹)</label>
                  <input className="input" inputMode="decimal" value={draft.total_cost_amount ?? ''} onChange={(e) => setDraft({ ...draft, total_cost_amount: Number(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="block text-xs text-gray-600">Competitor amount (₹)</label>
                  <input className="input" inputMode="decimal" value={draft.competitor_amount ?? ''} onChange={(e) => setDraft({ ...draft, competitor_amount: e.target.value === '' ? null : Number(e.target.value) })} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-gray-600">Notes</label>
                  <textarea className="input" value={draft.notes || ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                </div>
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            {editing ? (
              <>
                <button className="btn-primary inline-flex items-center gap-1.5" onClick={save}>
                  <Save className="h-4 w-4" /> Save
                </button>
                <button className="btn-secondary inline-flex items-center gap-1.5" onClick={() => { setEditing(false); setDraft(project); }}>
                  <X className="h-4 w-4" /> Cancel
                </button>
              </>
            ) : (
              <>
                <button className="btn-secondary inline-flex items-center gap-1.5" onClick={() => setEditing(true)}>
                  <Pencil className="h-4 w-4" /> <span className="hidden sm:inline">Edit</span>
                </button>
                <button className="btn-danger inline-flex items-center gap-1.5" onClick={remove}>
                  <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          <div className="rounded bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Quoted</div>
            <div className="font-semibold">{formatINR(project.total_quoted_amount)}</div>
          </div>
          <div className="rounded bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Cost</div>
            <div className="font-semibold">{formatINR(project.total_cost_amount)}</div>
          </div>
          <div className="rounded bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Competitor</div>
            <div className="font-semibold">{project.competitor_amount != null ? formatINR(project.competitor_amount) : '-'}</div>
          </div>
          <div className="rounded bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Profit / Loss</div>
            <div className={`font-semibold ${project.profit_loss < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{formatINR(project.profit_loss)}</div>
          </div>
          <div className="rounded bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Margin</div>
            <div className="font-semibold">{formatPercent(project.margin_percent)}</div>
          </div>
        </div>
        {project.notes && <div className="mt-3 text-sm text-gray-700"><span className="font-semibold">Notes:</span> {project.notes}</div>}
      </div>

      <div className="card -mx-3 overflow-x-auto p-2 sm:mx-0">
        <table className="data min-w-[760px]">
          <thead>
            <tr>
              <th>SL</th>
              <th>Description</th>
              <th>Unit</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Supply ₹</th>
              <th className="text-right">Erection ₹</th>
              <th className="text-right">Total ₹</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(sections).map(([sec, rows]) => (
              <>
                <tr key={`h-${sec}`}>
                  <td colSpan={8} className="bg-brand-50 font-semibold">Section {sec}</td>
                </tr>
                {rows.map((it: any) => (
                  <tr key={it.id}>
                    <td>{it.sl_no || ''}</td>
                    <td className="max-w-md">{it.item_description}</td>
                    <td>{it.unit || ''}</td>
                    <td className="text-right">{it.quantity}</td>
                    <td className="text-right">{formatINR(it.supply_rate)}</td>
                    <td className="text-right">{formatINR(it.erection_rate)}</td>
                    <td className="text-right">{formatINR(it.total_amount)}</td>
                    <td>{it.item_category || ''}</td>
                  </tr>
                ))}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

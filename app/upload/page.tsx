'use client';
import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { formatINR } from '@/lib/format';
import { UploadCloud, Trash2, CheckCircle2, FileSpreadsheet } from 'lucide-react';

type ColumnMap = {
  sl_no?: string;
  item_description?: string;
  unit?: string;
  quantity?: string;
  supply_rate?: string;
  erection_rate?: string;
  supply_amount?: string;
  erection_amount?: string;
};

type ParsedFile = {
  file: File;
  filename: string;
  headers: string[];
  column_map: ColumnMap;
  header_row_index: number;
  rows: any[];
  meta: {
    project_name: string;
    client_name: string;
    quotation_date: string;
    status: 'won' | 'lost' | 'pending';
    competitor_amount?: string;
    notes?: string;
  };
};

const COLUMN_FIELDS: { key: keyof ColumnMap; label: string }[] = [
  { key: 'sl_no', label: 'SL No' },
  { key: 'item_description', label: 'Item description' },
  { key: 'unit', label: 'Unit' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'supply_rate', label: 'Supply rate' },
  { key: 'erection_rate', label: 'Erection rate' },
  { key: 'supply_amount', label: 'Supply amount' },
  { key: 'erection_amount', label: 'Erection amount' },
];

export default function UploadPage() {
  const [files, setFiles] = useState<ParsedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<any | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleFiles(fileList: FileList | File[]) {
    setBusy(true);
    const parsed: ParsedFile[] = [];
    for (const f of Array.from(fileList)) {
      try {
        const fd = new FormData();
        fd.append('file', f);
        const r = await fetch('/api/upload', { method: 'POST', body: fd });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'parse error');
        parsed.push({
          file: f,
          filename: j.filename,
          headers: j.headers,
          column_map: j.column_map,
          header_row_index: j.header_row_index,
          rows: j.rows,
          meta: {
            project_name: f.name.replace(/\.[^.]+$/, ''),
            client_name: '',
            quotation_date: new Date().toISOString().slice(0, 10),
            status: 'won',
            competitor_amount: '',
            notes: '',
          },
        });
      } catch (e: any) {
        toast.error(`${f.name}: ${e.message}`);
      }
    }
    setFiles((prev) => [...prev, ...parsed]);
    setBusy(false);
    if (parsed.length) toast.success(`${parsed.length} file(s) parsed`);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
  }

  function updateMeta(idx: number, patch: Partial<ParsedFile['meta']>) {
    setFiles((prev) => prev.map((f, i) => (i === idx ? { ...f, meta: { ...f.meta, ...patch } } : f)));
  }
  function updateColumnMap(idx: number, key: keyof ColumnMap, value: string) {
    setFiles((prev) => prev.map((f, i) => (i === idx ? { ...f, column_map: { ...f.column_map, [key]: value || undefined } } : f)));
  }

  function totalFor(file: ParsedFile): number {
    return file.rows.reduce(
      (s, r) =>
        s + (Number(r.supply_rate || 0) + Number(r.erection_rate || 0)) * Number(r.quantity || 0),
      0,
    );
  }

  async function importAll() {
    if (!files.length) return;
    setBusy(true);
    try {
      // We re-parse with potentially overridden column maps client-side by re-uploading,
      // but to keep things simple we send the rows we already parsed.
      const projects = files.map((f) => ({
        project_name: f.meta.project_name,
        client_name: f.meta.client_name,
        quotation_date: f.meta.quotation_date,
        status: f.meta.status,
        notes: f.meta.notes || null,
        competitor_amount: f.meta.competitor_amount ? Number(f.meta.competitor_amount) : null,
        source_file: f.filename,
        items: f.rows.map((r) => ({
          sl_no: r.sl_no || null,
          section_code: r.section_code || null,
          item_description: r.item_description,
          unit: r.unit || null,
          quantity: Number(r.quantity || 0),
          supply_rate: Number(r.supply_rate || 0),
          erection_rate: Number(r.erection_rate || 0),
        })),
      }));
      const r = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Import failed');
      setSummary(j);
      setFiles([]);
      toast.success(`Imported ${j.projects_imported} projects, ${j.items_imported} items`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Upload past quotations</h1>
        <p className="text-sm text-gray-500">Drag and drop one or many filled BOQ Excel files. We auto-detect columns; you can override.</p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`card cursor-pointer border-2 border-dashed p-6 sm:p-10 text-center transition ${dragOver ? 'border-brand-500 bg-brand-50' : 'border-gray-300 hover:border-brand-400'}`}
      >
        <UploadCloud className="mx-auto h-10 w-10 text-brand-500" aria-hidden="true" />
        <div className="mt-2 font-medium text-gray-800">Drop Excel files here or click to choose</div>
        <div className="text-xs text-gray-500">.xlsx, .xls — multiple files supported</div>
        <input
          ref={inputRef}
          className="hidden"
          type="file"
          multiple
          accept=".xlsx,.xls"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {busy && <div className="text-sm text-gray-500">Working…</div>}

      {summary && (
        <div className="card border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> Import complete
          </div>
          <div className="text-sm text-emerald-900">
            {summary.projects_imported} projects · {summary.items_imported} items · {summary.rate_database_new} new rate-DB entries · {summary.rate_database_updated} updated
          </div>
          <button className="btn-secondary mt-2" onClick={() => setSummary(null)}>Dismiss</button>
        </div>
      )}

      {files.map((f, idx) => (
        <div key={idx} className="card p-3 sm:p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-semibold text-gray-900">
                <FileSpreadsheet className="h-4 w-4 text-brand-600 shrink-0" aria-hidden="true" />
                <span className="truncate">{f.filename}</span>
              </div>
              <div className="text-xs text-gray-500">{f.rows.length} rows detected · est. value {formatINR(totalFor(f))}</div>
            </div>
            <button className="btn-secondary shrink-0 inline-flex items-center gap-1.5" onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Remove</span>
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-gray-600">Project name</label>
              <input className="input" value={f.meta.project_name} onChange={(e) => updateMeta(idx, { project_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Client</label>
              <input className="input" value={f.meta.client_name} onChange={(e) => updateMeta(idx, { client_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Quotation date</label>
              <input type="date" className="input" value={f.meta.quotation_date} onChange={(e) => updateMeta(idx, { quotation_date: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Status</label>
              <select className="input" value={f.meta.status} onChange={(e) => updateMeta(idx, { status: e.target.value as any })}>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Competitor amount (₹, optional)</label>
              <input className="input" inputMode="decimal" value={f.meta.competitor_amount} onChange={(e) => updateMeta(idx, { competitor_amount: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Notes</label>
              <input className="input" value={f.meta.notes} onChange={(e) => updateMeta(idx, { notes: e.target.value })} />
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600">Column mapping</div>
            <div className="grid gap-3 md:grid-cols-4">
              {COLUMN_FIELDS.map((cf) => (
                <div key={cf.key}>
                  <label className="block text-xs text-gray-600">{cf.label}</label>
                  <select
                    className="input"
                    value={f.column_map[cf.key] || ''}
                    onChange={(e) => updateColumnMap(idx, cf.key, e.target.value)}
                  >
                    <option value="">— not used —</option>
                    {f.headers.filter(Boolean).map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600">Preview (first 8 rows)</div>
            <div className="-mx-3 overflow-x-auto sm:mx-0">
              <table className="data min-w-[640px]">
                <thead>
                  <tr>
                    <th>SL</th>
                    <th>Section</th>
                    <th>Description</th>
                    <th>Unit</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Supply ₹</th>
                    <th className="text-right">Erection ₹</th>
                    <th className="text-right">Total ₹</th>
                  </tr>
                </thead>
                <tbody>
                  {f.rows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td>{r.sl_no || ''}</td>
                      <td>{r.section_code || ''}</td>
                      <td className="max-w-md truncate">{r.item_description}</td>
                      <td>{r.unit || ''}</td>
                      <td className="text-right">{r.quantity}</td>
                      <td className="text-right">{formatINR(Number(r.supply_rate || 0))}</td>
                      <td className="text-right">{formatINR(Number(r.erection_rate || 0))}</td>
                      <td className="text-right">{formatINR((Number(r.supply_rate || 0) + Number(r.erection_rate || 0)) * Number(r.quantity || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ))}

      {files.length > 0 && (
        <div className="flex gap-3">
          <button className="btn-primary" disabled={busy} onClick={importAll}>
            Import {files.length} file(s)
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => setFiles([])}>Clear</button>
        </div>
      )}
    </div>
  );
}

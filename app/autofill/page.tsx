'use client';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { formatINR, formatLakhsCrores } from '@/lib/format';
import { ConfidenceBadge } from '@/components/StatusBadge';
import { FileText, Download, RotateCcw, Save } from 'lucide-react';

type Suggestion = {
  sl_no: string | null;
  section_code: string | null;
  item_description: string;
  unit: string | null;
  quantity: number;
  suggested_supply_rate: number;
  suggested_erection_rate: number;
  similarity_score: number;
  confidence: 'high' | 'medium' | 'low' | 'none';
  best_match: any | null;
  top_matches: any[];
  rowIndex?: number;
};

type ParsedUpload = {
  file: File;
  filename: string;
  headers: string[];
  column_map: any;
  header_row_index: number;
  rows: any[];
};

export default function AutoFillPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<ParsedUpload | null>(null);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [meta, setMeta] = useState({ project_name: '', client_name: '', quotation_date: new Date().toISOString().slice(0, 10) });

  async function onUpload(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch('/api/upload', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed');
      setUploaded({ file, filename: j.filename, headers: j.headers, column_map: j.column_map, header_row_index: j.header_row_index, rows: j.rows });
      setMeta((m) => ({ ...m, project_name: j.filename.replace(/\.[^.]+$/, '') }));

      const r2 = await fetch('/api/autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: j.rows.map((row: any) => ({
            sl_no: row.sl_no,
            section_code: row.section_code,
            item_description: row.item_description,
            unit: row.unit,
            quantity: row.quantity,
          })),
        }),
      });
      const j2 = await r2.json();
      if (!r2.ok) throw new Error(j2.error || 'Match failed');
      const merged: Suggestion[] = j2.items.map((s: any, i: number) => ({ ...s, rowIndex: j.rows[i].rowIndex }));
      setItems(merged);
      toast.success(`Parsed ${merged.length} items, found rates for ${merged.filter((s) => s.confidence !== 'none').length}`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  function updateItem(i: number, patch: Partial<Suggestion>) {
    setItems((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  function useAlternateMatch(i: number, m: any) {
    updateItem(i, {
      suggested_supply_rate: Number(m.avg_supply_rate || 0),
      suggested_erection_rate: Number(m.avg_erection_rate || 0),
      similarity_score: Number(m.similarity_score || 0),
      confidence:
        Number(m.similarity_score || 0) >= 0.7 ? 'high'
        : Number(m.similarity_score || 0) >= 0.4 ? 'medium'
        : Number(m.similarity_score || 0) > 0 ? 'low' : 'none',
      best_match: m,
    });
  }

  const grandTotal = useMemo(
    () => items.reduce((s, it) => s + (it.suggested_supply_rate + it.suggested_erection_rate) * it.quantity, 0),
    [items],
  );

  const sectionTotals = useMemo(() => {
    const m: Record<string, number> = {};
    for (const it of items) {
      const k = it.section_code || '—';
      m[k] = (m[k] || 0) + (it.suggested_supply_rate + it.suggested_erection_rate) * it.quantity;
    }
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  const confidenceCount = useMemo(() => {
    const c = { high: 0, medium: 0, low: 0, none: 0 };
    for (const it of items) c[it.confidence] += 1;
    return c;
  }, [items]);

  async function downloadFilled() {
    if (!uploaded || items.length === 0) return;
    setBusy(true);
    try {
      const filled = items.map((it) => ({
        rowIndex: it.rowIndex,
        supply_rate: it.suggested_supply_rate,
        erection_rate: it.suggested_erection_rate,
      }));
      const fd = new FormData();
      fd.append('file', uploaded.file);
      fd.append('filled', JSON.stringify(filled));
      fd.append('column_map', JSON.stringify(uploaded.column_map));
      fd.append('header_row_index', String(uploaded.header_row_index));
      const r = await fetch('/api/download-filled-boq', { method: 'POST', body: fd });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || 'Download failed');
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `filled-${uploaded.filename}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Filled BOQ downloaded');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveAsNewQuotation() {
    if (!uploaded || items.length === 0) return;
    setBusy(true);
    try {
      const r = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projects: [{
            project_name: meta.project_name || uploaded.filename,
            client_name: meta.client_name || null,
            quotation_date: meta.quotation_date,
            status: 'pending',
            source_file: uploaded.filename,
            items: items.map((it) => ({
              sl_no: it.sl_no,
              section_code: it.section_code,
              item_description: it.item_description,
              unit: it.unit,
              quantity: it.quantity,
              supply_rate: it.suggested_supply_rate,
              erection_rate: it.suggested_erection_rate,
            })),
          }],
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Save failed');
      toast.success('Saved as pending quotation');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Auto-fill blank BOQ</h1>
        <p className="text-sm text-gray-500">Upload a client's blank BOQ. We'll suggest rates from your history, you edit, download the filled file.</p>
      </div>

      {!uploaded && (
        <div
          onClick={() => inputRef.current?.click()}
          className="card cursor-pointer border-2 border-dashed border-gray-300 p-6 sm:p-10 text-center transition hover:border-brand-500"
        >
          <FileText className="mx-auto h-10 w-10 text-brand-500" aria-hidden="true" />
          <div className="mt-2 font-medium text-gray-800">Choose a blank BOQ Excel file</div>
          <div className="text-xs text-gray-500">.xlsx, .xls</div>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".xlsx,.xls"
            onChange={(e) => e.target.files && e.target.files[0] && onUpload(e.target.files[0])}
          />
        </div>
      )}

      {busy && <div className="text-sm text-gray-500">Working…</div>}

      {uploaded && items.length > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-gray-600">Project name</label>
              <input className="input" value={meta.project_name} onChange={(e) => setMeta({ ...meta, project_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Client</label>
              <input className="input" value={meta.client_name} onChange={(e) => setMeta({ ...meta, client_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Date</label>
              <input type="date" className="input" value={meta.quotation_date} onChange={(e) => setMeta({ ...meta, quotation_date: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <div className="card p-3">
              <div className="text-xs text-gray-500">Estimated value</div>
              <div className="text-lg sm:text-xl font-bold text-brand-700">{formatLakhsCrores(grandTotal)}</div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-gray-500">High confidence</div>
              <div className="text-lg sm:text-xl font-bold text-emerald-700">{confidenceCount.high}</div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-gray-500">Medium</div>
              <div className="text-lg sm:text-xl font-bold text-amber-700">{confidenceCount.medium}</div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-gray-500">Low</div>
              <div className="text-lg sm:text-xl font-bold text-red-700">{confidenceCount.low}</div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-gray-500">No match</div>
              <div className="text-lg sm:text-xl font-bold text-gray-700">{confidenceCount.none}</div>
            </div>
          </div>

          <div className="card -mx-3 overflow-x-auto p-2 sm:mx-0">
            <table className="data min-w-[900px]">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Sec</th>
                  <th>Description</th>
                  <th>Unit</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Supply ₹</th>
                  <th className="text-right">Erection ₹</th>
                  <th className="text-right">Total ₹</th>
                  <th>Conf</th>
                  <th>Matched from</th>
                  <th>Alt</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i}>
                    <td>{it.sl_no || ''}</td>
                    <td>{it.section_code || ''}</td>
                    <td className="max-w-md">{it.item_description}</td>
                    <td>{it.unit || ''}</td>
                    <td className="text-right">{it.quantity}</td>
                    <td className="text-right">
                      <input
                        className="input w-28 text-right"
                        inputMode="decimal"
                        value={it.suggested_supply_rate}
                        onChange={(e) => updateItem(i, { suggested_supply_rate: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td className="text-right">
                      <input
                        className="input w-28 text-right"
                        inputMode="decimal"
                        value={it.suggested_erection_rate}
                        onChange={(e) => updateItem(i, { suggested_erection_rate: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td className="text-right font-medium">
                      {formatINR((it.suggested_supply_rate + it.suggested_erection_rate) * it.quantity)}
                    </td>
                    <td><ConfidenceBadge level={it.confidence} /></td>
                    <td className="text-xs text-gray-500 max-w-[200px] truncate">
                      {it.best_match?.matched_from_project?.project_name || (it.best_match ? it.best_match.item_description : '-')}
                    </td>
                    <td>
                      {it.top_matches.length > 1 ? (
                        <select
                          className="input w-40"
                          onChange={(e) => {
                            const m = it.top_matches[Number(e.target.value)];
                            if (m) useAlternateMatch(i, m);
                          }}
                          defaultValue=""
                        >
                          <option value="" disabled>Top matches…</option>
                          {it.top_matches.map((m, mi) => (
                            <option key={mi} value={mi}>{(m.similarity_score * 100).toFixed(0)}% · {m.item_description.slice(0, 40)}</option>
                          ))}
                        </select>
                      ) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {sectionTotals.map(([sec, total]) => (
                  <tr key={sec} className="font-semibold">
                    <td colSpan={7} className="text-right pr-4 bg-gray-50">Section {sec} subtotal</td>
                    <td className="text-right bg-gray-50">{formatINR(total)}</td>
                    <td colSpan={3} className="bg-gray-50"></td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={7} className="text-right pr-4 font-bold bg-brand-50">Grand total</td>
                  <td className="text-right font-bold bg-brand-50">{formatINR(grandTotal)}</td>
                  <td colSpan={3} className="bg-brand-50"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap gap-3">
            <button className="btn-primary inline-flex items-center gap-1.5" disabled={busy} onClick={downloadFilled}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download filled BOQ
            </button>
            <button className="btn-secondary inline-flex items-center gap-1.5" disabled={busy} onClick={saveAsNewQuotation}>
              <Save className="h-4 w-4" aria-hidden="true" /> Save as pending quotation
            </button>
            <button className="btn-secondary inline-flex items-center gap-1.5" onClick={() => { setUploaded(null); setItems([]); }}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Start over
            </button>
          </div>
        </>
      )}
    </div>
  );
}

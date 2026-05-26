import { NextRequest, NextResponse } from 'next/server';
import { getStore, matchRate } from '@/lib/mockData';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type IncomingItem = {
  sl_no?: string | null;
  section_code?: string | null;
  item_description: string;
  unit?: string | null;
  quantity?: number;
};

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const items: IncomingItem[] = body.items || [];
  if (!items.length) return NextResponse.json({ error: 'No items provided' }, { status: 400 });

  const { projects } = getStore();
  const projectsById = Object.fromEntries(projects.map((p) => [p.id, p]));
  const out: any[] = [];

  for (const it of items) {
    const matches = matchRate(it.item_description, 0.2, 3);

    const top = matches.map((m) => ({
      rate_id: m.id,
      item_description: m.item_description,
      unit: m.unit,
      avg_supply_rate: Number(m.avg_supply_rate),
      avg_erection_rate: Number(m.avg_erection_rate),
      min_supply_rate: Number(m.min_supply_rate),
      max_supply_rate: Number(m.max_supply_rate),
      last_supply_rate: Number(m.last_supply_rate),
      last_erection_rate: Number(m.last_erection_rate),
      usage_count: m.usage_count,
      item_category: m.item_category,
      similarity_score: Number(m.similarity_score),
      matched_from_project: m.last_project_id
        ? (() => {
            const p = projectsById[m.last_project_id!];
            return p ? { id: p.id, project_name: p.project_name, client_name: p.client_name, quotation_date: p.quotation_date } : null;
          })()
        : null,
    }));

    const best = top[0] || null;
    const score = best ? best.similarity_score : 0;
    let confidence: 'high' | 'medium' | 'low' | 'none' = 'none';
    if (score >= 0.7) confidence = 'high';
    else if (score >= 0.4) confidence = 'medium';
    else if (score > 0) confidence = 'low';

    out.push({
      sl_no: it.sl_no || null,
      section_code: it.section_code || null,
      item_description: it.item_description,
      unit: it.unit || (best ? best.unit : null),
      quantity: Number(it.quantity || 0),
      suggested_supply_rate: best ? best.avg_supply_rate : 0,
      suggested_erection_rate: best ? best.avg_erection_rate : 0,
      similarity_score: score,
      confidence,
      best_match: best,
      top_matches: top,
    });
  }

  return NextResponse.json({ items: out });
}
